/**
 * Configuration Management
 * 
 * Centralized configuration for the BevAlc Intelligence Platform.
 * Validates required settings and provides defaults.
 */

require('dotenv').config();

const config = {
  // Server configuration
  server: {
    port: parseInt(process.env.PORT) || 3001,
    environment: process.env.NODE_ENV || 'development',
    corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000']
  },

  // Database configuration
  database: {
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'botella_db',
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.NODE_ENV === 'production'
  },

  // AI/LLM configuration
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.AI_MODEL || 'claude-sonnet-4-20250514',
    maxTokens: parseInt(process.env.AI_MAX_TOKENS) || 4096,
    temperature: parseFloat(process.env.AI_TEMPERATURE) || 0.1
  },

  // Accuracy targets (from business plan)
  accuracy: {
    functionSelection: parseFloat(process.env.FUNCTION_SELECTION_ACCURACY) || 0.95,
    numbers: parseFloat(process.env.NUMBER_ACCURACY) || 1.0, // 100% number accuracy
    router: parseFloat(process.env.ROUTER_ACCURACY) || 0.95
  },

  // Security
  security: {
    jwtSecret: process.env.JWT_SECRET,
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info'
  }
};

// Validate required configuration
function validateConfig() {
  const required = [
    'DATABASE_URL',
    'ANTHROPIC_API_KEY',
    'JWT_SECRET'
  ];

  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Validate API key format
  if (config.anthropic.apiKey && !config.anthropic.apiKey.startsWith('sk-ant-')) {
    console.warn('Anthropic API key may be invalid (should start with sk-ant-)');
  }

  // Validate accuracy targets
  if (config.accuracy.numbers < 1.0) {
    throw new Error('Number accuracy must be 100% (1.0) - this is non-negotiable');
  }

  return true;
}

// Only validate in non-test environments
if (process.env.NODE_ENV !== 'test') {
  validateConfig();
}

module.exports = config;