/**
 * Smart Date Utilities
 * 
 * Handles the fact that our demo data ends in February 2026,
 * so we need to use the latest available date as "current"
 */

let latestDataDate = null;

/**
 * Get the latest available date in the database (cached)
 * @param {Object} db - Database connection
 * @param {string} storeId - Store ID
 * @returns {string} Latest date in YYYY-MM-DD format
 */
async function getLatestDataDate(db, storeId) {
  if (latestDataDate) {
    return latestDataDate;
  }

  const result = await db.query(`
    SELECT MAX(date) as latest_date
    FROM jnl 
    WHERE store = $1
  `, [storeId]);

  const rawDate = result.rows[0]?.latest_date;
  if (rawDate instanceof Date) {
    latestDataDate = rawDate.toISOString().split('T')[0]; // Convert to YYYY-MM-DD format
  } else if (typeof rawDate === 'string') {
    latestDataDate = rawDate.split('T')[0]; // Already a string, just take date part
  } else {
    latestDataDate = rawDate;
  }
  return latestDataDate;
}

/**
 * Get SQL expression for "current date" based on latest available data
 * @param {Object} db - Database connection 
 * @param {string} storeId - Store ID
 * @returns {string} SQL date expression
 */
async function getCurrentDateSql(db, storeId) {
  const latest = await getLatestDataDate(db, storeId);
  if (!latest) {
    return 'CURRENT_DATE';
  }
  
  return `'${latest}'::date`;
}

/**
 * Generate date filters that work with our data range
 * @param {string} period - Period type
 * @param {Object} db - Database connection
 * @param {string} storeId - Store ID
 * @returns {Object} Date filters
 */
async function generateSmartDateFilters(period, db, storeId) {
  const latestDate = await getLatestDataDate(db, storeId);
  const currentDateSql = `'${latestDate}'::date`;
  
  const filters = {
    main: '',
    comparison: '',
    mainLabel: '',
    comparisonLabel: ''
  };

  switch (period) {
    case 'today':
      filters.main = `jnh.date = ${currentDateSql}`;
      filters.comparison = `jnh.date = ${currentDateSql} - INTERVAL '1 day'`;
      filters.mainLabel = `Latest Day (${latestDate})`;
      filters.comparisonLabel = 'Previous Day';
      break;
    
    case 'yesterday':
      filters.main = `jnh.date = ${currentDateSql} - INTERVAL '1 day'`;
      filters.comparison = `jnh.date = ${currentDateSql} - INTERVAL '2 days'`;
      filters.mainLabel = 'Day Before Latest';
      filters.comparisonLabel = 'Two Days Before Latest';
      break;

    case 'this_week':
      filters.main = `jnh.date >= date_trunc('week', ${currentDateSql}) AND jnh.date <= ${currentDateSql}`;
      filters.comparison = `jnh.date >= date_trunc('week', ${currentDateSql} - INTERVAL '7 days') AND jnh.date < date_trunc('week', ${currentDateSql})`;
      filters.mainLabel = 'Latest Week';
      filters.comparisonLabel = 'Previous Week';
      break;

    case 'last_week':
      filters.main = `jnh.date >= date_trunc('week', ${currentDateSql} - INTERVAL '7 days') AND jnh.date < date_trunc('week', ${currentDateSql})`;
      filters.comparison = `jnh.date >= date_trunc('week', ${currentDateSql} - INTERVAL '14 days') AND jnh.date < date_trunc('week', ${currentDateSql} - INTERVAL '7 days')`;
      filters.mainLabel = 'Week Before Latest';
      filters.comparisonLabel = 'Two Weeks Before Latest';
      break;

    case 'this_month':
      filters.main = `jnh.date >= date_trunc('month', ${currentDateSql}) AND jnh.date <= ${currentDateSql}`;
      filters.comparison = `jnh.date >= date_trunc('month', ${currentDateSql} - INTERVAL '1 month') AND jnh.date < date_trunc('month', ${currentDateSql})`;
      filters.mainLabel = 'Latest Month';
      filters.comparisonLabel = 'Previous Month';
      break;

    case 'last_month':
      filters.main = `jnh.date >= date_trunc('month', ${currentDateSql} - INTERVAL '1 month') AND jnh.date < date_trunc('month', ${currentDateSql})`;
      filters.comparison = `jnh.date >= date_trunc('month', ${currentDateSql} - INTERVAL '2 months') AND jnh.date < date_trunc('month', ${currentDateSql} - INTERVAL '1 month')`;
      filters.mainLabel = 'Month Before Latest';
      filters.comparisonLabel = 'Two Months Before Latest';
      break;

    case 'last_30_days':
      filters.main = `jnh.date >= ${currentDateSql} - INTERVAL '30 days' AND jnh.date <= ${currentDateSql}`;
      filters.comparison = `jnh.date >= ${currentDateSql} - INTERVAL '60 days' AND jnh.date < ${currentDateSql} - INTERVAL '30 days'`;
      filters.mainLabel = 'Last 30 Days';
      filters.comparisonLabel = 'Previous 30 Days';
      break;

    case 'last_90_days':
      filters.main = `jnh.date >= ${currentDateSql} - INTERVAL '90 days' AND jnh.date <= ${currentDateSql}`;
      filters.comparison = `jnh.date >= ${currentDateSql} - INTERVAL '180 days' AND jnh.date < ${currentDateSql} - INTERVAL '90 days'`;
      filters.mainLabel = 'Last 90 Days';
      filters.comparisonLabel = 'Previous 90 Days';
      break;

    case 'ytd':
      filters.main = `jnh.date >= date_trunc('year', ${currentDateSql}) AND jnh.date <= ${currentDateSql}`;
      filters.comparison = `jnh.date >= date_trunc('year', ${currentDateSql} - INTERVAL '1 year') AND jnh.date < date_trunc('year', ${currentDateSql})`;
      filters.mainLabel = 'Year to Date';
      filters.comparisonLabel = 'Previous Year';
      break;
  }

  return filters;
}

/**
 * Generate date ranges for analytics functions with smart fallback
 * @param {string} period - Period type
 * @param {Object} db - Database connection
 * @param {string} storeId - Store ID
 * @param {string} tableName - Table name to check (default 'jnl')
 * @returns {Object} { filter, actualPeriod, message }
 */
async function generateAnalyticsDateFilter(period, db, storeId, tableName = 'jnl') {
  const latestDate = await getLatestDataDate(db, storeId);
  const currentDateSql = `'${latestDate}'::date`;

  // Try requested period first
  let filter = '';
  let actualPeriod = period;
  let message = null;

  switch (period) {
    case 'week':
      filter = `date >= date_trunc('week', ${currentDateSql}) AND date <= ${currentDateSql}`;
      break;
    case 'month':
      filter = `date >= date_trunc('month', ${currentDateSql}) AND date <= ${currentDateSql}`;
      break;
    case 'quarter':
      filter = `date >= date_trunc('quarter', ${currentDateSql}) AND date <= ${currentDateSql}`;
      break;
    case 'year':
      filter = `date >= date_trunc('year', ${currentDateSql}) AND date <= ${currentDateSql}`;
      break;
    case 'last_30_days':
      filter = `date >= ${currentDateSql} - INTERVAL '30 days' AND date <= ${currentDateSql}`;
      break;
    case 'last_90_days':
      filter = `date >= ${currentDateSql} - INTERVAL '90 days' AND date <= ${currentDateSql}`;
      break;
    case 'this_month':
      filter = `date >= date_trunc('month', ${currentDateSql}) AND date <= ${currentDateSql}`;
      break;
    case 'last_month':
      filter = `date >= date_trunc('month', ${currentDateSql} - INTERVAL '1 month') AND date < date_trunc('month', ${currentDateSql})`;
      break;
    default:
      filter = `date >= ${currentDateSql} - INTERVAL '30 days' AND date <= ${currentDateSql}`;
  }

  // Test if this period has data
  const testQuery = `SELECT COUNT(*) as count FROM ${tableName} WHERE store = $1 AND ${filter}`;
  const testResult = await db.query(testQuery, [storeId]);
  const hasData = parseInt(testResult.rows[0]?.count || 0) > 0;

  // If no data, fallback to periods with data
  if (!hasData) {
    // Try progressively larger periods
    const fallbackPeriods = [
      { period: 'last_30_days', filter: `date >= ${currentDateSql} - INTERVAL '30 days' AND date <= ${currentDateSql}`, label: 'Last 30 Days' },
      { period: 'last_90_days', filter: `date >= ${currentDateSql} - INTERVAL '90 days' AND date <= ${currentDateSql}`, label: 'Last 90 Days' },
      { period: 'year', filter: `date >= date_trunc('year', ${currentDateSql}) AND date <= ${currentDateSql}`, label: 'Year to Date' },
      { period: 'all_available', filter: `date >= (SELECT MIN(date) FROM ${tableName} WHERE store = $1) AND date <= ${currentDateSql}`, label: 'All Available Data' }
    ];

    for (const fallback of fallbackPeriods) {
      const fallbackQuery = `SELECT COUNT(*) as count FROM ${tableName} WHERE store = $1 AND ${fallback.filter}`;
      const fallbackResult = await db.query(fallbackQuery, [storeId]);
      const fallbackHasData = parseInt(fallbackResult.rows[0]?.count || 0) > 0;
      
      if (fallbackHasData) {
        filter = fallback.filter;
        actualPeriod = fallback.period;
        message = `Showing data from ${fallback.label} (latest available)`;
        break;
      }
    }
  }

  return { filter, actualPeriod, message };
}

module.exports = {
  getLatestDataDate,
  getCurrentDateSql,
  generateSmartDateFilters,
  generateAnalyticsDateFilter
};