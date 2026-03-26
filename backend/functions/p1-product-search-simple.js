/**
 * P1 FUNCTION: Product Search (Simplified)
 * 
 * Simple product search that works with the actual database schema.
 * Searches inventory by name and category.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');

// Input validation schema
const ProductSearchInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  query: z.string().min(1, 'Search term required'),
  category: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20)
});

/**
 * Search for products in inventory
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Search results
 */
async function productSearchSimple(db, params, context) {
  try {
    // Validate and set defaults
    const validated = ProductSearchInputSchema.parse(params);
    
    // Validate store access
    await validateStoreAccess(context.user, validated.storeId);

    // Simple product search query
    const searchQuery = `
      SELECT 
        inv.sku,
        inv.name as product_name,
        inv.cat as category,
        inv.invprice as current_price,
        inv.acost as cost,
        stk.floor + stk.back as current_stock,
        inv.ml as size_ml,
        CASE 
          WHEN stk.floor + stk.back > 0 THEN 'In Stock'
          ELSE 'Out of Stock'
        END as stock_status
      FROM inv
      LEFT JOIN stk ON inv.sku = stk.sku AND stk.store = $1
      WHERE LOWER(inv.name) LIKE LOWER($2)
        ${validated.category ? 'AND LOWER(inv.cat) = LOWER($4)' : ''}
      ORDER BY inv.name
      LIMIT $3
    `;

    const queryParams = [validated.storeId, `%${validated.query}%`, validated.limit];
    if (validated.category) {
      queryParams.push(validated.category);
    }

    const result = await db.query(searchQuery, queryParams);
    const products = result.rows;

    // Format results
    const formattedProducts = products.map((product, index) => ({
      rank: index + 1,
      sku: product.sku,
      name: product.product_name,
      category: product.category,
      price: parseFloat(product.current_price?.replace('$', '') || 0),
      cost: parseFloat(product.cost?.replace('$', '') || 0),
      stock: parseInt(product.current_stock) || 0,
      stockStatus: product.stock_status,
      sizeML: product.size_ml
    }));

    return {
      success: true,
      searchTerm: validated.query,
      category: validated.category,
      resultsFound: formattedProducts.length,
      products: formattedProducts,
      
      // Function metadata
      executedAt: new Date().toISOString(),
      functionName: 'productSearchSimple',
      version: '1.0',
      storeId: validated.storeId
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Product search failed',
      'PRODUCT_SEARCH_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  productSearchSimple,
  ProductSearchInputSchema
};