/**
 * P1 FUNCTION: Customer Intelligence
 * 
 * Analyze customer behavior patterns, segments, and value using transaction data.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { roundMoney } = require('../utils/money');

const CustomerIntelligenceInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  analysisType: z.enum(['segments', 'loyalty', 'value', 'frequency']).default('segments'),
  period: z.enum(['week', 'month', 'quarter', 'year', 'last_30_days', 'last_90_days']).default('last_90_days'),
  minTransactions: z.number().int().min(1).default(2),
  limit: z.number().int().min(1).max(100).default(20)
});

/**
 * Customer Intelligence Analysis
 * @param {Object} db - Database connection
 * @param {Object} params - Parameters
 * @param {Object} context - Request context
 * @returns {Object} Customer intelligence data
 */
async function customerIntelligence(db, params, context) {
  try {
    const validated = CustomerIntelligenceInputSchema.parse(params);
    
    // Validate store access
    await validateStoreAccess(context.user, validated.storeId);

    // Customer analysis query with simple date filter
    const customerQuery = `
      WITH customer_metrics AS (
        SELECT 
          jnh.customer,
          COUNT(DISTINCT jnh.sale) as transaction_count,
          COUNT(DISTINCT jnl.date) as visit_days,
          SUM(jnl.price::numeric * jnl.qty) as total_spend,
          AVG(jnl.price::numeric * jnl.qty) as avg_transaction_value,
          SUM(jnl.qty) as total_units,
          MIN(jnl.date) as first_purchase,
          MAX(jnl.date) as last_purchase,
          (MAX(jnl.date)::date - MIN(jnl.date)::date) + 1 as customer_lifetime_days,
          COUNT(DISTINCT jnl.sku) as unique_products_purchased
        FROM jnh 
        JOIN jnl ON jnh.sale = jnl.sale AND jnh.store = jnl.store
        WHERE jnh.store = $1 
          AND jnh.customer IS NOT NULL 
          AND jnh.customer > 0
          AND jnl.date >= CURRENT_DATE - INTERVAL '2 years'
        GROUP BY jnh.customer
        HAVING COUNT(DISTINCT jnh.sale) >= $2
      ),
      customer_segments AS (
        SELECT 
          cm.*,
          CASE 
            WHEN cm.total_spend >= (SELECT PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics) 
            THEN 'High Value'
            WHEN cm.total_spend >= (SELECT PERCENTILE_CONT(0.7) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics)
            THEN 'Medium Value' 
            WHEN cm.transaction_count >= 5 AND cm.total_spend >= (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics)
            THEN 'Frequent Buyer'
            WHEN cm.transaction_count >= 3 
            THEN 'Regular Customer'
            ELSE 'Occasional Buyer'
          END as customer_segment,
          CASE
            WHEN (CURRENT_DATE - cm.last_purchase::date) <= 30 THEN 'Active'
            WHEN (CURRENT_DATE - cm.last_purchase::date) <= 90 THEN 'At Risk'  
            ELSE 'Inactive'
          END as activity_status,
          ROUND(cm.total_spend::numeric / NULLIF(cm.transaction_count, 0), 2) as avg_basket_size,
          ROUND(cm.total_spend::numeric / NULLIF(cm.customer_lifetime_days, 0), 2) as daily_spend_rate
        FROM customer_metrics cm
      )
      SELECT * FROM customer_segments
      ORDER BY total_spend DESC
      LIMIT $3
    `;

    const customerResult = await db.query(customerQuery, [validated.storeId, validated.minTransactions, validated.limit]);
    const customers = customerResult.rows;

    // Calculate segment summary
    const segmentQuery = `
      WITH customer_metrics AS (
        SELECT 
          jnh.customer,
          COUNT(DISTINCT jnh.sale) as transaction_count,
          SUM(jnl.price::numeric * jnl.qty) as total_spend
        FROM jnh 
        JOIN jnl ON jnh.sale = jnl.sale AND jnh.store = jnl.store
        WHERE jnh.store = $1 
          AND jnh.customer IS NOT NULL 
          AND jnh.customer > 0
          AND jnl.date >= CURRENT_DATE - INTERVAL '2 years'
        GROUP BY jnh.customer
        HAVING COUNT(DISTINCT jnh.sale) >= $2
      ),
      customer_segments AS (
        SELECT 
          CASE 
            WHEN cm.total_spend >= (SELECT PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics) 
            THEN 'High Value'
            WHEN cm.total_spend >= (SELECT PERCENTILE_CONT(0.7) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics)
            THEN 'Medium Value' 
            WHEN cm.transaction_count >= 5 AND cm.total_spend >= (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_spend) FROM customer_metrics)
            THEN 'Frequent Buyer'
            WHEN cm.transaction_count >= 3 
            THEN 'Regular Customer'
            ELSE 'Occasional Buyer'
          END as segment,
          cm.total_spend,
          cm.transaction_count
        FROM customer_metrics cm
      )
      SELECT 
        segment,
        COUNT(*) as customer_count,
        AVG(total_spend) as avg_spend,
        SUM(total_spend) as total_revenue,
        AVG(transaction_count) as avg_transactions
      FROM customer_segments
      GROUP BY segment
      ORDER BY total_revenue DESC
    `;

    const segmentResult = await db.query(segmentQuery, [validated.storeId, validated.minTransactions]);
    const segments = segmentResult.rows;

    // Format customer data
    const formattedCustomers = customers.map(customer => ({
      customerId: customer.customer,
      segment: customer.customer_segment,
      activityStatus: customer.activity_status,
      metrics: {
        totalSpend: roundMoney(customer.total_spend),
        transactionCount: parseInt(customer.transaction_count),
        avgBasketSize: roundMoney(customer.avg_basket_size),
        avgTransactionValue: roundMoney(customer.avg_transaction_value),
        uniqueProducts: parseInt(customer.unique_products_purchased),
        visitDays: parseInt(customer.visit_days),
        dailySpendRate: roundMoney(customer.daily_spend_rate)
      },
      timeline: {
        firstPurchase: customer.first_purchase,
        lastPurchase: customer.last_purchase,
        lifetimeDays: parseInt(customer.customer_lifetime_days)
      }
    }));

    // Format segment summary
    const formattedSegments = segments.map(segment => ({
      segment: segment.segment,
      customerCount: parseInt(segment.customer_count),
      totalRevenue: roundMoney(segment.total_revenue),
      avgSpend: roundMoney(segment.avg_spend),
      avgTransactions: parseFloat(segment.avg_transactions)
    }));

    // Calculate summary metrics
    const totalCustomers = customers.length;
    const totalRevenue = customers.reduce((sum, c) => sum + parseFloat(c.total_spend), 0);
    const avgCustomerValue = totalCustomers > 0 ? totalRevenue / totalCustomers : 0;

    return {
      success: true,
      analysisType: validated.analysisType,
      period: validated.period,
      dateFilter: `Last 2 years (latest available)`,
      summary: {
        totalCustomers,
        totalRevenue: roundMoney(totalRevenue),
        avgCustomerValue: roundMoney(avgCustomerValue),
        minTransactions: validated.minTransactions
      },
      segments: formattedSegments,
      customers: formattedCustomers.slice(0, validated.limit)
    };

  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    
    throw new BusinessError(
      'Customer intelligence analysis failed',  
      'CUSTOMER_INTELLIGENCE_ERROR',
      { originalError: error.message }
    );
  }
}

module.exports = { customerIntelligence };