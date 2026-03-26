/**
 * PostgreSQL Money Type Utilities
 * 
 * Handles conversion between PostgreSQL money type and JavaScript numbers.
 * The real Bottlecapps database uses money type for all currency fields.
 */

/**
 * Convert PostgreSQL money value to number
 * @param {string|number} moneyValue - PostgreSQL money string or number
 * @returns {number} Numeric value
 */
function moneyToNumber(moneyValue) {
  if (typeof moneyValue === 'number') {
    return moneyValue;
  }
  
  if (typeof moneyValue === 'string') {
    // Remove currency symbol and commas, then parse
    const cleaned = moneyValue.replace(/[$,]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
  
  return 0;
}

/**
 * Round money value to 2 decimal places
 * @param {number} value - Numeric value
 * @returns {number} Rounded to cents
 */
function roundMoney(value) {
  return Math.round((value || 0) * 100) / 100;
}

/**
 * Format number as currency string
 * @param {number} value - Numeric value
 * @returns {string} Formatted currency
 */
function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(value || 0);
}

/**
 * Safe numeric conversion for money fields in SQL
 * @param {string} fieldName - SQL field name
 * @returns {string} SQL expression for numeric conversion
 */
function toNumericSql(fieldName) {
  return `COALESCE(${fieldName}::numeric, 0)`;
}

/**
 * Batch convert multiple money fields to numbers
 * @param {Object} record - Database record with money fields
 * @param {string[]} moneyFields - Array of field names to convert
 * @returns {Object} Record with converted fields
 */
function convertMoneyFields(record, moneyFields) {
  const converted = { ...record };
  
  for (const field of moneyFields) {
    if (field in converted) {
      converted[field] = moneyToNumber(converted[field]);
    }
  }
  
  return converted;
}

module.exports = {
  moneyToNumber,
  roundMoney,
  formatMoney,
  toNumericSql,
  convertMoneyFields
};