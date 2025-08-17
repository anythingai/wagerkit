import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import winston from 'winston';
import { config } from './config';
import { AgentError, ValidationError, ContractError, WalletError } from './types';

// Import route modules
import planRoutes from './routes/plan';
import executeRoutes from './routes/execute';
import hedgeRoutes from './routes/hedge';
import payoutRoutes from './routes/payout';

// Import services for health checks
import { ContractService } from './services/contracts';
import { CDPWalletService } from './services/wallet';
import { X402MeteringService } from './services/x402';
import { LayerZeroService } from './services/lz';
import { CCIPService } from './services/ccip';
import { MockOddsService } from './services/odds';

const app = express();
const PORT = config.port || 3000;

// Initialize logger
const logger = winston.createLogger({
  level: config.logLevel,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
  defaultMeta: { service: 'agent-service' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
    new winston.transports.File({ 
      filename: 'logs/error.log', 
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({ 
      filename: 'logs/combined.log',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Initialize services for health checks
const contractService = new ContractService();
const walletService = new CDPWalletService();
const x402Service = new X402MeteringService();
const lzService = new LayerZeroService();
const ccipService = new CCIPService();
const oddsService = new MockOddsService();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));

// CORS configuration
app.use(cors({
  origin: config.enableMockMode ? '*' : [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://wagerkit.xyz',
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-402-charge', 'x-request-id'],
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.enableMockMode ? 1000 : 100, // Limit each IP to 100 requests per windowMs
  message: {
    error: 'Too Many Requests',
    message: 'Too many requests from this IP, please try again later.',
    retryAfter: '15 minutes',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestId = Math.random().toString(36).substring(7);
  req.headers['x-request-id'] = requestId;
  
  logger.info('Incoming request', {
    requestId,
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentLength: req.get('Content-Length'),
  });
  
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      requestId,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length'),
    });
  });
  
  next();
});

// Health check endpoint
app.get('/api/health', async (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] || Math.random().toString(36).substring(7);
  
  logger.info('Health check requested', { requestId });
  
  try {
    // Check all service health
    const healthChecks = await Promise.allSettled([
      contractService.healthCheck(),
      walletService.healthCheck(),
      x402Service.healthCheck(),
      lzService.healthCheck(),
      ccipService.healthCheck(),
      oddsService.healthCheck(),
    ]);

    const services = [
      'contracts',
      'wallet', 
      'x402',
      'layerzero',
      'ccip',
      'odds',
    ];

    const healthStatus = healthChecks.map((result, index) => ({
      service: services[index],
      status: result.status === 'fulfilled' ? 'healthy' : 'unhealthy',
      error: result.status === 'rejected' ? result.reason?.message : null,
    }));

    const allHealthy = healthStatus.every(service => service.status === 'healthy');
    const overallStatus = allHealthy ? 'healthy' : 'degraded';

    const response = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: config.enableMockMode ? 'mock' : 'production',
      services: healthStatus,
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
        platform: process.platform,
      },
    };

    logger.info('Health check completed', { 
      requestId, 
      overallStatus,
      healthyServices: healthStatus.filter(s => s.status === 'healthy').length,
      totalServices: healthStatus.length,
    });

    res.status(allHealthy ? 200 : 503).json(response);
    
  } catch (error) {
    logger.error('Health check failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : error,
    });

    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check system failure',
    });
  }
});

// API info endpoint
app.get('/api/info', (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] || Math.random().toString(36).substring(7);
  
  logger.info('API info requested', { requestId });
  
  res.json({
    name: 'WagerKit Omnichain Betting Agent',
    version: '1.0.0',
    description: 'Backend agent service for omnichain betting operations',
    environment: config.enableMockMode ? 'mock' : 'production',
    endpoints: [
      'GET /api/health - Service health status',
      'GET /api/info - API information',
      'GET /api/plan - Get betting plans with odds',
      'GET /api/plan/markets - List available markets',
      'GET /api/plan/:marketId/details - Get market details',
      'POST /api/execute - Execute betting strategy',
      'GET /api/execute/estimate - Estimate execution costs',
      'GET /api/execute/history - Get execution history',
      'POST /api/hedge - Execute hedge strategy',
      'GET /api/hedge/status/:lzMessageId - Get hedge status',
      'POST /api/hedge/estimate - Estimate hedge costs',
      'GET /api/hedge/history - Get hedge history',
      'POST /api/payout - Execute cross-chain payout',
      'GET /api/payout/status/:ccipMessageId - Get payout status',
      'POST /api/payout/estimate - Estimate payout costs',
      'GET /api/payout/history - Get payout history',
    ],
    chains: {
      chainA: config.networks.chainA.name,
      chainB: config.networks.chainB.name,
    },
    protocols: ['LayerZero V2', 'Chainlink CCIP', 'Coinbase CDP', 'x402'],
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/plan', planRoutes);
app.use('/api/execute', executeRoutes);
app.use('/api/hedge', hedgeRoutes);
app.use('/api/payout', payoutRoutes);

// Root endpoint
app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'WagerKit Omnichain Betting Agent Service',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    docs: '/api/info',
  });
});

// 404 handler
app.use('*', (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] || Math.random().toString(36).substring(7);
  
  logger.warn('Route not found', {
    requestId,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
  });
  
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
    availableEndpoints: '/api/info',
  });
});

// Global error handler
app.use((error: Error, req: Request, res: Response, _next: NextFunction) => {
  const requestId = req.headers['x-request-id'] || Math.random().toString(36).substring(7);
  
  logger.error('Unhandled error', {
    requestId,
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
    method: req.method,
    url: req.url,
    body: req.body,
    ip: req.ip,
  });

  // Handle specific error types
  if (error instanceof ValidationError) {
    res.status(400).json({
      error: 'Validation Error',
      message: error.message,
      code: error.code,
      context: error.context,
      requestId,
      timestamp: new Date().toISOString(),
    });
  } else if (error instanceof ContractError) {
    res.status(502).json({
      error: 'Contract Error',
      message: error.message,
      code: error.code,
      context: error.context,
      requestId,
      timestamp: new Date().toISOString(),
    });
  } else if (error instanceof WalletError) {
    res.status(502).json({
      error: 'Wallet Error',
      message: error.message,
      code: error.code,
      context: error.context,
      requestId,
      timestamp: new Date().toISOString(),
    });
  } else if (error instanceof AgentError) {
    res.status(500).json({
      error: 'Agent Error',
      message: error.message,
      code: error.code,
      context: error.context,
      requestId,
      timestamp: new Date().toISOString(),
    });
  } else {
    // Generic error
    res.status(500).json({
      error: 'Internal Server Error',
      message: config.enableMockMode ? error.message : 'An unexpected error occurred',
      requestId,
      timestamp: new Date().toISOString(),
    });
  }
});

// Server startup
let server: any; // eslint-disable-line @typescript-eslint/no-explicit-any

const startServer = async () => {
  try {
    // Validate configuration
    logger.info('Validating configuration...');
    
    if (!config.networks.chainA.rpcUrl || !config.networks.chainB.rpcUrl) {
      throw new Error('RPC URLs not configured properly');
    }

    if (config.contracts.betExecutorA === '0x0000000000000000000000000000000000000000') {
      logger.warn('Using placeholder contract addresses - ensure contracts are deployed');
    }

    // Initialize services
    logger.info('Initializing services...');
    
    await Promise.all([
      contractService.healthCheck(),
      walletService.healthCheck(),
      x402Service.healthCheck(),
      lzService.healthCheck(),
      ccipService.healthCheck(),
      oddsService.healthCheck(),
    ]);

    logger.info('All services initialized successfully');

    // Start server
    server = app.listen(PORT, () => {
      logger.info('Server started successfully', {
        port: PORT,
        environment: config.enableMockMode ? 'mock' : 'production',
        nodeVersion: process.version,
        timestamp: new Date().toISOString(),
      });

      logger.info('Available endpoints:', {
        health: `http://localhost:${PORT}/api/health`,
        info: `http://localhost:${PORT}/api/info`,
        plan: `http://localhost:${PORT}/api/plan`,
        execute: `http://localhost:${PORT}/api/execute`,
        hedge: `http://localhost:${PORT}/api/hedge`,
        payout: `http://localhost:${PORT}/api/payout`,
      });
    });

    // Handle server errors
    server.on('error', (error: Error & { syscall?: string; code?: string }) => {
      if (error.syscall !== 'listen') {
        throw error;
      }

      switch (error.code) {
        case 'EACCES':
          logger.error(`Port ${PORT} requires elevated privileges`);
          process.exit(1);
          break;
        case 'EADDRINUSE':
          logger.error(`Port ${PORT} is already in use`);
          process.exit(1);
          break;
        default:
          throw error;
      }
    });

  } catch (error) {
    logger.error('Failed to start server', {
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : error,
    });
    process.exit(1);
  }
};

// Graceful shutdown handling
const gracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  if (server) {
    server.close((err: Error) => {
      if (err) {
        logger.error('Error during server shutdown', { error: err.message });
        process.exit(1);
      }
      
      logger.info('Server closed successfully');
      process.exit(0);
    });

    // Force close after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception', {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  logger.error('Unhandled Rejection', {
    reason: reason instanceof Error ? {
      name: reason.name,
      message: reason.message,
      stack: reason.stack,
    } : reason,
    promise: promise.toString(),
  });
  process.exit(1);
});

// Start the server
startServer();

export default app;