/**
 * P1 FUNCTION: Performance Comparison
 * 
 * Compare performance across different time periods with detailed metrics.
 * Handles weekly, monthly, quarterly comparisons with trend analysis.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');
const { generateSmartDateFilters } = require('../utils/smart-dates');

// Input validation schema  
const PerformanceComparisonInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  currentPeriod: z.enum(['today', 'this_week', 'this_month', 'this_quarter']).default('this_week'),
  comparisonPeriod: z.enum(['previous', 'same_last_year']).default('previous'),
  includeHourlyBreakdown: z.boolean().default(false),
  includeCategoryBreakdown: z.boolean().default(true)
});

/**
 * Compare performance metrics between time periods
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Performance comparison data
 */
async function performanceComparison(db, params, context) {
  try {
    // Validate store access
    await validateStoreAccess(context.user, params.storeId);

    // Get smart date ranges for comparison
    const currentFilters = await generateSmartDateFilters(params.currentPeriod, db, params.storeId);
    const comparisonFilters = await generateSmartDateFilters(params.comparisonPeriod === 'previous' ? 'last_month' : params.comparisonPeriod, db, params.storeId);
    
    // Convert jnh.date to jnl.date in the filters
    currentFilters.main = currentFilters.main.replace(/jnh\.date/g, 'jnl.date');
    comparisonFilters.main = comparisonFilters.main.replace(/jnh\.date/g, 'jnl.date');

    // Main performance query
    const performanceQuery = `
      WITH current_period AS (
        SELECT 
          COUNT(*) as transaction_count,
          SUM(jnl.qty) as total_units,
          SUM(jnl.price::numeric * jnl.qty) as total_revenue,
          AVG(jnl.price::numeric) as avg_price,
          COUNT(DISTINCT jnl.sku) as unique_products,
          COUNT(DISTINCT jnl.date) as active_days
        FROM jnl 
        WHERE jnl.store = $1 
          AND ${currentFilters.main}
      ),
      comparison_period AS (
        SELECT 
          COUNT(*) as transaction_count,
          SUM(jnl.qty) as total_units,
          SUM(jnl.price::numeric * jnl.qty) as total_revenue,
          AVG(jnl.price::numeric) as avg_price,
          COUNT(DISTINCT jnl.sku) as unique_products,
          COUNT(DISTINCT jnl.date) as active_days
        FROM jnl 
        WHERE jnl.store = $1 
          AND ${comparisonFilters.main}
      )
      SELECT 
        'current' as period_type,
        cp.transaction_count,
        cp.total_units,
        cp.total_revenue,
        cp.avg_price,
        cp.unique_products,
        cp.active_days
      FROM current_period cp
      UNION ALL
      SELECT 
        'comparison' as period_type,
        comp.transaction_count,
        comp.total_units,
        comp.total_revenue,
        comp.avg_price,
        comp.unique_products,
        comp.active_days
      FROM comparison_period comp
    `;

    const result = await db.query(performanceQuery, [params.storeId]);
    
    const currentData = result.rows.find(r => r.period_type === 'current') || {};
    const comparisonData = result.rows.find(r => r.period_type === 'comparison') || {};

    // Calculate percentage changes
    const calculateChange = (current, previous) => {
      if (!previous || previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    const metrics = {
      current: {
        transactionCount: parseInt(currentData.transaction_count) || 0,
        totalUnits: parseInt(currentData.total_units) || 0,
        totalRevenue: roundMoney(currentData.total_revenue) || 0,
        avgPrice: roundMoney(currentData.avg_price) || 0,
        uniqueProducts: parseInt(currentData.unique_products) || 0,
        activeDays: parseInt(currentData.active_days) || 0
      },
      comparison: {
        transactionCount: parseInt(comparisonData.transaction_count) || 0,
        totalUnits: parseInt(comparisonData.total_units) || 0,
        totalRevenue: roundMoney(comparisonData.total_revenue) || 0,
        avgPrice: roundMoney(comparisonData.avg_price) || 0,
        uniqueProducts: parseInt(comparisonData.unique_products) || 0,
        activeDays: parseInt(comparisonData.active_days) || 0
      }
    };

    const changes = {
      transactionCount: calculateChange(metrics.current.transactionCount, metrics.comparison.transactionCount),
      totalUnits: calculateChange(metrics.current.totalUnits, metrics.comparison.totalUnits),
      totalRevenue: calculateChange(parseFloat(metrics.current.totalRevenue), parseFloat(metrics.comparison.totalRevenue)),
      avgPrice: calculateChange(parseFloat(metrics.current.avgPrice), parseFloat(metrics.comparison.avgPrice)),
      uniqueProducts: calculateChange(metrics.current.uniqueProducts, metrics.comparison.uniqueProducts)
    };

    // Category breakdown - disabled for now
    let categoryBreakdown = [];

    // Hourly breakdown - disabled for now
    let hourlyBreakdown = [];

    return {
      success: true,
      periods: {
        current: currentFilters.mainLabel || params.currentPeriod,
        comparison: comparisonFilters.mainLabel || 'Previous Period'
      },
      metrics,
      changes,
      insights: {
        trending: changes.totalRevenue > 10 ? 'up' : changes.totalRevenue < -10 ? 'down' : 'stable',
        strongestMetric: Object.keys(changes).reduce((a, b) => changes[a] > changes[b] ? a : b),
        weakestMetric: Object.keys(changes).reduce((a, b) => changes[a] < changes[b] ? a : b),
        revenuePerTransaction: metrics.current.transactionCount > 0 ? 
          roundMoney(parseFloat(metrics.current.totalRevenue) / metrics.current.transactionCount) : 0,
        unitsPerTransaction: metrics.current.transactionCount > 0 ? 
          Math.round(metrics.current.totalUnits / metrics.current.transactionCount) : 0
      },
      categoryBreakdown,
      hourlyBreakdown
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    


    throw new BusinessError(
      'Performance comparison failed',
      'PERFORMANCE_COMPARISON_ERROR',
      { originalError: error.message }
    );
  }
}

/**
 * Generate SQL date ranges for comparison
 */
function generateDateRanges(currentPeriod, comparisonPeriod) {
  let currentRange = '';
  let comparisonRange = '';
  let labels = { current: '', comparison: '' };

  switch (currentPeriod) {
    case 'today':
      currentRange = 'hst.date = CURRENT_DATE';
      labels.current = 'Today';
      
      if (comparisonPeriod === 'previous') {
        comparisonRange = 'hst.date = CURRENT_DATE - INTERVAL \'1 day\'';
        labels.comparison = 'Yesterday';
      } else {
        comparisonRange = 'hst.date = CURRENT_DATE - INTERVAL \'1 year\'';
        labels.comparison = 'Same day last year';
      }
      break;

    case 'this_week':
      currentRange = 'hst.date >= DATE_TRUNC(\'week\', CURRENT_DATE) AND hst.date < DATE_TRUNC(\'week\', CURRENT_DATE) + INTERVAL \'1 week\'';
      labels.current = 'This Week';
      
      if (comparisonPeriod === 'previous') {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'week\', CURRENT_DATE) - INTERVAL \'1 week\' AND hst.date < DATE_TRUNC(\'week\', CURRENT_DATE)';
        labels.comparison = 'Last Week';
      } else {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'week\', CURRENT_DATE) - INTERVAL \'1 year\' AND hst.date < DATE_TRUNC(\'week\', CURRENT_DATE) - INTERVAL \'1 year\' + INTERVAL \'1 week\'';
        labels.comparison = 'Same week last year';
      }
      break;

    case 'this_month':
      currentRange = 'hst.date >= DATE_TRUNC(\'month\', CURRENT_DATE) AND hst.date < DATE_TRUNC(\'month\', CURRENT_DATE) + INTERVAL \'1 month\'';
      labels.current = 'This Month';
      
      if (comparisonPeriod === 'previous') {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'month\', CURRENT_DATE) - INTERVAL \'1 month\' AND hst.date < DATE_TRUNC(\'month\', CURRENT_DATE)';
        labels.comparison = 'Last Month';
      } else {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'month\', CURRENT_DATE) - INTERVAL \'1 year\' AND hst.date < DATE_TRUNC(\'month\', CURRENT_DATE) - INTERVAL \'1 year\' + INTERVAL \'1 month\'';
        labels.comparison = 'Same month last year';
      }
      break;

    case 'this_quarter':
      currentRange = 'hst.date >= DATE_TRUNC(\'quarter\', CURRENT_DATE) AND hst.date < DATE_TRUNC(\'quarter\', CURRENT_DATE) + INTERVAL \'3 months\'';
      labels.current = 'This Quarter';
      
      if (comparisonPeriod === 'previous') {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'quarter\', CURRENT_DATE) - INTERVAL \'3 months\' AND hst.date < DATE_TRUNC(\'quarter\', CURRENT_DATE)';
        labels.comparison = 'Last Quarter';
      } else {
        comparisonRange = 'hst.date >= DATE_TRUNC(\'quarter\', CURRENT_DATE) - INTERVAL \'1 year\' AND hst.date < DATE_TRUNC(\'quarter\', CURRENT_DATE) - INTERVAL \'1 year\' + INTERVAL \'3 months\'';
        labels.comparison = 'Same quarter last year';
      }
      break;
  }

  return { currentRange, comparisonRange, labels };
}

module.exports = {
  performanceComparison,
  PerformanceComparisonInputSchema
};