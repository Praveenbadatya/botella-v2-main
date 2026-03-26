/**
 * Store Agent
 * 
 * AI agent specialized for store owners. Handles function calling pipeline
 * where LLM selects functions but NEVER does calculations.
 * 
 * Architecture:
 * 1. Router classifies intent (function vs knowledge)
 * 2. Function pipeline: LLM picks function → validation → deterministic execution → LLM translates result
 * 3. Knowledge pipeline: Vector search → context retrieval → LLM response
 * 4. Validation: Every number must trace to function output
 */

const Anthropic = require('@anthropic-ai/sdk');
const { getAllFunctionSchemas, executeFunction, getFunctionMetadata } = require('./function-registry');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { SQLFallbackAgent } = require('./sql-fallback');

class StoreAgent {
  constructor(config, db, logger) {
    this.anthropic = new Anthropic({
      apiKey: config.anthropic.apiKey
    });
    this.db = db;
    this.logger = logger;
    this.config = config;
    
    // Function calling configuration
    this.functionSchemas = getAllFunctionSchemas('all'); // All implemented functions (P0 + P1)
    this.maxFunctionCalls = 3; // Prevent infinite loops
    this.accuracyTarget = 0.95; // 95% function selection accuracy
    
    // SQL fallback for complex queries
    this.sqlFallback = new SQLFallbackAgent(config, db, logger);
  }

  /**
   * Route query to appropriate pipeline
   * @param {string} query - User query
   * @param {Object} context - Request context
   * @returns {Object} Routing decision
   */
  async routeQuery(query, context) {
    const routingPrompt = `
You are a query router for a liquor store management system. Classify queries into two types:

FUNCTION: Business logic queries that need data analysis or calculations
- Examples: "What should I reorder?", "How did we do today?", "Show me top sellers", "What's our profit margin?"
- These require calling business logic functions that do the actual calculations

KNOWLEDGE: Product information, advice, or educational content
- Examples: "What pairs with this wine?", "Tell me about bourbon aging", "How do I price new products?"
- These require retrieving information from knowledge base

Respond with EXACTLY one word: FUNCTION or KNOWLEDGE

Query: "${query}"`;

    try {
      const response = await this.anthropic.messages.create({
        model: this.config.anthropic.model,
        max_tokens: 10,
        temperature: 0,
        messages: [{ role: 'user', content: routingPrompt }]
      });

      const classification = response.content[0].text.trim().toUpperCase();
      
      if (!['FUNCTION', 'KNOWLEDGE'].includes(classification)) {
        this.logger.warn(`Router returned invalid classification: ${classification}`);
        return { pipeline: 'FUNCTION', confidence: 'low' }; // Default to function pipeline
      }

      return {
        pipeline: classification,
        confidence: 'high' // For now, assume high confidence. TODO: Add confidence scoring
      };

    } catch (error) {
      this.logger.error('Query routing failed:', error);
      return { pipeline: 'FUNCTION', confidence: 'low' }; // Default fallback
    }
  }

  /**
   * Function calling pipeline - LLM picks function, deterministic code executes
   * @param {string} query - User query
   * @param {Object} context - Request context
   * @param {Function} statusCallback - Optional status callback for streaming
   * @returns {Object} Function result and natural language response
   */
  async handleFunctionQuery(query, context, statusCallback = null) {
    const systemPrompt = `You are a business analyst AI for a liquor store management system. Your job is to:

1. SELECT the right business function to answer the user's question
2. TRANSLATE the function results into clear, natural language

CRITICAL RULES:
- You NEVER do calculations yourself. Functions do ALL the math.
- You NEVER make up numbers. Only use numbers from function results.
- Always call a function first, then explain the results in natural language.
- Be conversational but accurate. Store owners are busy - give them actionable insights.

Available Functions:
${this.functionSchemas.map(f => `- ${f.name}: ${f.description}`).join('\n')}

Store Context:
- Store ID: ${context.user?.storeId || 'unknown'}
- Store Name: ${context.user?.storeName || 'Unknown Store'}
- User: ${context.user?.username || 'Unknown User'}`;

    try {
      let conversationHistory = [
        { role: 'user', content: query }
      ];

      let functionCallCount = 0;
      let lastResponse = null;

      while (functionCallCount < this.maxFunctionCalls) {
        const response = await this.anthropic.messages.create({
          model: this.config.anthropic.model,
          max_tokens: this.config.anthropic.maxTokens,
          temperature: this.config.anthropic.temperature,
          system: systemPrompt,
          tools: this.functionSchemas,
          messages: conversationHistory
        });

        lastResponse = response;

        // If no tool calls, we have our final response
        if (response.stop_reason !== 'tool_use') {
          break;
        }

        // Execute function calls
        const toolUses = response.content.filter(c => c.type === 'tool_use');
        const toolResults = [];

        for (const toolUse of toolUses) {
          try {
            this.logger.info(`Executing function: ${toolUse.name}`);
            if (statusCallback) statusCallback(`Running ${toolUse.name}...`);
            
            const result = await executeFunction(
              toolUse.name,
              this.db,
              toolUse.input,
              context
            );

            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: JSON.stringify(result)
            });

            // Log function execution for monitoring
            this.logger.info('Function executed successfully', {
              functionName: toolUse.name,
              storeId: context.user?.storeId,
              executionTime: result.executedAt
            });

          } catch (error) {
            this.logger.error(`Function execution failed: ${toolUse.name}`, error);
            
            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: JSON.stringify({
                error: true,
                message: `Failed to execute ${toolUse.name}: ${error.message}`,
                fallback: this.generateFallbackResponse(toolUse.name, error)
              }),
              is_error: true
            });
          }
        }

        // Add assistant response and tool results to conversation
        conversationHistory.push({ role: 'assistant', content: response.content });
        conversationHistory.push({ role: 'user', content: toolResults });

        functionCallCount++;
        if (statusCallback) statusCallback('Preparing response...');
      }

      if (functionCallCount >= this.maxFunctionCalls) {
        this.logger.warn('Hit max function call limit', { query, storeId: context.user?.storeId });
      }

      // Extract final response text
      const finalText = lastResponse?.content
        ?.filter(c => c.type === 'text')
        ?.map(c => c.text)
        ?.join('') || 'I apologize, but I was unable to process your request.';

      return {
        response: finalText,
        functionsCalled: functionCallCount,
        pipeline: 'function',
        suggestedQueries: this.generateFollowUpQuestions(query, finalText, context),
        accuracy: {
          functionsExecuted: functionCallCount,
          maxAllowed: this.maxFunctionCalls,
          completedSuccessfully: lastResponse?.stop_reason !== 'tool_use'
        },
        metadata: {
          conversationLength: conversationHistory.length,
          processingTime: Date.now()
        }
      };

    } catch (error) {
      this.logger.error('Function pipeline failed:', error);
      throw new BusinessError(`Failed to process query: ${error.message}`, 'FUNCTION_PIPELINE_ERROR');
    }
  }

  /**
   * Knowledge pipeline - Try SQL fallback for complex queries
   * @param {string} query - User query  
   * @param {Object} context - Request context
   * @returns {Object} Knowledge response
   */
  async handleKnowledgeQuery(query, context) {
    // Try SQL fallback for business data queries that don't match functions
    try {
      this.logger.info('Attempting SQL fallback for knowledge query', { 
        query: query.substring(0, 100),
        storeId: context.user.storeId 
      });

      const fallbackResult = await this.sqlFallback.handleSQLFallback(query, context);
      
      return {
        response: fallbackResult.response,
        pipeline: 'sql_fallback',
        metadata: fallbackResult.metadata,
        suggestedQueries: [
          'What should I reorder this week?',
          'How did we do today?',
          'Show me my top selling products'
        ]
      };

    } catch (error) {
      this.logger.warn('SQL fallback failed, using default knowledge response:', error);
      
      // Fall back to the original knowledge response
      return {
        response: `I'd love to help with that question about "${query}", but I'm currently focused on helping you with business analytics and inventory decisions. I can help you with things like:

- What products to reorder
- How your sales are performing  
- Revenue and profit analysis
- Inventory management

The knowledge base for product information and industry advice is coming soon! In the meantime, is there anything about your store's performance I can help analyze?`,
        pipeline: 'knowledge',
        status: 'not_implemented',
        suggestedQueries: [
          'What should I reorder this week?',
          'How did we do today?',
          'Show me my top selling products'
        ]
      };
    }
  }

  /**
   * Save conversation message to database
   */
  async saveConversationMessage(conversationId, role, content, functionCalls = null) {
    try {
      const result = await this.db.query(`
        INSERT INTO conversation_messages (conversation_id, role, content, function_calls)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `, [conversationId, role, content, functionCalls ? JSON.stringify(functionCalls) : null]);
      
      return result.rows[0].id;
    } catch (error) {
      this.logger.error('Failed to save conversation message:', error);
      return null; // Don't break chat if persistence fails
    }
  }

  /**
   * Get or create conversation for user
   */
  async getOrCreateConversation(storeId, userId, title = null) {
    try {
      // Look for active conversation (updated within last 24 hours)
      let result = await this.db.query(`
        SELECT id FROM conversations 
        WHERE store_id = $1 AND user_id = $2 
        AND updated_at > NOW() - INTERVAL '24 hours'
        ORDER BY updated_at DESC 
        LIMIT 1
      `, [storeId, userId]);

      if (result.rows.length > 0) {
        // Update the existing conversation timestamp
        await this.db.query(`
          UPDATE conversations SET updated_at = CURRENT_TIMESTAMP 
          WHERE id = $1
        `, [result.rows[0].id]);
        
        return result.rows[0].id;
      }

      // Create new conversation
      result = await this.db.query(`
        INSERT INTO conversations (store_id, user_id, title)
        VALUES ($1, $2, $3)
        RETURNING id
      `, [storeId, userId, title || 'Chat Session']);

      return result.rows[0].id;
    } catch (error) {
      this.logger.error('Failed to get/create conversation:', error);
      return null;
    }
  }

  /**
   * Main chat handler with streaming callbacks
   * @param {string} query - User query
   * @param {Object} context - Request context with user info
   * @param {Function} statusCallback - Called with status updates
   * @returns {Object} Agent response
   */
  async chatWithStreaming(query, context, statusCallback = null) {
    // Validate inputs
    if (!query?.trim()) {
      throw new BusinessError('Query cannot be empty', 'EMPTY_QUERY');
    }

    if (!context?.user?.storeId) {
      throw new BusinessError('Store context required', 'MISSING_STORE_CONTEXT');
    }

    // Security: validate store access
    validateStoreAccess(context.user, context.user.storeId);

    try {
      // Get or create conversation for persistence
      const conversationId = await this.getOrCreateConversation(
        context.user.storeId, 
        context.user.username,
        query.substring(0, 50) + '...'
      );

      // Save user message
      if (conversationId) {
        await this.saveConversationMessage(conversationId, 'user', query);
      }

      this.logger.info('Processing query', {
        query: query.substring(0, 100),
        storeId: context.user.storeId,
        username: context.user.username,
        conversationId
      });

      // Route to appropriate pipeline
      if (statusCallback) statusCallback('Determining query type...');
      const routing = await this.routeQuery(query, context);
      
      let result;
      if (routing.pipeline === 'FUNCTION') {
        if (statusCallback) statusCallback('Analyzing business data...');
        result = await this.handleFunctionQuery(query, context, statusCallback);
      } else {
        if (statusCallback) statusCallback('Searching knowledge base...');
        result = await this.handleKnowledgeQuery(query, context);
      }

      // Add routing metadata
      result.routing = routing;
      result.processedAt = new Date().toISOString();
      result.storeId = context.user.storeId;

      // Save assistant response to conversation
      if (conversationId && result.response) {
        await this.saveConversationMessage(
          conversationId, 
          'assistant', 
          result.response,
          result.functionsCalled > 0 ? { 
            pipeline: routing.pipeline,
            functionsCalled: result.functionsCalled 
          } : null
        );
      }

      this.logger.info('Query processed successfully', {
        pipeline: routing.pipeline,
        storeId: context.user.storeId,
        functionsCalled: result.functionsCalled || 0,
        conversationId
      });

      return result;

    } catch (error) {
      this.logger.error('Chat processing failed:', error);
      
      if (error instanceof BusinessError) {
        throw error;
      }
      
      throw new BusinessError(
        `Chat processing failed: ${error.message}`,
        'CHAT_PROCESSING_ERROR'
      );
    }
  }

  /**
   * Main chat handler - routes and processes queries
   * @param {string} query - User query
   * @param {Object} context - Request context with user info
   * @returns {Object} Agent response
   */
  async chat(query, context) {
    return this.chatWithStreaming(query, context, null);
  }

  /**
   * Generate contextual follow-up questions based on the query and response
   * @param {string} originalQuery - User's original query
   * @param {string} response - Agent's response
   * @param {Object} context - Request context
   * @returns {Array} Array of follow-up questions
   */
  generateFollowUpQuestions(originalQuery, response, context) {
    const followUps = [];
    
    // Analyze query type to suggest relevant follow-ups
    const queryLower = originalQuery.toLowerCase();
    
    if (queryLower.includes('reorder') || queryLower.includes('stock') || queryLower.includes('inventory')) {
      followUps.push(
        "What products are completely out of stock?",
        "How much will these reorders cost?",
        "Show me slow-moving products to reduce orders"
      );
    } else if (queryLower.includes('revenue') || queryLower.includes('sales') || queryLower.includes('profit')) {
      followUps.push(
        "What are our top selling products?",
        "Compare this month to last month",
        "How are different categories performing?"
      );
    } else if (queryLower.includes('product') || queryLower.includes('search') || queryLower.includes('find')) {
      followUps.push(
        "What's the profit margin on these products?",
        "How are these products selling?",
        "What similar products do we carry?"
      );
    } else if (queryLower.includes('data') || queryLower.includes('information')) {
      followUps.push(
        "What should I reorder this week?",
        "Show me today's revenue summary",
        "Find my best performing products"
      );
    }
    
    // Add default business intelligence follow-ups if no specific ones match
    if (followUps.length === 0) {
      followUps.push(
        "What should I reorder this week?",
        "How did we perform today?",
        "Show me top selling products"
      );
    }
    
    // Return up to 3 follow-ups
    return followUps.slice(0, 3);
  }

  /**
   * Generate follow-up questions based on the query and response
   * @param {string} query - Original user query
   * @param {string} response - Agent response
   * @param {Object} context - Request context
   * @returns {Array<string>} Array of follow-up questions
   */
  generateFollowUpQuestions(query, response, context) {
    // Smart follow-up generation based on query type
    const queryLower = query.toLowerCase();
    
    if (queryLower.includes('reorder') || queryLower.includes('stock') || queryLower.includes('inventory')) {
      return [
        'What are my top selling products this month?',
        'Show me items that haven\'t sold in 30 days',
        'How much revenue did we do this week?'
      ];
    }
    
    if (queryLower.includes('revenue') || queryLower.includes('sales') || queryLower.includes('money')) {
      return [
        'What products are driving the most profit?',
        'How does this compare to last month?',
        'Show me our slowest moving items'
      ];
    }
    
    if (queryLower.includes('top') || queryLower.includes('best') || queryLower.includes('selling')) {
      return [
        'What should I reorder based on these sales?',
        'How much profit did these top products generate?',
        'Which categories are performing best?'
      ];
    }
    
    // Default follow-ups
    return [
      'What should I reorder this week?',
      'How did we do today?',
      'Show me my top selling products'
    ];
  }

  /**
   * Generate fallback response when function fails
   * @param {string} functionName - Name of failed function
   * @param {Error} error - The error that occurred
   * @returns {string} Fallback response
   */
  generateFallbackResponse(functionName, error) {
    const fallbacks = {
      reorderRecommendations: "I'm having trouble accessing your inventory data right now. Please check your current stock levels manually and consider reordering items that are running low.",
      
      revenueSummary: "I can't access your sales data at the moment. Please check your point-of-sale system for today's revenue and transaction information.",
      
      default: "I'm experiencing a technical issue and can't process that request right now. Please try again in a few minutes or contact support if the problem persists."
    };

    return fallbacks[functionName] || fallbacks.default;
  }

  /**
   * Get agent health and performance metrics
   * @returns {Object} Health metrics
   */
  getHealthMetrics() {
    return {
      functionSchemas: this.functionSchemas.length,
      maxFunctionCalls: this.maxFunctionCalls,
      accuracyTarget: this.accuracyTarget,
      availableFunctions: this.functionSchemas.map(f => f.name),
      status: 'healthy'
    };
  }
}

module.exports = { StoreAgent };