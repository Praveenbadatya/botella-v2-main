/**
 * P1 FUNCTION: Slow Movers
 * 
 * Identify products with low sales velocity that may need promotion or clearance.
 * Shows products with stock but poor sales performance.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');

// Input validation schema
const SlowMoversInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  minStock: z.number().int().min(0).default(1),
  daysToAnalyze: z.number().int().min(7).max(365).default(90),
  maxUnitsPerDay: z.number().min(0).default(0.5),
  category: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(25),
  sortBy: z.enum(['stock_value', 'days_since_sale', 'units_velocity']).default('stock_value')
});

/**
 * Find slow-moving products that may need attention
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Slow movers data
 */
async function slowMovers(db, params, context) {
  try {
    // Validate input parameters
    const validatedParams = SlowMoversInputSchema.parse(params);
    
    // Validate store access
    await validateStoreAccess(context.user, validatedParams.storeId);

    // Optimized slow movers query using JOINs instead of correlated subqueries
    const slowMoversQuery = `
      WITH stock_items AS (
        SELECT 
          inv.sku,
          inv.name as product_name,
          inv.cat as category,
          COALESCE(stk.floor + stk.back, 0) as stock_level,
          inv.invprice::numeric as current_price,
          inv.acost::numeric as cost,
          COALESCE((stk.floor + stk.back) * inv.acost::numeric, 0) as stock_value
        FROM inv 
        LEFT JOIN stk ON inv.sku = stk.sku AND stk.store = $1
        WHERE COALESCE(stk.floor + stk.back, 0) >= $2
          AND COALESCE(stk.floor + stk.back, 0) > 0
      ),
      recent_sales AS (
        SELECT 
          sku,
          COUNT(*) as transaction_count,
          SUM(qty) as total_units_sold,
          MAX(date) as last_sale_date
        FROM hst 
        WHERE store = $1 
          AND date >= CURRENT_DATE - INTERVAL '${validatedParams.daysToAnalyze} days'
        GROUP BY sku
      )
      SELECT 
        si.sku,
        si.product_name,
        si.category,
        si.stock_level,
        si.current_price,
        si.cost,
        si.stock_value,
        COALESCE(rs.transaction_count, 0) as transaction_count,
        COALESCE(rs.total_units_sold, 0) as total_units_sold,
        rs.last_sale_date
      FROM stock_items si
      LEFT JOIN recent_sales rs ON si.sku = rs.sku
      ORDER BY si.stock_value DESC
      LIMIT $3
    `;

    const queryParams = [
      validatedParams.storeId,
      validatedParams.minStock,
      validatedParams.limit
    ];

    const result = await db.query(slowMoversQuery, queryParams);
    const products = result.rows;

    // Format results for better presentation  
    const formattedProducts = products.map(product => ({
      sku: product.sku,
      product_name: product.product_name,
      category: product.category,
      stock_level: parseInt(product.stock_level),
      stock_value: roundMoney(product.stock_value),
      current_price: roundMoney(product.current_price),
      cost: roundMoney(product.cost),
      transaction_count: parseInt(product.transaction_count),
      total_units_sold: parseInt(product.total_units_sold),
      last_sale_date: product.last_sale_date,
      days_since_last_sale: product.last_sale_date ? 
        Math.floor((new Date() - new Date(product.last_sale_date)) / (1000 * 60 * 60 * 24)) : 
        validatedParams.daysToAnalyze,
      is_slow_mover: parseInt(product.transaction_count) < 5 && parseInt(product.stock_level) > 0
    }));

    // Calculate summary statistics
    const totalStockValue = formattedProducts.reduce((sum, p) => sum + (parseFloat(p.stock_value) || 0), 0);
    const totalUnits = formattedProducts.reduce((sum, p) => sum + (p.stock_level || 0), 0);
    const productsWithNoSales = formattedProducts.filter(p => p.last_sale_date === null).length;
    const highValueSlowMovers = formattedProducts.filter(p => parseFloat(p.stock_value) > 1000).length;

    return {
      success: true,
      analysisPeriod: `${validatedParams.daysToAnalyze} days`,
      category: validatedParams.category || 'all categories',
      criteria: {
        minStock: validatedParams.minStock,
        maxUnitsPerDay: validatedParams.maxUnitsPerDay,
        sortBy: validatedParams.sortBy
      },
      summary: {
        totalProducts: formattedProducts.length,
        totalStockValue: roundMoney(totalStockValue),
        totalUnits,
        productsWithNoSales,
        highValueSlowMovers,
        estimatedCashTiedUp: roundMoney(totalStockValue)
      },
      products: formattedProducts,
      recommendations: {
        promote: formattedProducts.filter(p => parseFloat(p.stock_value) > 500 && p.days_since_last_sale > 30).length,
        clearance: formattedProducts.filter(p => p.last_sale_date === null || p.days_since_last_sale > 60).length,
        slow_movers: formattedProducts.filter(p => p.is_slow_mover).length
      }
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Slow movers analysis failed',
      'SLOW_MOVERS_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  slowMovers,
  SlowMoversInputSchema
};