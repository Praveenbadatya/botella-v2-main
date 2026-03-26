/**
 * Fast Query Router
 * 
 * Replaces Claude API call with fast keyword/pattern matching
 * Reduces routing time from ~4 seconds to ~1ms
 */

class FastRouter {
  constructor() {
    // Function keywords - if any of these are found, route to FUNCTION
    this.functionKeywords = [
      // Reorder related
      'reorder', 'stock', 'inventory', 'out of stock', 'low stock', 'need to order',
      
      // Sales/Revenue
      'sales', 'revenue', 'profit', 'earnings', 'money', 'dollars', 'income',
      'how much', 'total sales', 'made today', 'made this week', 'made this month',
      
      // Top sellers
      'top selling', 'best selling', 'popular', 'most sold', 'top products',
      'what sells', 'bestsellers',
      
      // Customer analysis  
      'customers', 'customer intelligence', 'repeat customers', 'loyal customers',
      'customer analysis', 'best customers',
      
      // Performance
      'performance', 'category performance', 'how did', 'doing', 'trends',
      
      // Margins
      'margin', 'profit margin', 'markup', 'cost', 'profitability',
      
      // Time periods
      'today', 'yesterday', 'this week', 'last week', 'this month', 'last month',
      'last 30 days', 'last 90 days', 'quarter', 'year',
      
      // Analytics questions
      'show me', 'what are', 'how many', 'which products', 'list', 'analyze',
      'average', 'transaction', 'transactions', 'mean', 'median', 'calculate'
    ];
    
    // Knowledge keywords - route to KNOWLEDGE (but we'll use SQL fallback)
    this.knowledgeKeywords = [
      'help', 'how to', 'what is', 'explain', 'define', 'meaning', 'tutorial'
    ];
  }
  
  /**
   * Fast route classification
   * @param {string} query - User query
   * @returns {Object} Routing decision
   */
  routeQuery(query) {
    const queryLower = query.toLowerCase();
    
    // Check for function keywords
    const hasFunctionKeywords = this.functionKeywords.some(keyword => 
      queryLower.includes(keyword.toLowerCase())
    );
    
    // Check for knowledge keywords  
    const hasKnowledgeKeywords = this.knowledgeKeywords.some(keyword =>
      queryLower.includes(keyword.toLowerCase())
    );
    
    // Default to FUNCTION for business queries, KNOWLEDGE for help
    let pipeline = 'FUNCTION';
    let confidence = 0.8;
    
    if (hasKnowledgeKeywords && !hasFunctionKeywords) {
      pipeline = 'KNOWLEDGE';
      confidence = 0.9;
    } else if (hasFunctionKeywords) {
      pipeline = 'FUNCTION';
      confidence = 0.95;
    }
    
    return {
      pipeline,
      confidence,
      reasoning: `Matched keywords: ${hasFunctionKeywords ? 'function' : 'knowledge'}`,
      processingTime: Date.now() // Essentially 0ms
    };
  }
  
  /**
   * Get function suggestions based on query
   * @param {string} query - User query
   * @returns {Array} Suggested function names
   */
  suggestFunctions(query) {
    const queryLower = query.toLowerCase();
    const suggestions = [];
    
    // Reorder detection
    if (queryLower.match(/(reorder|stock|inventory|out of|low stock|need.*order)/)) {
      suggestions.push('reorderRecommendations');
    }
    
    // Revenue detection
    if (queryLower.match(/(sales|revenue|profit|earnings|money|made.*today|made.*week|made.*month)/)) {
      suggestions.push('revenueSummary');
    }
    
    // Top sellers detection
    if (queryLower.match(/(top.*sell|best.*sell|popular|most.*sold|bestseller)/)) {
      suggestions.push('topSellers');
    }
    
    // Customer analysis
    if (queryLower.match(/(customer|repeat|loyal|customer.*analysis)/)) {
      suggestions.push('customerIntelligence');
    }
    
    // Category performance
    if (queryLower.match(/(category|performance|trends)/)) {
      suggestions.push('categoryPerformance');
    }
    
    // Margin analysis
    if (queryLower.match(/(margin|markup|cost|profitability)/)) {
      suggestions.push('marginAnalysis');
    }
    
    return suggestions;
  }
}

module.exports = { FastRouter };