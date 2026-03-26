/**
 * P1 FUNCTION: Top Sellers
 * 
 * Get top selling products by revenue, units, or profit.
 * Supports different time periods and category filtering.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');
const { generateAnalyticsDateFilter } = require('../utils/smart-dates');

// Input validation schema
const TopSellersInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  metric: z.enum(['revenue', 'units', 'profit', 'transactions']).default('revenue'),
  period: z.enum(['week', 'month', 'quarter', 'year', 'last_30_days', 'last_90_days']).default('month'),
  category: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  includeOutOfStock: z.boolean().default(false)
});

/**
 * Get top selling products with detailed metrics
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Top sellers data
 */
async function topSellers(db, params, context) {
  try {
    // Validate and set defaults for params
    const validated = TopSellersInputSchema.parse(params);
    
    // Validate store access
    await validateStoreAccess(context.user, validated.storeId);

    // Build smart date filter that works with our data
    const dateResult = await generateAnalyticsDateFilter(validated.period, db, validated.storeId, 'jnl');
    const dateFilter = dateResult.filter;
    
    const periodLabels = {
      'week': 'Latest Week',
      'month': 'Latest Month', 
      'quarter': 'Latest Quarter',
      'year': 'Latest Year',
      'last_30_days': 'Last 30 Days',
      'last_90_days': 'Last 90 Days'
    };
    
    const periodLabel = periodLabels[validated.period] || 'Selected Period';

    // Build order by clause based on metric
    let orderBy = 'total_revenue DESC'; // Default to revenue
    let metricLabel = '';
    
    switch (validated.metric) {
      case 'revenue':
        orderBy = 'total_revenue DESC';
        metricLabel = 'Revenue';
        break;
      case 'units':
        orderBy = 'total_units DESC';
        metricLabel = 'Units Sold';
        break;
      case 'profit':
        orderBy = 'total_profit DESC';
        metricLabel = 'Profit';
        break;
      case 'transactions':
        orderBy = 'transaction_count DESC';
        metricLabel = 'Transactions';
        break;
      default:
        orderBy = 'total_revenue DESC';
        metricLabel = 'Revenue';
    }

    const topSellersQuery = `
      WITH sales_data AS (
        SELECT 
          jnl.sku,
          COUNT(*) as transaction_count,
          SUM(jnl.qty) as total_units,
          SUM(jnl.price::numeric * jnl.qty) as total_revenue,
          AVG(jnl.price::numeric) as avg_price,
          MAX(jnl.date) as last_sale_date,
          MIN(jnl.date) as first_sale_date
        FROM jnl 
        WHERE jnl.store = $1 
          AND ${dateFilter.replace('hst.date', 'jnl.date')}
        GROUP BY jnl.sku
        HAVING SUM(jnl.qty) > 0
      )
      SELECT 
        sd.sku,
        inv.name as product_name,
        inv.cat as category,
        sd.transaction_count,
        sd.total_units,
        sd.total_revenue,
        sd.avg_price,
        sd.last_sale_date,
        sd.first_sale_date,
        stk.floor + stk.back as current_stock,
        inv.acost as cost,
        inv.invprice as current_price,
        COALESCE(sd.total_revenue - (sd.total_units * COALESCE(inv.acost::numeric, 0)), 0) as total_profit,
        CASE 
          WHEN inv.acost::numeric > 0 AND sd.avg_price > 0 
          THEN ROUND(((sd.avg_price - inv.acost::numeric) / sd.avg_price) * 100, 2)
          ELSE 0 
        END as margin_percent,
        CASE 
          WHEN sd.last_sale_date = sd.first_sale_date THEN sd.total_units::decimal
          ELSE ROUND(sd.total_units::decimal / (sd.last_sale_date::date - sd.first_sale_date::date + 1), 2)
        END as avg_units_per_day
      FROM sales_data sd
      LEFT JOIN inv ON sd.sku = inv.sku
      LEFT JOIN stk ON sd.sku = stk.sku AND stk.store = $1
      WHERE 1=1
        ${validated.category ? 'AND LOWER(inv.cat) = LOWER($3)' : ''}
        ${!validated.includeOutOfStock ? 'AND COALESCE(stk.floor + stk.back, 0) > 0' : ''}
      ORDER BY ${orderBy}
      LIMIT $2
    `;

    const queryParams = [validated.storeId, validated.limit];

    // Debug logging removed
    const result = await db.query(topSellersQuery, queryParams);
    const products = result.rows;

    // Format results for better presentation
    const formattedProducts = products.map((product, index) => ({
      rank: index + 1,
      sku: product.sku,
      name: product.product_name,
      category: product.category,
      metrics: {
        revenue: roundMoney(product.total_revenue),
        units: parseInt(product.total_units),
        profit: roundMoney(product.total_profit),
        transactions: parseInt(product.transaction_count),
        avgUnitsPerDay: parseFloat(product.avg_units_per_day) || 0
      },
      pricing: {
        current: roundMoney(product.current_price),
        average: roundMoney(product.avg_price),
        cost: roundMoney(product.cost),
        marginPercent: parseFloat(product.margin_percent)
      },
      stock: {
        current: parseInt(product.current_stock) || 0,
        status: (parseInt(product.current_stock) || 0) === 0 ? 'OUT_OF_STOCK' : 
               (parseInt(product.current_stock) || 0) < 5 ? 'LOW_STOCK' : 'IN_STOCK'
      },
      dates: {
        firstSale: product.first_sale_date,
        lastSale: product.last_sale_date
      }
    }));

    // Calculate summary statistics
    const totalRevenue = products.reduce((sum, p) => sum + (parseFloat(p.total_revenue) || 0), 0);
    const totalUnits = products.reduce((sum, p) => sum + (parseInt(p.total_units) || 0), 0);
    const totalProfit = products.reduce((sum, p) => sum + (parseFloat(p.total_profit) || 0), 0);
    const totalTransactions = products.reduce((sum, p) => sum + (parseInt(p.transaction_count) || 0), 0);

    return {
      success: true,
      period: periodLabel,
      metric: metricLabel,
      category: params.category || 'all categories',
      summary: {
        totalProducts: products.length,
        totalRevenue: roundMoney(totalRevenue),
        totalUnits,
        totalProfit: roundMoney(totalProfit),
        totalTransactions,
        avgRevenuePerProduct: products.length > 0 ? roundMoney(totalRevenue / products.length) : 0,
        avgUnitsPerProduct: products.length > 0 ? Math.round(totalUnits / products.length) : 0
      },
      products: formattedProducts
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Top sellers analysis failed',
      'TOP_SELLERS_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  topSellers,
  TopSellersInputSchema
};