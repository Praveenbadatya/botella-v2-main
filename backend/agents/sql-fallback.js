/**
 * SQL Fallback Agent
 * 
 * When function calling fails or the query doesn't match any function,
 * this agent can generate and execute SQL queries for complex business questions.
 * 
 * SECURITY: This is powerful but risky. Only SELECT queries allowed.
 */

const Anthropic = require('@anthropic-ai/sdk');
const { BusinessError } = require('../utils/errors');

class SQLFallbackAgent {
  constructor(config, db, logger) {
    this.anthropic = new Anthropic({
      apiKey: config.anthropic.apiKey
    });
    this.db = db;
    this.logger = logger;
    this.config = config;
  }

  /**
   * Generate and execute SQL for complex queries that functions can't handle
   * @param {string} query - User's natural language query
   * @param {Object} context - Request context
   * @returns {Object} SQL results formatted as natural language
   */
  async handleSQLFallback(query, context) {
    const storeId = context.user.storeId;

    // Get database schema context
    const schemaContext = await this.getSchemaContext(storeId);

    const systemPrompt = `You are a SQL expert for a liquor store database. Generate PostgreSQL queries to answer business questions.

DATABASE SCHEMA:
${schemaContext}

CRITICAL RULES:
- ONLY SELECT queries allowed - never INSERT, UPDATE, DELETE, DROP, etc.
- ALWAYS filter by store = ${storeId} in any query involving store-specific tables
- Use proper PostgreSQL syntax with explicit type casting (::numeric, ::date)
- Handle money types properly - cast to ::numeric for calculations  
- Return a valid JSON object with: {"sql": "your query here", "explanation": "what this query does"}
- Keep explanations business-focused, not technical

EXAMPLE RESPONSE:
{
  "sql": "SELECT COUNT(*) as product_count FROM inv LEFT JOIN stk ON inv.sku = stk.sku AND stk.store = 1 WHERE stk.floor + stk.back > 0",
  "explanation": "This counts how many products are currently in stock at your store"
}

User Question: ${query}`;

    try {
      // Generate SQL query
      this.logger.info('Generating SQL for fallback query', { query, storeId });

      const response = await this.anthropic.messages.create({
        model: this.config.anthropic.model,
        max_tokens: 1000,
        temperature: 0.1, // Low temperature for more deterministic SQL
        messages: [{ role: 'user', content: query }],
        system: systemPrompt
      });

      const responseText = response.content[0].text;
      
      // Parse the JSON response
      let queryInfo;
      try {
        queryInfo = JSON.parse(responseText);
      } catch (parseError) {
        // If JSON parsing fails, try to extract SQL from the response
        const sqlMatch = responseText.match(/```sql\n(.*?)```/s);
        if (sqlMatch) {
          queryInfo = {
            sql: sqlMatch[1].trim(),
            explanation: "Custom SQL query generated for your request"
          };
        } else {
          throw new Error('Could not parse SQL response');
        }
      }

      // Validate the SQL query
      if (!queryInfo.sql || typeof queryInfo.sql !== 'string') {
        throw new Error('No valid SQL query generated');
      }
      
      this.validateSQL(queryInfo.sql);

      // Execute the query
      this.logger.info('Executing SQL fallback query', { sql: queryInfo.sql.substring(0, 100) });
      
      const result = await this.db.query(queryInfo.sql);
      
      // Format the results
      const formattedResponse = this.formatSQLResults(result, queryInfo.explanation, query);
      
      this.logger.info('SQL fallback completed successfully', { 
        rowCount: result.rowCount,
        storeId 
      });

      return {
        response: formattedResponse,
        metadata: {
          pipeline: 'sql_fallback',
          sqlGenerated: queryInfo.sql,
          explanation: queryInfo.explanation,
          rowCount: result.rowCount
        }
      };

    } catch (error) {
      this.logger.error('SQL fallback failed:', error);
      
      throw new BusinessError(
        `I couldn't process that query: ${error.message}`,
        'SQL_FALLBACK_ERROR'
      );
    }
  }

  /**
   * Get database schema context for SQL generation
   * @param {string} storeId - Store ID for context
   * @returns {string} Schema description
   */
  async getSchemaContext(storeId) {
    // This provides the LLM with table structure information
    return `
MAIN TABLES:
- inv: Product inventory master (sku, name, cat=category, acost=cost, invprice=price, ml=size)
- stk: Store-specific stock (sku, store, floor=floor_stock, back=back_stock, smin=min_stock, sord=suggested_order)
- jnh: Journal headers - transactions (sale, store, date, total, customer)
- jnl: Journal lines - transaction details (sale, sku, qty, price, cost, discount)
- hst: Historical sales data (sku, store, date, qty, price, cost)

SAMPLE QUERY PATTERNS:
- Current stock: SELECT inv.name, stk.floor + stk.back as stock FROM inv LEFT JOIN stk ON inv.sku = stk.sku AND stk.store = ${storeId}
- Revenue: SELECT SUM(jnh.total::numeric) FROM jnh WHERE store = ${storeId} AND date >= '2025-11-01'
- Top products: SELECT inv.name, SUM(hst.qty) as units FROM hst JOIN inv ON hst.sku = inv.sku WHERE hst.store = ${storeId} GROUP BY inv.name ORDER BY units DESC

STORE_ID: ${storeId}
`;
  }

  /**
   * Validate SQL query for security
   * @param {string} sql - SQL query to validate
   */
  validateSQL(sql) {
    const sqlUpper = sql.toUpperCase().trim();
    
    // Must start with SELECT
    if (!sqlUpper.startsWith('SELECT')) {
      throw new Error('Only SELECT queries are allowed');
    }

    // Forbidden keywords
    const forbidden = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 
      'TRUNCATE', 'EXEC', 'EXECUTE', 'DECLARE', 'SET',
      'GRANT', 'REVOKE', 'BACKUP', 'RESTORE'
    ];

    for (const keyword of forbidden) {
      if (sqlUpper.includes(keyword)) {
        throw new Error(`Forbidden SQL operation: ${keyword}`);
      }
    }

    // Must be reasonable length (prevent extremely complex queries)
    if (sql.length > 2000) {
      throw new Error('Query too long - please simplify your request');
    }
  }

  /**
   * Format SQL results into natural language
   * @param {Object} result - Database query result
   * @param {string} explanation - What the query does
   * @param {string} originalQuery - User's original question
   * @returns {string} Formatted response
   */
  formatSQLResults(result, explanation, originalQuery) {
    const rows = result.rows;
    const rowCount = result.rowCount;

    if (rowCount === 0) {
      return `I searched your data for "${originalQuery}" but didn't find any matching results. ${explanation}`;
    }

    let response = `Here's what I found for "${originalQuery}":\n\n`;
    response += `${explanation}\n\n`;

    if (rowCount === 1 && rows[0] && Object.keys(rows[0]).length === 1) {
      // Single value result
      const value = Object.values(rows[0])[0];
      const key = Object.keys(rows[0])[0];
      response += `**${key}:** ${this.formatValue(value)}`;
    } else if (rowCount <= 10) {
      // Table format for small result sets
      response += this.formatAsTable(rows);
    } else {
      // Summary for large result sets
      response += `Found ${rowCount} results. Here are the top 10:\n\n`;
      response += this.formatAsTable(rows.slice(0, 10));
      response += `\n\n*Showing 10 of ${rowCount} total results*`;
    }

    return response;
  }

  /**
   * Format rows as a simple table
   * @param {Array} rows - Database rows
   * @returns {string} Formatted table
   */
  formatAsTable(rows) {
    if (!rows || rows.length === 0) return 'No data found.';

    const columns = Object.keys(rows[0]);
    let table = '';

    // Header
    table += columns.map(col => col.replace(/_/g, ' ').toUpperCase()).join(' | ') + '\\n';
    table += columns.map(() => '---').join(' | ') + '\\n';

    // Rows
    rows.forEach(row => {
      table += columns.map(col => this.formatValue(row[col])).join(' | ') + '\\n';
    });

    return table;
  }

  /**
   * Format individual values for display
   * @param {any} value - Value to format
   * @returns {string} Formatted value
   */
  formatValue(value) {
    if (value === null || value === undefined) return 'N/A';
    if (typeof value === 'number') {
      if (Number.isInteger(value)) return value.toLocaleString();
      return value.toFixed(2);
    }
    if (typeof value === 'string' && value.startsWith('$')) {
      return value; // Already formatted as currency
    }
    return String(value);
  }
}

module.exports = { SQLFallbackAgent };