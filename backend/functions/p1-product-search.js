/**
 * P1 FUNCTION: Product Search
 * 
 * Search for products by name, brand, or category.
 * Shows sales performance, current stock, and pricing information.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');

// Input validation schema
const ProductSearchInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  query: z.string().min(1, 'Search query required'),
  category: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  includeOutOfStock: z.boolean().default(true)
});

/**
 * Search for products and return detailed information
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Product search results
 */
async function productSearch(db, params, context) {
  try {
    // Validate store access
    await validateStoreAccess(context.user, params.storeId);

    // Build search query - search in product name, brand, or category
    const searchQuery = `
      WITH recent_sales AS (
        SELECT 
          hst.sku,
          COUNT(*) as transaction_count,
          SUM(hst.qty) as total_units_sold,
          SUM(hst.price::numeric * hst.qty) as total_revenue,
          MAX(hst.date) as last_sale_date,
          AVG(hst.price::numeric) as avg_price
        FROM hst 
        WHERE hst.store = $1 
          AND hst.date >= CURRENT_DATE - INTERVAL '90 days'
        GROUP BY hst.sku
      ),
      product_info AS (
        SELECT 
          inv.sku,
          inv.name as product_name,
          (stk.floor + stk.back + stk.shipped) as stock_level,
          stk.acost as current_price,
          stk.lcost as cost,
          inv.cat as category
        FROM inv 
        LEFT JOIN stk ON inv.sku = stk.sku AND stk.store = $1
        WHERE (
            LOWER(inv.name) LIKE LOWER($2)
            OR LOWER(inv.cat) LIKE LOWER($2)
          )
          ${params.category ? 'AND LOWER(inv.cat) = LOWER($5)' : ''}
          ${!params.includeOutOfStock ? 'AND (stk.floor + stk.back + stk.shipped) > 0' : ''}
      )
      SELECT 
        p.sku,
        p.product_name,
        p.category,
        p.stock_level,
        p.current_price,
        p.cost,
        COALESCE(rs.transaction_count, 0) as transaction_count,
        COALESCE(rs.total_units_sold, 0) as total_units_sold,
        COALESCE(rs.total_revenue, 0) as total_revenue,
        rs.last_sale_date,
        COALESCE(rs.avg_price, p.current_price::numeric) as avg_price,
        CASE 
          WHEN p.cost::numeric > 0 AND p.current_price::numeric > 0 
          THEN ROUND(((p.current_price::numeric - p.cost::numeric) / p.current_price::numeric) * 100, 2)
          ELSE 0 
        END as margin_percent,
        CASE 
          WHEN p.stock_level = 0 THEN 'OUT_OF_STOCK'
          WHEN p.stock_level < 5 THEN 'LOW_STOCK'
          WHEN p.stock_level > 50 THEN 'WELL_STOCKED'
          ELSE 'NORMAL'
        END as stock_status
      FROM product_info p
      LEFT JOIN recent_sales rs ON p.sku = rs.sku
      ORDER BY 
        CASE 
          WHEN LOWER(p.product_name) LIKE LOWER($3) THEN 1
          WHEN LOWER(p.product_name) LIKE LOWER($4) THEN 2
          WHEN LOWER(p.category) LIKE LOWER($3) THEN 3
          ELSE 4
        END,
        rs.total_revenue DESC NULLS LAST,
        p.product_name
      LIMIT $${params.category ? '6' : '5'}
    `;

    const searchTerm = `%${params.query}%`;
    const exactMatch = params.query.toLowerCase();
    const startsWithMatch = `${params.query.toLowerCase()}%`;

    const queryParams = [
      params.storeId,
      searchTerm,
      exactMatch,
      startsWithMatch
    ];

    if (params.category) {
      queryParams.push(params.category);
      queryParams.push(params.limit);
    } else {
      queryParams.push(params.limit);
    }

    const result = await db.query(searchQuery, queryParams);
    const products = result.rows;

    // Format results for better presentation
    const formattedProducts = products.map(product => ({
      sku: product.sku,
      product_name: product.product_name,
      category: product.category,
      stock_level: parseInt(product.stock_level),
      current_price: roundMoney(product.current_price),
      cost: roundMoney(product.cost),
      total_units_sold: parseInt(product.total_units_sold),
      total_revenue: roundMoney(product.total_revenue),
      last_sale_date: product.last_sale_date,
      avg_price: roundMoney(product.avg_price),
      margin_percent: parseFloat(product.margin_percent)
    }));

    // Generate summary stats
    const totalProducts = products.length;
    const inStock = products.filter(p => p.stock_level > 0).length;
    const totalRevenue = products.reduce((sum, p) => sum + (parseFloat(p.total_revenue) || 0), 0);
    const totalUnits = products.reduce((sum, p) => sum + (parseInt(p.total_units_sold) || 0), 0);

    return {
      success: true,
      query: params.query,
      category: params.category || 'all',
      summary: {
        totalProducts,
        inStock,
        outOfStock: totalProducts - inStock,
        totalRevenue: roundMoney(totalRevenue),
        totalUnits,
        searchTerm: params.query
      },
      products: formattedProducts
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Product search failed',
      'PRODUCT_SEARCH_ERROR',
      { originalError: error.message, query: params.query }
    );
  }
}

module.exports = {
  productSearch,
  ProductSearchInputSchema
};