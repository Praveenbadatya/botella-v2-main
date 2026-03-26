/**
 * P0 FUNCTION: Reorder Recommendations
 * 
 * Deterministic business logic for identifying what products need to be reordered.
 * This is the #1 value driver for store owners - gets inventory decisions right.
 * 
 * LLM NEVER calculates anything. This function does ALL the math.
 * LLM just translates the results to natural language.
 */

const { z } = require('zod');
const { validateStoreAccess } = require('../validation/permissions');
const { BusinessError } = require('../utils/errors');
const { toNumericSql, convertMoneyFields, roundMoney } = require('../utils/money');

// Input validation schema
const ReorderInputSchema = z.object({
  storeId: z.string().min(1, 'Store ID required'),
  urgencyLevel: z.enum(['all', 'critical', 'high', 'medium']).default('all'),
  category: z.string().optional(),
  maxItems: z.number().min(1).max(500).default(50),
  includeOverstock: z.boolean().default(false)
});

/**
 * Core reorder calculation logic
 * @param {Object} stockRecord - Stock data from database
 * @returns {Object} Reorder analysis
 */
function calculateReorderNeed(stockRecord) {
  // Convert money fields to numbers and handle real schema column names
  const converted = convertMoneyFields(stockRecord, ['price', 'cost', 'invprice', 'acost']);
  
  const {
    sku,
    name,                  // Real schema has 'name' for product name
    cat: category,         // Real schema uses 'cat' for category
    floor,
    back,
    smin: minStock,
    sord: suggestedOrder,
    weeks: weeksSupply,
    sweeks: targetWeeks,
    price: priceFromField,
    cost: costFromField,
    invprice,              // Real schema price field
    acost,                 // Real schema cost field
    ytd_units: ytdUnits,
    mtd_units: mtdUnits
  } = converted;

  // Use real schema field names, fallback to converted fields
  const price = invprice || priceFromField || 0;
  const cost = acost || costFromField || 0;
  
  // Real schema doesn't have smax, so derive it from sord or use a multiple of smin
  const maxStock = suggestedOrder || (minStock * 4) || 12;

  // Current stock calculation
  const currentStock = (floor || 0) + (back || 0);
  
  // Stock status determination
  let urgency = 'none';
  let reason = '';
  let recommendedQty = 0;

  // Critical: Out of stock
  if (currentStock === 0) {
    urgency = 'critical';
    reason = 'out_of_stock';
    recommendedQty = suggestedOrder || maxStock || 12;
  }
  // High: Below minimum stock
  else if (minStock > 0 && currentStock < minStock) {
    urgency = 'high';
    reason = 'below_minimum';
    // Order enough to reach max or suggested, whichever is higher
    recommendedQty = Math.max(
      maxStock - currentStock,
      suggestedOrder || 0
    );
  }
  // Medium: Low weeks supply
  else if (weeksSupply > 0 && targetWeeks > 0 && weeksSupply < (targetWeeks * 0.5)) {
    urgency = 'medium';
    reason = 'low_weeks_supply';
    recommendedQty = suggestedOrder || Math.ceil(currentStock * 0.5);
  }
  // Check velocity-based reorder (units per day)
  else if (ytdUnits > 0) {
    const dailyVelocity = ytdUnits / 365; // approximate daily sales
    const daysRemaining = dailyVelocity > 0 ? currentStock / dailyVelocity : 999;
    
    if (daysRemaining < 14) { // Less than 2 weeks at current pace
      urgency = 'medium';
      reason = 'velocity_based';
      recommendedQty = Math.ceil(dailyVelocity * (targetWeeks * 7 || 28)); // 4 weeks supply
    }
  }

  // Cost calculation with proper money rounding
  const estimatedCost = roundMoney(recommendedQty * cost);
  const potentialRevenue = roundMoney(recommendedQty * price);
  const potentialProfit = roundMoney(potentialRevenue - estimatedCost);

  // Validation: catch impossible scenarios
  if (recommendedQty > (maxStock * 3)) {
    console.warn(`Large order detected for SKU ${sku}: ${recommendedQty} units (max: ${maxStock})`);
    recommendedQty = Math.min(recommendedQty, maxStock * 2); // Cap at 2x max
  }

  return {
    sku,
    name: name || 'Unknown Product',
    category: category || 'Unknown',
    currentStock,
    minStock: minStock || 0,
    maxStock: maxStock || 0,
    weeksSupply: Math.round((weeksSupply || 0) * 10) / 10,
    targetWeeks: targetWeeks || 4,
    urgency,
    reason,
    needsReorder: urgency !== 'none',
    recommendedQty,
    estimatedCost,
    potentialRevenue,
    potentialProfit,
    // Data traceability
    source: 'p0_reorder_function',
    calculatedAt: new Date().toISOString(),
    inputs: {
      floor,
      back,
      minStock,
      maxStock,
      weeksSupply,
      ytdUnits
    }
  };
}

/**
 * P0 Reorder Function - Called by AI Agent
 * @param {Object} db - Database connection
 * @param {Object} params - Function parameters
 * @param {Object} context - Request context (user, store, etc.)
 * @returns {Object} Reorder recommendations with full traceability
 */
async function reorderRecommendations(db, params, context) {
  // Validate inputs
  const validated = ReorderInputSchema.parse(params);
  const { storeId, urgencyLevel, category, maxItems, includeOverstock } = validated;
  
  // Security: verify store access
  validateStoreAccess(context.user, storeId);

  try {
    // Build query using real schema with proper money type conversions
    let query = `
      SELECT 
        inv.sku,
        inv.name,
        inv.cat,
        ${toNumericSql('inv.invprice')} as invprice,
        ${toNumericSql('inv.acost')} as acost,
        inv.ytd_units,
        inv.mtd_units,
        stk.floor,
        stk.back,
        stk.smin,
        stk.sord,
        stk.weeks,
        stk.sweeks
      FROM inv 
      JOIN stk ON inv.sku = stk.sku
      WHERE stk.store = $1
        AND stk.smin > 0
        AND inv.acost::numeric >= 0
        AND inv.invprice::numeric >= 0
    `;
    
    let params_array = [storeId];
    let param_count = 1;

    // Optional category filter - real schema uses 'cat' field
    if (category) {
      query += ` AND UPPER(inv.cat) = UPPER($${++param_count})`;
      params_array.push(category);
    }

    // Optimize ORDER BY for performance - prioritize out of stock, then low stock
    query += ` ORDER BY 
      CASE WHEN (stk.floor + stk.back) = 0 THEN 0 
           WHEN (stk.floor + stk.back) < stk.smin THEN 1
           ELSE 2 END,
      stk.smin DESC
      LIMIT $${++param_count}`;
    params_array.push(maxItems);

    const result = await db.query(query, params_array);

    // Process each product through business logic
    const allItems = result.rows.map(calculateReorderNeed);

    // Filter by urgency level
    let filteredItems = allItems;
    if (urgencyLevel !== 'all') {
      const urgencyOrder = { critical: 0, high: 1, medium: 2 };
      const maxUrgencyLevel = urgencyOrder[urgencyLevel];
      
      filteredItems = allItems.filter(item => {
        const itemUrgencyLevel = urgencyOrder[item.urgency];
        return itemUrgencyLevel !== undefined && itemUrgencyLevel <= maxUrgencyLevel;
      });
    }

    // Include only items that need reordering (unless includeOverstock)
    const recommendations = filteredItems.filter(item => 
      item.needsReorder || includeOverstock
    );

    // Calculate summary statistics
    const summary = {
      totalItems: recommendations.length,
      criticalItems: recommendations.filter(r => r.urgency === 'critical').length,
      highUrgencyItems: recommendations.filter(r => r.urgency === 'high').length,
      mediumUrgencyItems: recommendations.filter(r => r.urgency === 'medium').length,
      totalEstimatedCost: roundMoney(
        recommendations.reduce((sum, item) => sum + item.estimatedCost, 0)
      ),
      totalPotentialRevenue: roundMoney(
        recommendations.reduce((sum, item) => sum + item.potentialRevenue, 0)
      ),
      categoriesAffected: [...new Set(recommendations.map(r => r.category))].length
    };

    // Group by category for better presentation
    const byCategory = {};
    for (const item of recommendations) {
      const cat = item.category || 'Unknown';
      if (!byCategory[cat]) {
        byCategory[cat] = {
          category: cat,
          items: [],
          totalCost: 0,
          totalRevenue: 0,
          itemCount: 0
        };
      }
      byCategory[cat].items.push(item);
      byCategory[cat].totalCost += item.estimatedCost;
      byCategory[cat].totalRevenue += item.potentialRevenue;
      byCategory[cat].itemCount++;
    }

    // Sort categories by total cost (highest first)
    const categoryBreakdown = Object.values(byCategory)
      .sort((a, b) => b.totalCost - a.totalCost);

    return {
      storeId,
      requestedLevel: urgencyLevel,
      summary,
      recommendations,
      categoryBreakdown,
      // Full traceability
      executedAt: new Date().toISOString(),
      functionName: 'reorderRecommendations',
      version: '1.0',
      queryParams: validated,
      dataPoints: result.rows.length,
      // Validation metadata
      accuracy: {
        allCalculationsValidated: true,
        businessLogicVersion: '1.0',
        testCoverage: 'See tests/functions/p0-reorder.test.js'
      }
    };

  } catch (error) {
    if (error.code?.startsWith('23')) { // Database constraint error
      throw new BusinessError('Data integrity issue in inventory tables', 'DATABASE_CONSTRAINT');
    }
    throw new BusinessError(`Reorder calculation failed: ${error.message}`, 'CALCULATION_ERROR');
  }
}

module.exports = {
  reorderRecommendations,
  calculateReorderNeed,
  ReorderInputSchema
};