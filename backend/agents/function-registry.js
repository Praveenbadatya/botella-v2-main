/**
 * Function Registry
 * 
 * Central registry of all available business logic functions.
 * This is what the AI agent uses to understand what functions it can call.
 * 
 * Each function has:
 * - Schema definition for the LLM
 * - Implementation reference
 * - Validation rules
 * - Test coverage requirements
 */

const { reorderRecommendations, ReorderInputSchema } = require('../functions/p0-reorder');
const { revenueSummary, RevenueSummaryInputSchema } = require('../functions/p0-revenue-summary');

// P1 Functions
const { dataInfo, DataInfoInputSchema } = require('../functions/p1-data-info');
const { productSearch, ProductSearchInputSchema } = require('../functions/p1-product-search');
const { topSellers, TopSellersInputSchema } = require('../functions/p1-top-sellers');
const { slowMovers, SlowMoversInputSchema } = require('../functions/p1-slow-movers');
const { performanceComparison, PerformanceComparisonInputSchema } = require('../functions/p1-performance-comparison');
const { customerIntelligence } = require('../functions/p1-customer-intelligence');
const { categoryPerformance } = require('../functions/p1-category-performance');
const { marginAnalysis } = require('../functions/p1-margin-analysis');

/**
 * P0 Functions - Critical business logic that must be 100% accurate
 * These are the core value drivers for store owners
 */
const P0_FUNCTIONS = {
  reorderRecommendations: {
    name: 'reorderRecommendations',
    description: 'Get intelligent reorder recommendations based on current stock, sales velocity, and business rules. Shows what products need to be ordered, why, and estimated costs.',
    implementation: reorderRecommendations,
    schema: ReorderInputSchema,
    category: 'inventory',
    priority: 'P0',
    examples: [
      'What should I reorder this week?',
      'Show me critical stock items',
      'What bourbon products need reordering?',
      'Give me reorder recommendations for just high urgency items'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        urgencyLevel: {
          type: 'string',
          enum: ['all', 'critical', 'high', 'medium'],
          default: 'all',
          description: 'Filter by urgency level. Critical = out of stock, High = below minimum, Medium = low weeks supply'
        },
        category: {
          type: 'string',
          description: 'Optional: filter by product category (e.g., "bourbon", "wine", "vodka")'
        },
        maxItems: {
          type: 'integer',
          minimum: 1,
          maximum: 500,
          default: 50,
          description: 'Maximum number of items to return'
        },
        includeOverstock: {
          type: 'boolean',
          default: false,
          description: 'Whether to include items that are overstocked'
        }
      },
      required: ['storeId']
    },
    testCoverage: {
      required: true,
      testFile: 'tests/functions/p0-reorder.test.js',
      minCases: 15
    }
  },

  revenueSummary: {
    name: 'revenueSummary',
    description: 'Get comprehensive revenue and performance summary for any time period. Includes revenue, profit, transaction metrics, and comparison to previous periods.',
    implementation: revenueSummary,
    schema: RevenueSummaryInputSchema,
    category: 'analytics',
    priority: 'P0',
    examples: [
      'How did we do today?',
      'Show me this month\'s revenue',
      'Compare last week to the week before',
      'What was yesterday\'s profit margin?',
      'How are we performing year to date?'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        period: {
          type: 'string',
          enum: ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'last_30_days', 'last_90_days', 'ytd'],
          default: 'today',
          description: 'Time period for the analysis'
        },
        compareWith: {
          type: 'string',
          enum: ['previous_period', 'same_period_last_year', 'none'],
          default: 'previous_period',
          description: 'What to compare the results with'
        },
        includeChannelBreakdown: {
          type: 'boolean',
          default: true,
          description: 'Include breakdown by sales channel (online vs in-store)'
        },
        includeHourlyBreakdown: {
          type: 'boolean',
          default: false,
          description: 'Include hour-by-hour breakdown (for single day periods)'
        }
      },
      required: ['storeId']
    },
    testCoverage: {
      required: true,
      testFile: 'tests/functions/p0-revenue-summary.test.js',
      minCases: 20
    }
  }
};

/**
 * P1 Functions - Important but not critical (implemented)
 */
const P1_FUNCTIONS = {
  dataInfo: {
    name: 'dataInfo',
    description: 'Get metadata about available data including date ranges, transaction counts, and data coverage. Automatically detects the latest available data.',
    implementation: dataInfo,
    schema: DataInfoInputSchema,
    category: 'metadata',
    priority: 'P1',
    examples: [
      'What data do we have available?',
      'When does our data start and end?',
      'How many products do we track?'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        }
      },
      required: ['storeId']
    }
  },

  productSearch: {
    name: 'productSearch',
    description: 'Search for specific products by name, brand, or category. Shows sales performance, stock levels, pricing, and detailed metrics.',
    implementation: productSearch,
    schema: ProductSearchInputSchema,
    category: 'inventory',
    priority: 'P1',
    examples: [
      'Did we sell Maker\'s Mark?',
      'How is Hennessy performing?',
      'Show me all bourbon products',
      'What wine products do we have?',
      'Search for Johnnie Walker'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        query: {
          type: 'string',
          description: 'Search term for product name, brand, or partial match'
        },
        category: {
          type: 'string',
          description: 'Optional: filter by specific category (e.g., "bourbon", "wine", "vodka")'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
          description: 'Maximum number of products to return'
        },
        includeOutOfStock: {
          type: 'boolean',
          default: true,
          description: 'Whether to include products that are out of stock'
        }
      },
      required: ['storeId', 'query']
    }
  },

  topSellers: {
    name: 'topSellers',
    description: 'Get top selling products ranked by revenue, units sold, profit, or transaction count. Supports different time periods and category filtering.',
    implementation: topSellers,
    schema: TopSellersInputSchema,
    category: 'analytics',
    priority: 'P1',
    examples: [
      'What are our best selling products?',
      'Show me top sellers by revenue this month',
      'Top performers by units sold this quarter',
      'Best selling bourbon products',
      'Most profitable items this week'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        metric: {
          type: 'string',
          enum: ['revenue', 'units', 'profit', 'transactions'],
          default: 'revenue',
          description: 'Metric to rank products by'
        },
        period: {
          type: 'string',
          enum: ['week', 'month', 'quarter', 'year', 'last_30_days', 'last_90_days'],
          default: 'month',
          description: 'Time period for analysis'
        },
        category: {
          type: 'string',
          description: 'Optional: filter by specific category'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
          description: 'Number of top products to return'
        },
        includeOutOfStock: {
          type: 'boolean',
          default: false,
          description: 'Whether to include products that are currently out of stock'
        }
      },
      required: ['storeId']
    }
  },
  
  slowMovers: {
    name: 'slowMovers',
    description: 'Identify products with low sales velocity that may need promotion, clearance, or reorder adjustments. Shows inventory value tied up in slow-moving products.',
    implementation: slowMovers,
    schema: SlowMoversInputSchema,
    category: 'inventory',
    priority: 'P1',
    examples: [
      'What products aren\'t selling well?',
      'Show me slow moving inventory',
      'Products that need promotion',
      'Items for clearance sale',
      'High value slow movers'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        minStock: {
          type: 'integer',
          minimum: 0,
          default: 1,
          description: 'Minimum stock level to consider (products with less stock are ignored)'
        },
        daysToAnalyze: {
          type: 'integer',
          minimum: 7,
          maximum: 365,
          default: 90,
          description: 'Number of days to analyze for sales velocity'
        },
        maxUnitsPerDay: {
          type: 'number',
          minimum: 0,
          default: 0.5,
          description: 'Maximum average units sold per day to be considered slow moving'
        },
        category: {
          type: 'string',
          description: 'Optional: filter by specific category'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 25,
          description: 'Maximum number of products to return'
        },
        sortBy: {
          type: 'string',
          enum: ['stock_value', 'days_since_sale', 'units_velocity'],
          default: 'stock_value',
          description: 'How to sort the results'
        }
      },
      required: ['storeId']
    }
  },

  performanceComparison: {
    name: 'performanceComparison',
    description: 'Compare current performance with previous periods or same period last year. Includes transaction counts, revenue, and trend analysis.',
    implementation: performanceComparison,
    schema: PerformanceComparisonInputSchema,
    category: 'analytics',
    priority: 'P1',
    examples: [
      'How did we do this week vs last week?',
      'Compare this month to last month',
      'Show me today vs yesterday',
      'How are we doing vs same period last year?'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        currentPeriod: {
          type: 'string',
          enum: ['today', 'this_week', 'this_month', 'this_quarter'],
          default: 'this_week',
          description: 'Current period to analyze'
        },
        comparisonPeriod: {
          type: 'string',
          enum: ['previous', 'same_last_year'],
          default: 'previous',
          description: 'What to compare against'
        },
        includeHourlyBreakdown: {
          type: 'boolean',
          default: false,
          description: 'Include hour-by-hour breakdown for daily periods'
        },
        includeCategoryBreakdown: {
          type: 'boolean',
          default: true,
          description: 'Include breakdown by product category'
        }
      },
      required: ['storeId']
    }
  },

  customerIntelligence: {
    name: 'customerIntelligence',
    description: 'Analyze customer behavior, segments, and value. Identifies repeat customers, high-value customers, purchase frequency, and customer lifetime metrics.',
    implementation: customerIntelligence,
    category: 'analytics',
    priority: 'P1',
    examples: [
      'Who are our best customers?',
      'Show me customer segments',
      'Identify high-value customers',
      'Customer purchase frequency analysis'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        analysisType: {
          type: 'string',
          enum: ['segments', 'loyalty', 'value', 'frequency'],
          default: 'segments',
          description: 'Type of customer analysis to perform'
        },
        period: {
          type: 'string',
          enum: ['week', 'month', 'quarter', 'year', 'last_30_days', 'last_90_days'],
          default: 'last_90_days',
          description: 'Time period for analysis'
        },
        minTransactions: {
          type: 'integer',
          minimum: 1,
          default: 2,
          description: 'Minimum number of transactions to be considered for analysis'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
          description: 'Maximum number of customers to return'
        }
      },
      required: ['storeId']
    }
  },

  categoryPerformance: {
    name: 'categoryPerformance',
    description: 'Analyze performance by product category with revenue breakdown and monthly trends. Shows which product categories are driving the most revenue and profit.',
    implementation: categoryPerformance,
    category: 'analytics',
    priority: 'P1',
    examples: [
      'Show me category performance',
      'Which categories are performing best?',
      'Break down revenue by product category',
      'Category trends over time'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        period: {
          type: 'string',
          enum: ['last_30_days', 'last_90_days', 'quarter', 'year', 'all_available'],
          default: 'last_90_days',
          description: 'Time period for analysis'
        },
        sortBy: {
          type: 'string',
          enum: ['revenue', 'units', 'transactions', 'margin'],
          default: 'revenue',
          description: 'Sort categories by metric'
        },
        includeMonthlyTrends: {
          type: 'boolean',
          default: true,
          description: 'Include month-over-month trends for top categories'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          default: 20,
          description: 'Maximum number of categories to return'
        }
      },
      required: ['storeId']
    }
  },

  marginAnalysis: {
    name: 'marginAnalysis',
    description: 'Analyze profit margins across products and categories. Identifies highest and lowest margin products and flags items sold below cost.',
    implementation: marginAnalysis,
    category: 'analytics',
    priority: 'P1',
    examples: [
      'Show me margin analysis',
      'Which products have the highest margins?',
      'Are we selling anything below cost?',
      'Product profitability analysis'
    ],
    parameters: {
      type: 'object',
      properties: {
        storeId: {
          type: 'string',
          description: 'Store identifier (automatically filled from user context)'
        },
        period: {
          type: 'string',
          enum: ['last_30_days', 'last_90_days', 'quarter', 'year', 'all_available'],
          default: 'last_90_days',
          description: 'Time period for analysis'
        },
        analysisType: {
          type: 'string',
          enum: ['products', 'categories', 'both'],
          default: 'products',
          description: 'Type of margin analysis to perform'
        },
        sortBy: {
          type: 'string',
          enum: ['margin_percent', 'margin_dollars', 'revenue', 'units_sold'],
          default: 'margin_percent',
          description: 'Sort results by metric'
        },
        includeNegativeMargins: {
          type: 'boolean',
          default: true,
          description: 'Include products with negative margins'
        },
        minRevenue: {
          type: 'number',
          minimum: 0,
          default: 0,
          description: 'Minimum revenue threshold for inclusion'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
          description: 'Maximum number of items to return'
        }
      },
      required: ['storeId']
    }
  }
};

/**
 * Get function definition for the LLM
 * @param {string} functionName - Name of the function
 * @returns {Object} OpenAI function calling schema
 */
function getFunctionSchema(functionName) {
  const func = P0_FUNCTIONS[functionName] || P1_FUNCTIONS[functionName];
  if (!func) {
    throw new Error(`Unknown function: ${functionName}`);
  }
  
  return {
    name: func.name,
    description: func.description,
    input_schema: func.parameters
  };
}

/**
 * Get all available functions for the LLM
 * @param {string} priority - Filter by priority (P0, P1, or 'all')
 * @returns {Array} Array of function schemas
 */
function getAllFunctionSchemas(priority = 'P0') {
  let functions = {};
  
  if (priority === 'P0' || priority === 'all') {
    functions = { ...functions, ...P0_FUNCTIONS };
  }
  
  if (priority === 'P1' || priority === 'all') {
    // Only include P1 functions that are implemented
    const implementedP1 = Object.entries(P1_FUNCTIONS)
      .filter(([_, func]) => func.implementation)
      .reduce((acc, [key, func]) => ({ ...acc, [key]: func }), {});
    
    functions = { ...functions, ...implementedP1 };
  }
  
  return Object.keys(functions).map(getFunctionSchema);
}

/**
 * Execute a function by name
 * @param {string} functionName - Name of the function
 * @param {Object} db - Database connection
 * @param {Object} params - Function parameters
 * @param {Object} context - Request context
 * @returns {Promise<Object>} Function result
 */
async function executeFunction(functionName, db, params, context) {
  const func = P0_FUNCTIONS[functionName] || P1_FUNCTIONS[functionName];
  
  if (!func) {
    throw new Error(`Unknown function: ${functionName}`);
  }
  
  if (!func.implementation) {
    throw new Error(`Function ${functionName} not yet implemented (status: ${func.status || 'planned'})`);
  }
  
  // Add storeId from context if not provided
  if (!params.storeId && context.user?.storeId) {
    params.storeId = context.user.storeId;
  }
  
  // Validate parameters against schema
  if (func.schema) {
    try {
      func.schema.parse(params);
    } catch (error) {
      throw new Error(`Invalid parameters for ${functionName}: ${error.message}`);
    }
  }
  
  // Execute the function
  return await func.implementation(db, params, context);
}

/**
 * Get function metadata for debugging and monitoring
 * @param {string} functionName - Name of the function
 * @returns {Object} Function metadata
 */
function getFunctionMetadata(functionName) {
  const func = P0_FUNCTIONS[functionName] || P1_FUNCTIONS[functionName];
  if (!func) {
    return null;
  }
  
  return {
    name: func.name,
    category: func.category,
    priority: func.priority,
    status: func.implementation ? 'implemented' : 'planned',
    testCoverage: func.testCoverage,
    examples: func.examples || []
  };
}

/**
 * Validate that all P0 functions have required test coverage
 * Used in CI/CD to ensure business logic is properly tested
 */
function validateTestCoverage() {
  const errors = [];
  
  for (const [name, func] of Object.entries(P0_FUNCTIONS)) {
    if (!func.implementation) {
      errors.push(`P0 function ${name} is not implemented`);
    }
    
    if (!func.testCoverage?.testFile) {
      errors.push(`P0 function ${name} lacks test coverage specification`);
    }
    
    if (func.testCoverage?.minCases && func.testCoverage.minCases < 10) {
      errors.push(`P0 function ${name} needs at least 10 test cases (has ${func.testCoverage.minCases})`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

module.exports = {
  P0_FUNCTIONS,
  P1_FUNCTIONS,
  getFunctionSchema,
  getAllFunctionSchemas,
  executeFunction,
  getFunctionMetadata,
  validateTestCoverage
};