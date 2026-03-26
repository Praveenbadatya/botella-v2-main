/**
 * Fast Store Agent
 * 
 * Optimized version with:
 * - Fast keyword-based routing (no Claude API call)
 * - Single Claude API call for function selection + response
 * - Cached function schemas
 * - Target response time: <3 seconds
 */

const Anthropic = require('@anthropic-ai/sdk');
const { getAllFunctionSchemas, executeFunction } = require('./function-registry');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { FastRouter } = require('./fast-router');

class FastStoreAgent {
  constructor(config, db, logger) {
    this.anthropic = new Anthropic({
      apiKey: config.anthropic.apiKey
    });
    this.db = db;
    this.logger = logger;
    this.config = config;
    
    // Fast routing
    this.router = new FastRouter();
    
    // Cached function schemas (no need to regenerate each time)
    this.functionSchemas = getAllFunctionSchemas('all');
    this.functionMap = new Map();
    this.functionSchemas.forEach(f => this.functionMap.set(f.name, f));
    
    // Add SQL fallback tool to the function schemas
    this.functionSchemas.push({
      name: 'run_sql',
      description: 'Execute a read-only SQL SELECT query against the liquor store database when no predefined function matches. Use this for custom analysis, searching products, calculating metrics, or answering specific questions that require database queries. Always include store filter for multi-store tables.',
      input_schema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The SQL SELECT query to execute. Must be read-only. Always filter by store for store-specific tables (stk, jnh). Cast money columns to ::numeric for math.'
          },
          explanation: {
            type: 'string',
            description: 'Brief explanation of what this query does for the business user'
          }
        },
        required: ['query', 'explanation']
      }
    });
  }

  /**
   * Fast chat with single Claude API call
   * @param {string} query - User query
   * @param {Object} context - Request context  
   * @param {Function} statusCallback - Optional status updates
   * @returns {Object} Response with metadata
   */
  async chatWithStreaming(query, context, statusCallback = null) {
    if (!query?.trim()) {
      throw new BusinessError('Query cannot be empty', 'EMPTY_QUERY');
    }

    if (!context?.user?.storeId) {
      throw new BusinessError('Store context required', 'MISSING_STORE_CONTEXT');
    }

    validateStoreAccess(context.user, context.user.storeId);
    
    const startTime = Date.now();
    
    try {
      // Fast routing (< 1ms)
      if (statusCallback) statusCallback('Analyzing query type...');
      const routing = this.router.routeQuery(query);
      
      let result;
      if (routing.pipeline === 'FUNCTION') {
        if (statusCallback) statusCallback('Processing business data...');
        result = await this.handleFunctionQueryFast(query, context, statusCallback);
      } else {
        if (statusCallback) statusCallback('Searching knowledge base...');
        result = await this.handleKnowledgeQueryFast(query, context);
      }

      result.routing = routing;
      result.totalTime = Date.now() - startTime;
      result.storeId = context.user.storeId;

      return result;

    } catch (error) {
      this.logger.error('Fast agent failed:', error);
      throw new BusinessError(`Failed to process query: ${error.message}`, 'FAST_AGENT_ERROR');
    }
  }

  /**
   * Fast function handling with single Claude call
   */
  async handleFunctionQueryFast(query, context, statusCallback = null) {
    const systemPrompt = `You are a business analyst for a liquor store. Your job:

1. CALL the appropriate function to get data (use predefined functions when available)
2. If no predefined function matches, use run_sql to write a custom query
3. TRANSLATE results into natural, conversational language

DATABASE SCHEMA (for run_sql queries):
- inv: Product inventory (sku, name, cat=category, price, acost=avg_cost, mtd_dol, ytd_dol, mtd_units, ytd_units)
- stk: Store stock (sku, store, floor, back, smin=min_stock, smax=max_stock, sdate=last_sale)
- jnh: Transaction headers (sale, date, total, store, customer)
- jnl: Transaction lines (sale, sku, qty, price, cost)
- cat: Categories (cat, name)
- typ: Product types (type, name)
- cus: Customers (cus, firstname, lastname, phone)

SQL RULES for run_sql:
- ALWAYS filter by store = '${context.user.storeId}' for store-specific tables (stk, jnh)
- Cast money columns to ::numeric for calculations (price::numeric, total::numeric)
- Only SELECT queries allowed
- Use proper PostgreSQL syntax
- ALWAYS use ILIKE for text search (case-insensitive)
- For product searches: use ILIKE '%term%' and strip apostrophes/special chars. Example: user says "titos" → search ILIKE '%tito%' (will match "Tito's Handmade Vodka")
- When searching by name, also search the short name column (sname) with ILIKE
- If first search returns 0 results, try a broader search with fewer characters

RESPONSE RULES:
- You NEVER calculate anything yourself
- You ONLY use numbers from function results or SQL results
- Be helpful and conversational
- Give actionable insights

Store: ${context.user.storeName || 'Unknown'} (ID: ${context.user.storeId})
User: ${context.user.username}`;

    // Get suggested functions to speed up selection, but always include run_sql as backup
    const suggestedFunctions = this.router.suggestFunctions(query);
    let relevantTools;
    
    if (suggestedFunctions.length > 0) {
      // Include suggested functions + run_sql
      const suggestedSchemas = this.functionSchemas.filter(f => suggestedFunctions.includes(f.name));
      const sqlTool = this.functionSchemas.find(f => f.name === 'run_sql');
      relevantTools = [...suggestedSchemas, sqlTool];
    } else {
      // Use all tools if no suggestions
      relevantTools = this.functionSchemas;
    }

    if (statusCallback) statusCallback('Calling business functions...');
    
    try {
      const response = await this.anthropic.messages.create({
        model: this.config.anthropic.model,
        max_tokens: this.config.anthropic.maxTokens || 4000,
        temperature: 0.3, // Slightly lower for more consistent function calling
        system: systemPrompt,
        tools: relevantTools,
        messages: [{ role: 'user', content: query }]
      });

      // If Claude chose to call functions, execute them
      if (response.stop_reason === 'tool_use') {
        const toolUses = response.content.filter(c => c.type === 'tool_use');
        const toolResults = [];
        let functionCount = 0;

        for (const toolUse of toolUses) {
          if (statusCallback) statusCallback(`Running ${toolUse.name}...`);
          
          try {
            let result;
            
            // Handle SQL fallback tool
            if (toolUse.name === 'run_sql') {
              result = await this.executeSQLQuery(toolUse.input, context);
            } else {
              // Regular function execution
              result = await executeFunction(
                toolUse.name,
                this.db,
                toolUse.input,
                context
              );
            }

            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: JSON.stringify(result)
            });

            functionCount++;
            
            this.logger.info('Function executed', {
              function: toolUse.name,
              storeId: context.user.storeId,
              executionTime: Date.now()
            });

          } catch (error) {
            this.logger.error(`Function failed: ${toolUse.name}`, error);
            
            toolResults.push({
              type: 'tool_result', 
              tool_use_id: toolUse.id,
              content: JSON.stringify({
                error: true,
                message: `Failed to get ${toolUse.name}: ${error.message}`
              }),
              is_error: true
            });
          }
        }

        // Get Claude's response to the function results
        if (statusCallback) statusCallback('Formatting results...');
        
        const finalResponse = await this.anthropic.messages.create({
          model: this.config.anthropic.model,
          max_tokens: this.config.anthropic.maxTokens || 4000,
          temperature: 0.3,
          system: systemPrompt,
          tools: relevantTools,
          messages: [
            { role: 'user', content: query },
            { role: 'assistant', content: response.content },
            { role: 'user', content: toolResults }
          ]
        });

        const finalText = finalResponse.content
          ?.filter(c => c.type === 'text')
          ?.map(c => c.text)
          ?.join('') || 'I got the data but had trouble formatting it.';

        return {
          response: finalText,
          functionsCalled: functionCount,
          pipeline: 'FUNCTION',
          suggestedQueries: this.generateFollowUps(query, context),
          claudeApiCalls: 2, // Function selection + response formatting
          accuracy: { functionsExecuted: functionCount }
        };
      
      } else {
        // Claude responded without function calls
        const directText = response.content
          ?.filter(c => c.type === 'text')
          ?.map(c => c.text)
          ?.join('') || "I couldn't determine what business data you need.";

        return {
          response: directText,
          functionsCalled: 0,
          pipeline: 'FUNCTION',
          suggestedQueries: this.generateFollowUps(query, context),
          claudeApiCalls: 1
        };
      }

    } catch (error) {
      this.logger.error('Fast function query failed:', error);
      throw new BusinessError(`Function query failed: ${error.message}`, 'FUNCTION_QUERY_ERROR');
    }
  }

  /**
   * Fast knowledge query (fallback to simple response)
   */
  async handleKnowledgeQueryFast(query, context) {
    // For knowledge queries, provide simple predefined responses
    const knowledgeResponse = `I'm focused on analyzing your business data. Here are some things I can help with:

• **Reordering**: "What needs to be reordered?" or "Show me low stock items"
• **Sales**: "How did we do today?" or "Show me last month's revenue"  
• **Products**: "What are my top sellers?" or "Which products are most profitable?"
• **Customers**: "Who are my best customers?" or "Show me customer analytics"

What would you like to know about your business?`;

    return {
      response: knowledgeResponse,
      functionsCalled: 0,
      pipeline: 'KNOWLEDGE',
      suggestedQueries: [
        'What needs to be reordered this week?',
        'Show me last 30 days revenue',
        'What are my top selling products?'
      ],
      claudeApiCalls: 0
    };
  }

  /**
   * Generate contextual follow-up questions
   */
  generateFollowUps(query, context) {
    const queryLower = query.toLowerCase();
    
    if (queryLower.includes('reorder')) {
      return [
        'What are my top selling products?',
        'Show me last week\'s revenue',
        'Which categories perform best?'
      ];
    }
    
    if (queryLower.includes('revenue') || queryLower.includes('sales')) {
      return [
        'What needs to be reordered?',
        'Show me profit margins by product',
        'Who are my best customers?'
      ];
    }
    
    return [
      'What needs to be reordered urgently?',
      'How did we do last month?',
      'Show me my top selling products'
    ];
  }

  /**
   * Execute SQL query for fallback functionality
   * @param {Object} input - Tool input with query and explanation
   * @param {Object} context - Request context
   * @returns {Object} SQL results
   */
  async executeSQLQuery(input, context) {
    const { query, explanation } = input;
    const storeId = context.user.storeId;

    // Validate SQL query for security
    if (!this.validateSQL(query)) {
      throw new BusinessError('Invalid SQL query - only SELECT statements allowed', 'INVALID_SQL');
    }

    // Validate store filter for store-specific tables
    if (!this.validateStoreFilter(query, storeId)) {
      throw new BusinessError(`SQL query must include store filter: WHERE store = '${storeId}'`, 'MISSING_STORE_FILTER');
    }

    this.logger.info('Executing SQL fallback query', { 
      sql: query.substring(0, 100),
      storeId,
      explanation 
    });

    try {
      // Execute the SQL query with timeout
      const result = await Promise.race([
        this.db.query(query),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Query timeout')), 10000)
        )
      ]);

      return {
        success: true,
        rows: result.rows.slice(0, 100), // Limit results
        rowCount: result.rowCount,
        explanation,
        truncated: result.rowCount > 100
      };

    } catch (error) {
      this.logger.error('SQL query failed:', error);
      throw new BusinessError(`SQL query failed: ${error.message}`, 'SQL_EXECUTION_ERROR');
    }
  }

  /**
   * Validate SQL query for security
   * @param {string} sql - SQL query to validate
   * @returns {boolean} Whether query is safe
   */
  validateSQL(sql) {
    const sqlUpper = sql.toUpperCase().trim();
    
    // Must start with SELECT
    if (!sqlUpper.startsWith('SELECT')) {
      return false;
    }

    // Forbidden keywords
    const forbidden = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 
      'TRUNCATE', 'EXEC', 'EXECUTE', 'DECLARE', 'SET',
      'GRANT', 'REVOKE', 'BACKUP', 'RESTORE'
    ];

    for (const keyword of forbidden) {
      if (sqlUpper.includes(keyword)) {
        return false;
      }
    }

    // Reasonable length limit
    if (sql.length > 2000) {
      return false;
    }

    return true;
  }

  /**
   * Validate that store filter is included for store-specific tables
   * @param {string} sql - SQL query
   * @param {string} storeId - Store ID
   * @returns {boolean} Whether store filter is present
   */
  validateStoreFilter(sql, storeId) {
    const sqlLower = sql.toLowerCase();
    
    // Tables that require store filtering
    const storeTables = ['stk', 'jnh', 'poh'];
    
    // Check if any store-specific tables are used
    const hasStoreTables = storeTables.some(table => {
      const regex = new RegExp(`\\b${table}\\b`);
      return regex.test(sqlLower);
    });
    
    if (!hasStoreTables) {
      return true; // No store tables = no filter needed
    }
    
    // Check for store filter
    const storeFilter = new RegExp(`store\\s*=\\s*'${storeId}'`);
    return storeFilter.test(sqlLower);
  }

  /**
   * Health metrics
   */
  getHealthMetrics() {
    return {
      status: 'healthy',
      functionsLoaded: this.functionSchemas.length,
      routerType: 'fast_keyword',
      optimizations: ['cached_schemas', 'keyword_routing', 'reduced_api_calls', 'sql_fallback']
    };
  }
}

module.exports = { FastStoreAgent };