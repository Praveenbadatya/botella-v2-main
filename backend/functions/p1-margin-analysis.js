/**
 * P1 FUNCTION: Margin Analysis
 * 
 * Per-product and per-category margin analysis. Identifies highest and lowest 
 * margin products and flags products being sold below cost.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');
const { generateAnalyticsDateFilter } = require('../utils/smart-dates');

// Input validation schema
const MarginAnalysisInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  period: z.enum(['last_30_days', 'last_90_days', 'quarter', 'year', 'all_available']).default('last_90_days'),
  analysisType: z.enum(['products', 'categories', 'both']).default('products'),
  sortBy: z.enum(['margin_percent', 'margin_dollars', 'revenue', 'units_sold']).default('margin_percent'),
  includeNegativeMargins: z.boolean().default(true),
  minRevenue: z.number().min(0).default(0),
  limit: z.number().int().min(1).max(100).default(20)
});

/**
 * Analyze profit margins across products and categories
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Margin analysis data
 */
async function marginAnalysis(db, params, context) {
  try {
    // Validate and set defaults
    const validated = MarginAnalysisInputSchema.parse(params);
    
    // Security: verify store access
    await validateStoreAccess(context.user, validated.storeId);

    // Build smart date filter
    const dateResult = await generateAnalyticsDateFilter(validated.period, db, validated.storeId, 'jnl');
    const dateFilter = dateResult.filter;

    let productAnalysis = null;
    let categoryAnalysis = null;

    // Product-level margin analysis
    if (validated.analysisType === 'products' || validated.analysisType === 'both') {
      const productQuery = `
        WITH product_margins AS (
          SELECT 
            jnl.sku,
            inv.name as product_name,
            COALESCE(cat.name, 'Uncategorized') as category_name,
            SUM(jnl.qty) as total_units,
            SUM(jnl.price::numeric * jnl.qty) as total_revenue,
            AVG(jnl.price::numeric) as avg_selling_price,
            COALESCE(AVG(stk.lcost::numeric), 0) as avg_cost,
            COUNT(*) as transaction_count,
            MAX(jnl.date) as latest_sale,
            MIN(jnl.date) as earliest_sale
          FROM jnl 
          LEFT JOIN inv ON jnl.sku = inv.sku
          LEFT JOIN cat ON inv.cat = cat.cat
          LEFT JOIN stk ON jnl.sku = stk.sku AND stk.store = jnl.store
          WHERE jnl.store = $1 
            AND ${dateFilter}
            AND jnl.qty > 0
          GROUP BY jnl.sku, inv.name, COALESCE(cat.name, 'Uncategorized')
          HAVING SUM(jnl.price::numeric * jnl.qty) >= $2
        )
        SELECT 
          sku,
          product_name,
          category_name,
          total_units,
          total_revenue,
          avg_selling_price,
          avg_cost,
          transaction_count,
          latest_sale,
          earliest_sale,
          CASE 
            WHEN avg_cost > 0 THEN (avg_selling_price - avg_cost)
            ELSE avg_selling_price
          END as margin_per_unit,
          CASE 
            WHEN avg_cost > 0 THEN total_revenue - (avg_cost * total_units)
            ELSE total_revenue
          END as total_margin_dollars,
          CASE 
            WHEN avg_cost > 0 AND avg_selling_price > 0 
            THEN ROUND(((avg_selling_price - avg_cost) / avg_selling_price) * 100, 2)
            ELSE 0 
          END as margin_percent,
          CASE 
            WHEN avg_cost > avg_selling_price THEN true
            ELSE false
          END as sold_below_cost
        FROM product_margins
        ORDER BY 
          CASE 
            WHEN $3 = 'margin_percent' THEN 
              CASE 
                WHEN avg_cost > 0 AND avg_selling_price > 0 
                THEN ((avg_selling_price - avg_cost) / avg_selling_price) * 100
                ELSE 0 
              END
            WHEN $3 = 'margin_dollars' THEN 
              CASE 
                WHEN avg_cost > 0 THEN total_revenue - (avg_cost * total_units)
                ELSE total_revenue
              END
            WHEN $3 = 'revenue' THEN total_revenue
            WHEN $3 = 'units_sold' THEN total_units
            ELSE 
              CASE 
                WHEN avg_cost > 0 AND avg_selling_price > 0 
                THEN ((avg_selling_price - avg_cost) / avg_selling_price) * 100
                ELSE 0 
              END
          END DESC
        LIMIT $4
      `;

      const productResult = await db.query(productQuery, [
        validated.storeId, 
        validated.minRevenue, 
        validated.sortBy, 
        validated.limit
      ]);

      productAnalysis = {
        products: productResult.rows.map((product, index) => ({
          rank: index + 1,
          sku: product.sku,
          name: product.product_name,
          category: product.category_name,
          metrics: {
            revenue: roundMoney(product.total_revenue),
            units: parseInt(product.total_units),
            transactions: parseInt(product.transaction_count),
            marginDollars: roundMoney(product.total_margin_dollars),
            marginPercent: parseFloat(product.margin_percent),
            marginPerUnit: roundMoney(product.margin_per_unit)
          },
          pricing: {
            avgSellingPrice: roundMoney(product.avg_selling_price),
            avgCost: roundMoney(product.avg_cost)
          },
          flags: {
            soldBelowCost: product.sold_below_cost,
            negativeMargin: parseFloat(product.margin_percent) < 0
          },
          dates: {
            earliest: product.earliest_sale,
            latest: product.latest_sale
          }
        }))
      };
    }

    // Category-level margin analysis
    if (validated.analysisType === 'categories' || validated.analysisType === 'both') {
      const categoryQuery = `
        WITH category_margins AS (
          SELECT 
            COALESCE(cat.name, 'Uncategorized') as category_name,
            COALESCE(inv.cat, 'UNKNOWN') as category_code,
            SUM(jnl.qty) as total_units,
            SUM(jnl.price::numeric * jnl.qty) as total_revenue,
            AVG(jnl.price::numeric) as avg_selling_price,
            COALESCE(AVG(stk.lcost::numeric), 0) as avg_cost,
            COUNT(*) as transaction_count,
            COUNT(DISTINCT jnl.sku) as unique_products
          FROM jnl 
          LEFT JOIN inv ON jnl.sku = inv.sku
          LEFT JOIN cat ON inv.cat = cat.cat
          LEFT JOIN stk ON jnl.sku = stk.sku AND stk.store = jnl.store
          WHERE jnl.store = $1 
            AND ${dateFilter}
            AND jnl.qty > 0
          GROUP BY COALESCE(cat.name, 'Uncategorized'), COALESCE(inv.cat, 'UNKNOWN')
          HAVING SUM(jnl.price::numeric * jnl.qty) >= $2
        )
        SELECT 
          category_name,
          category_code,
          total_units,
          total_revenue,
          avg_selling_price,
          avg_cost,
          transaction_count,
          unique_products,
          CASE 
            WHEN avg_cost > 0 THEN total_revenue - (avg_cost * total_units)
            ELSE total_revenue
          END as total_margin_dollars,
          CASE 
            WHEN avg_cost > 0 AND avg_selling_price > 0 
            THEN ROUND(((avg_selling_price - avg_cost) / avg_selling_price) * 100, 2)
            ELSE 0 
          END as margin_percent
        FROM category_margins
        ORDER BY 
          CASE 
            WHEN $3 = 'margin_percent' THEN 
              CASE 
                WHEN avg_cost > 0 AND avg_selling_price > 0 
                THEN ((avg_selling_price - avg_cost) / avg_selling_price) * 100
                ELSE 0 
              END
            WHEN $3 = 'margin_dollars' THEN 
              CASE 
                WHEN avg_cost > 0 THEN total_revenue - (avg_cost * total_units)
                ELSE total_revenue
              END
            WHEN $3 = 'revenue' THEN total_revenue
            WHEN $3 = 'units_sold' THEN total_units
            ELSE 
              CASE 
                WHEN avg_cost > 0 AND avg_selling_price > 0 
                THEN ((avg_selling_price - avg_cost) / avg_selling_price) * 100
                ELSE 0 
              END
          END DESC
      `;

      const categoryResult = await db.query(categoryQuery, [
        validated.storeId, 
        validated.minRevenue, 
        validated.sortBy
      ]);

      categoryAnalysis = {
        categories: categoryResult.rows.map((category, index) => ({
          rank: index + 1,
          name: category.category_name,
          code: category.category_code,
          metrics: {
            revenue: roundMoney(category.total_revenue),
            units: parseInt(category.total_units),
            transactions: parseInt(category.transaction_count),
            uniqueProducts: parseInt(category.unique_products),
            marginDollars: roundMoney(category.total_margin_dollars),
            marginPercent: parseFloat(category.margin_percent)
          },
          pricing: {
            avgSellingPrice: roundMoney(category.avg_selling_price),
            avgCost: roundMoney(category.avg_cost)
          }
        }))
      };
    }

    // Calculate summary statistics
    const allProducts = productAnalysis?.products || [];
    const belowCostProducts = allProducts.filter(p => p.flags.soldBelowCost);
    const negativeMarginProducts = allProducts.filter(p => p.flags.negativeMargin);
    
    const totalRevenue = allProducts.reduce((sum, p) => {
      const revenueStr = typeof p.metrics.revenue === 'string' ? p.metrics.revenue : String(p.metrics.revenue);
      return sum + parseFloat(revenueStr.replace(/[,$]/g, ''));
    }, 0);
    const totalMarginDollars = allProducts.reduce((sum, p) => {
      const marginStr = typeof p.metrics.marginDollars === 'string' ? p.metrics.marginDollars : String(p.metrics.marginDollars);
      return sum + parseFloat(marginStr.replace(/[,$]/g, ''));
    }, 0);

    return {
      success: true,
      period: validated.period,
      analysisType: validated.analysisType,
      sortedBy: validated.sortBy,
      message: dateResult.message,
      summary: {
        totalProductsAnalyzed: allProducts.length,
        totalRevenue: roundMoney(totalRevenue),
        totalMarginDollars: roundMoney(totalMarginDollars),
        overallMarginPercent: totalRevenue > 0 ? Math.round((totalMarginDollars / totalRevenue) * 10000) / 100 : 0,
        productsBelowCost: belowCostProducts.length,
        productsWithNegativeMargin: negativeMarginProducts.length
      },
      productAnalysis,
      categoryAnalysis,
      flags: {
        belowCostProducts: belowCostProducts.slice(0, 10), // Top 10 below-cost products
        highestMarginProducts: allProducts.filter(p => !p.flags.negativeMargin).slice(0, 10),
        lowestMarginProducts: allProducts.slice(-10).reverse()
      }
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Margin analysis failed',
      'MARGIN_ANALYSIS_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  marginAnalysis,
  schema: MarginAnalysisInputSchema
};