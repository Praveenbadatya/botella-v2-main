/**
 * P1 FUNCTION: Data Info
 * 
 * Gets metadata about the available data in the database
 * Used to auto-detect date ranges and inform users about data coverage
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');

// Input validation schema
const DataInfoInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required')
});

/**
 * Get data info including date ranges and coverage
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Data information
 */
async function dataInfo(db, params, context) {
  try {
    // Validate store access
    await validateStoreAccess(context.user, params.storeId);

    // Get date range from transactions table (jnh)
    const dateRangeQuery = `
      SELECT 
        MIN(date) as earliest_date,
        MAX(date) as latest_date,
        COUNT(*) as total_transactions,
        COUNT(DISTINCT date) as days_with_data
      FROM jnh 
      WHERE store = $1
    `;

    const dateResult = await db.query(dateRangeQuery, [params.storeId]);
    const dateInfo = dateResult.rows[0];

    // Get inventory counts from store-specific stock table
    const inventoryQuery = `
      SELECT 
        COUNT(*) as total_products,
        COUNT(CASE WHEN (floor + back + shipped) > 0 THEN 1 END) as in_stock_products,
        COUNT(CASE WHEN (floor + back + shipped) = 0 THEN 1 END) as out_of_stock_products
      FROM stk 
      WHERE store = $1
    `;

    const inventoryResult = await db.query(inventoryQuery, [params.storeId]);
    const inventoryInfo = inventoryResult.rows[0];

    // Get current period info (latest month with data)
    const latestMonthQuery = `
      SELECT 
        DATE_TRUNC('month', MAX(date)) as latest_month_start,
        MAX(date) as latest_date,
        COUNT(*) as transactions_in_latest_month
      FROM jnh 
      WHERE store = $1
    `;

    const latestMonthResult = await db.query(latestMonthQuery, [params.storeId]);
    const latestMonthInfo = latestMonthResult.rows[0];

    return {
      success: true,
      data: {
        dateRange: {
          earliest: dateInfo.earliest_date,
          latest: dateInfo.latest_date,
          totalTransactions: parseInt(dateInfo.total_transactions),
          daysWithData: parseInt(dateInfo.days_with_data)
        },
        inventory: {
          totalProducts: parseInt(inventoryInfo.total_products),
          inStock: parseInt(inventoryInfo.in_stock_products),
          outOfStock: parseInt(inventoryInfo.out_of_stock_products)
        },
        currentPeriod: {
          latestMonthStart: latestMonthInfo.latest_month_start,
          latestDate: latestMonthInfo.latest_date,
          transactionsInLatestMonth: parseInt(latestMonthInfo.transactions_in_latest_month)
        }
      }
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Failed to retrieve data information',
      'DATA_INFO_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = {
  dataInfo,
  DataInfoInputSchema
};