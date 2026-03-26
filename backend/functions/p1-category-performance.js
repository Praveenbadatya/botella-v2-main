/**
 * P1 FUNCTION: Category Performance Analysis
 * 
 * Break down revenue by product category with month-over-month trends.
 * Uses real transaction data from jnl table to calculate category metrics.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');
const { generateAnalyticsDateFilter } = require('../utils/smart-dates');

// Input validation schema
const CategoryPerformanceInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  period: z.enum(['last_30_days', 'last_90_days', 'quarter', 'year', 'all_available']).default('last_90_days'),
  includeMonthlyTrends: z.boolean().default(true),
  sortBy: z.enum(['revenue', 'units', 'transactions', 'margin']).default('revenue'),
  limit: z.number().int().min(1).max(50).default(20)
});

/**
 * Analyze performance by product category
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Category performance data
 */
async function categoryPerformance(db, params, context) {
  try {
    // Validate and set defaults
    const validated = CategoryPerformanceInputSchema.parse(params);
    
    // Security: verify store access
    await validateStoreAccess(context.user, validated.storeId);

    // Build smart date filter
    const dateResult = await generateAnalyticsDateFilter(validated.period, db, validated.storeId, 'jnl');
    const dateFilter = dateResult.filter;

    // Main category performance query
    const categoryQuery = `
      WITH category_sales AS (
        SELECT 
          COALESCE(cat.name, 'Uncategorized') as category_name,
          COALESCE(inv.cat, 'UNKNOWN') as category_code,
          COUNT(*) as transaction_count,
          SUM(jnl.qty) as total_units,
          SUM(jnl.price::numeric * jnl.qty) as total_revenue,
          AVG(jnl.price::numeric) as avg_price,
          COUNT(DISTINCT jnl.sku) as unique_products,
          COUNT(DISTINCT jnl.date) as active_days,
          SUM(COALESCE(stk.lcost::numeric, 0) * jnl.qty) as total_cost,
          MAX(jnl.date) as latest_sale,
          MIN(jnl.date) as earliest_sale
        FROM jnl 
        LEFT JOIN inv ON jnl.sku = inv.sku
        LEFT JOIN cat ON inv.cat = cat.cat
        LEFT JOIN stk ON jnl.sku = stk.sku AND stk.store = jnl.store
        WHERE jnl.store = $1 
          AND ${dateFilter}
          AND jnl.qty > 0
        GROUP BY COALESCE(cat.name, 'Uncategorized'), COALESCE(inv.cat, 'UNKNOWN')
      )
      SELECT 
        category_name,
        category_code,
        transaction_count,
        total_units,
        total_revenue,
        avg_price,
        unique_products,
        active_days,
        total_cost,
        latest_sale,
        earliest_sale,
        CASE 
          WHEN total_cost > 0 THEN total_revenue - total_cost
          ELSE 0
        END as gross_profit,
        CASE 
          WHEN total_cost > 0 AND total_revenue > 0 
          THEN ROUND(((total_revenue - total_cost) / total_revenue) * 100, 2)
          ELSE 0 
        END as margin_percent,
        ROUND(total_revenue / NULLIF(transaction_count, 0), 2) as avg_transaction_value,
        ROUND(total_units::decimal / NULLIF(active_days, 0), 2) as avg_units_per_day
      FROM category_sales
      ORDER BY 
        CASE 
          WHEN $2 = 'revenue' THEN total_revenue
          WHEN $2 = 'units' THEN total_units
          WHEN $2 = 'transactions' THEN transaction_count
          WHEN $2 = 'margin' THEN (total_revenue - total_cost)
          ELSE total_revenue
        END DESC
      LIMIT $3
    `;

    const result = await db.query(categoryQuery, [validated.storeId, validated.sortBy, validated.limit]);
    const categories = result.rows;

    // Calculate monthly trends if requested
    let monthlyTrends = [];
    if (validated.includeMonthlyTrends && categories.length > 0) {
      const trendsQuery = `
        SELECT 
          COALESCE(cat.name, 'Uncategorized') as category_name,
          EXTRACT(YEAR FROM jnl.date) as year,
          EXTRACT(MONTH FROM jnl.date) as month,
          SUM(jnl.price::numeric * jnl.qty) as monthly_revenue,
          SUM(jnl.qty) as monthly_units,
          COUNT(*) as monthly_transactions
        FROM jnl 
        LEFT JOIN inv ON jnl.sku = inv.sku
        LEFT JOIN cat ON inv.cat = cat.cat
        WHERE jnl.store = $1 
          AND ${dateFilter}
          AND jnl.qty > 0
          AND COALESCE(cat.name, 'Uncategorized') IN (${categories.slice(0, 5).map((_, i) => `$${i + 2}`).join(',')})
        GROUP BY COALESCE(cat.name, 'Uncategorized'), EXTRACT(YEAR FROM jnl.date), EXTRACT(MONTH FROM jnl.date)
        ORDER BY category_name, year, month
      `;

      const trendParams = [validated.storeId, ...categories.slice(0, 5).map(c => c.category_name)];
      const trendsResult = await db.query(trendsQuery, trendParams);
      
      // Group by category
      const trendsByCategory = {};
      trendsResult.rows.forEach(row => {
        if (!trendsByCategory[row.category_name]) {
          trendsByCategory[row.category_name] = [];
        }
        trendsByCategory[row.category_name].push({
          year: parseInt(row.year),
          month: parseInt(row.month),
          revenue: roundMoney(row.monthly_revenue),
          units: parseInt(row.monthly_units),
          transactions: parseInt(row.monthly_transactions)
        });
      });

      monthlyTrends = Object.entries(trendsByCategory).map(([category, trends]) => ({
        category,
        trends
      }));
    }

    // Format results
    const formattedCategories = categories.map((cat, index) => ({
      rank: index + 1,
      name: cat.category_name,
      code: cat.category_code,
      metrics: {
        revenue: roundMoney(cat.total_revenue),
        units: parseInt(cat.total_units),
        transactions: parseInt(cat.transaction_count),
        grossProfit: roundMoney(cat.gross_profit),
        marginPercent: parseFloat(cat.margin_percent)
      },
      averages: {
        price: roundMoney(cat.avg_price),
        transactionValue: roundMoney(cat.avg_transaction_value),
        unitsPerDay: parseFloat(cat.avg_units_per_day)
      },
      coverage: {
        uniqueProducts: parseInt(cat.unique_products),
        activeDays: parseInt(cat.active_days),
        dateRange: {
          earliest: cat.earliest_sale,
          latest: cat.latest_sale
        }
      }
    }));

    // Calculate summary statistics
    const totalRevenue = categories.reduce((sum, c) => sum + parseFloat(c.total_revenue || 0), 0);
    const totalUnits = categories.reduce((sum, c) => sum + parseInt(c.total_units || 0), 0);
    const totalTransactions = categories.reduce((sum, c) => sum + parseInt(c.transaction_count || 0), 0);
    const totalProfit = categories.reduce((sum, c) => sum + parseFloat(c.gross_profit || 0), 0);

    return {
      success: true,
      period: validated.period,
      sortedBy: validated.sortBy,
      message: dateResult.message,
      summary: {
        totalCategories: categories.length,
        totalRevenue: roundMoney(totalRevenue),
        totalUnits,
        totalTransactions,
        totalGrossProfit: roundMoney(totalProfit),
        overallMargin: totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 10000) / 100 : 0
      },
      categories: formattedCategories,
      monthlyTrends
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Category performance analysis failed',
      'CATEGORY_PERFORMANCE_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  categoryPerformance,
  schema: CategoryPerformanceInputSchema
};