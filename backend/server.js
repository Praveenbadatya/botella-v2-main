/**
 * BevAlc Intelligence Platform Server
 * 
 * Minimal server focused on business logic first.
 * Provides the Store Agent API for function calling.
 */

const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const winston = require('winston');
const jwt = require('jsonwebtoken');

const config = require('./config');
const { FastStoreAgent } = require('./agents/fast-store-agent');
const { BusinessError } = require('./utils/errors');

// Initialize logger
const logger = winston.createLogger({
  level: config.logging.level,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// Initialize database connection
const db = new Pool({
  connectionString: config.database.url,
  ssl: config.database.ssl ? { rejectUnauthorized: false } : false
});

// Test database connection
db.query('SELECT NOW()')
  .then(() => logger.info('Database connected successfully'))
  .catch(err => {
    logger.error('Database connection failed:', err);
    process.exit(1);
  });

// Initialize Fast Store Agent
const storeAgent = new FastStoreAgent(config, db, logger);

const app = express();

// Middleware
app.use(cors({
  origin: config.server.corsOrigins,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Rate limiting for chat endpoints
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute
  message: { error: 'Too many requests, please slow down' }
});

// JWT authentication middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.substring(7); // Remove 'Bearer '
  
  try {
    const decoded = jwt.verify(token, config.security.jwtSecret);
    req.user = {
      storeId: decoded.storeId,
      username: decoded.username,
      storeName: decoded.storeName,
      role: decoded.role || 'store_owner'
    };
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
};

// Auth routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Health check
app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    const agentHealth = storeAgent.getHealthMetrics();
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '0.1.0',
      database: 'connected',
      agent: agentHealth
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});

// SSE Helper function
function sendSSE(res, type, data) {
  res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
}

// Store Agent Chat API with SSE streaming
app.post('/api/chat', chatLimiter, authenticate, async (req, res) => {
  try {
    const { query } = req.body;

    if (!query?.trim()) {
      return res.status(400).json({ 
        error: 'Query is required',
        code: 'MISSING_QUERY' 
      });
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');
    res.flushHeaders();

    const context = { user: req.user };
    const startTime = Date.now();

    try {
      // Send initial status
      sendSSE(res, 'status', { text: 'Analyzing your question...' });

      // Get the response from the agent with streaming callback
      const result = await storeAgent.chatWithStreaming(query, context, (status) => {
        sendSSE(res, 'status', { text: status });
      });

      // Stream the response word by word for natural feel
      const words = result.response.split(' ');
      for (let i = 0; i < words.length; i++) {
        const word = words[i] + (i < words.length - 1 ? ' ' : '');
        sendSSE(res, 'delta', { text: word });
        
        // Small delay for natural typing feel
        if (i < words.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }

      const processingTime = Date.now() - startTime;

      // Send completion event
      sendSSE(res, 'done', {
        metadata: {
          pipeline: result.routing?.pipeline,
          functionsCalled: result.functionsCalled || 0,
          processingTime,
          accuracy: result.accuracy
        },
        followups: result.suggestedQueries || []
      });

      logger.info('Chat request completed', {
        storeId: req.user.storeId,
        pipeline: result.routing?.pipeline,
        functionsCalled: result.functionsCalled || 0,
        processingTime
      });

      res.end();

    } catch (error) {
      logger.error('Chat streaming error:', {
        error: error.message,
        storeId: req.user?.storeId,
        query: query?.substring(0, 100)
      });

      sendSSE(res, 'error', {
        message: error instanceof BusinessError ? error.message : 'Sorry, I encountered an error processing your request.',
        code: error.code || 'PROCESSING_ERROR'
      });
      
      res.end();
    }

  } catch (error) {
    logger.error('Chat request failed:', {
      error: error.message,
      storeId: req.user?.storeId,
      query: req.body.query?.substring(0, 100)
    });

    if (res.headersSent) {
      res.end();
    } else {
      if (error instanceof BusinessError) {
        return res.status(400).json({
          success: false,
          error: {
            message: error.message,
            code: error.code,
            details: error.details
          }
        });
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Internal server error',
          code: 'INTERNAL_ERROR'
        }
      });
    }
  }
});

// Dashboard API - Clean implementation using dataInfo function
app.get('/api/dashboard', authenticate, async (req, res) => {
  try {
    const context = { user: req.user };
    
    // Use the dataInfo function for reliable data range detection
    const { executeFunction } = require('./agents/function-registry');
    const dataInfoResult = await executeFunction('dataInfo', db, { storeId: req.user.storeId }, context);
    
    // Format response for frontend
    res.json({
      success: true,
      data: {
        stats: {
          totalProducts: dataInfoResult.data.inventory.totalProducts,
          revenueLatest30Days: 0, // TODO: Add revenue function call once schema is fixed
          criticalReorders: 0, // TODO: Add reorder function call once tested
          topCategory: 'Spirits' // TODO: Calculate from actual data
        },
        dataInfo: {
          latestDate: dataInfoResult.data.dateRange.latest,
          hasCurrentData: new Date(dataInfoResult.data.dateRange.latest) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          dateRange: `${dataInfoResult.data.dateRange.earliest} to ${dataInfoResult.data.dateRange.latest}`
        }
      }
    });
    
  } catch (error) {
    logger.error('Dashboard API failed:', error);
    
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to load dashboard data',
        code: 'DASHBOARD_ERROR'
      }
    });
  }
});

// Function metadata API (for debugging)
app.get('/api/functions', authenticate, (req, res) => {
  const { getAllFunctionSchemas } = require('./agents/function-registry');
  
  const functions = getAllFunctionSchemas('all');
  
  res.json({
    functions,
    count: functions.length,
    accuracyTargets: config.accuracy
  });
});

// Conversation history API
app.get('/api/conversations', authenticate, async (req, res) => {
  try {
    const storeId = req.user.storeId;
    const userId = req.user.username;
    const limit = parseInt(req.query.limit) || 10;
    
    const conversationsQuery = `
      SELECT 
        c.id,
        c.title,
        c.created_at,
        c.updated_at,
        COUNT(cm.id) as message_count,
        MAX(cm.created_at) as last_message_at
      FROM conversations c
      LEFT JOIN conversation_messages cm ON c.id = cm.conversation_id
      WHERE c.store_id = $1 AND c.user_id = $2
      GROUP BY c.id, c.title, c.created_at, c.updated_at
      ORDER BY c.updated_at DESC
      LIMIT $3
    `;
    
    const result = await db.query(conversationsQuery, [storeId, userId, limit]);
    
    res.json({
      success: true,
      conversations: result.rows.map(row => ({
        id: row.id,
        title: row.title,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messageCount: parseInt(row.message_count),
        lastMessageAt: row.last_message_at
      }))
    });
    
  } catch (error) {
    logger.error('Failed to retrieve conversations:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to retrieve conversations',
        code: 'CONVERSATIONS_ERROR'
      }
    });
  }
});

// Get specific conversation messages
app.get('/api/conversations/:id/messages', authenticate, async (req, res) => {
  try {
    const conversationId = parseInt(req.params.id);
    const storeId = req.user.storeId;
    const userId = req.user.username;
    
    // Verify user has access to this conversation
    const accessCheck = await db.query(`
      SELECT id FROM conversations 
      WHERE id = $1 AND store_id = $2 AND user_id = $3
    `, [conversationId, storeId, userId]);
    
    if (accessCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Conversation not found', code: 'NOT_FOUND' }
      });
    }
    
    const messagesQuery = `
      SELECT 
        id,
        role,
        content,
        function_calls,
        created_at
      FROM conversation_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
    `;
    
    const result = await db.query(messagesQuery, [conversationId]);
    
    res.json({
      success: true,
      messages: result.rows.map(row => ({
        id: row.id,
        role: row.role,
        content: row.content,
        functionCalls: row.function_calls ? JSON.parse(row.function_calls) : null,
        createdAt: row.created_at
      }))
    });
    
  } catch (error) {
    logger.error('Failed to retrieve conversation messages:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to retrieve messages',
        code: 'MESSAGES_ERROR'
      }
    });
  }
});

// Dashboard API - provides stats and data info for frontend

// Database query API (for testing - remove in production)
if (config.server.environment !== 'production') {
  app.post('/api/debug/query', authenticate, async (req, res) => {
    try {
      const { sql, params } = req.body;
      
      // Basic SQL injection protection
      if (!/^SELECT/i.test(sql.trim())) {
        return res.status(400).json({ error: 'Only SELECT queries allowed' });
      }

      const result = await db.query(sql, params);
      
      res.json({
        rows: result.rows.slice(0, 50), // Limit results
        rowCount: result.rowCount
      });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
}

// Error handling
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  
  res.status(500).json({
    success: false,
    error: {
      message: 'Internal server error',
      code: 'UNHANDLED_ERROR'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Endpoint not found',
      code: 'NOT_FOUND'
    }
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down gracefully...');
  
  try {
    await db.end();
    logger.info('Database connections closed');
  } catch (error) {
    logger.error('Error during shutdown:', error);
  }
  
  process.exit(0);
});

// Start server
const port = config.server.port;
app.listen(port, () => {
  logger.info(`BevAlc Intelligence Platform running on port ${port}`, {
    environment: config.server.environment,
    functionAccuracyTarget: config.accuracy.functionSelection,
    numberAccuracyTarget: config.accuracy.numbers
  });
});

module.exports = app;