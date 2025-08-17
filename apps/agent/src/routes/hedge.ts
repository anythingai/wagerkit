import { Router, Request, Response } from 'express';
import { HedgeRequest, HedgeResponse, ValidationError } from '../types';
import { ContractService } from '../services/contracts';
import { LayerZeroService } from '../services/lz';
import { X402MeteringService } from '../services/x402';
import { MockOddsService } from '../services/odds';
import { config } from '../config';
import winston from 'winston';
import Joi from 'joi';

const router = Router();

// Initialize services
const contractService = new ContractService();
const layerZeroService = new LayerZeroService();
const x402Service = new X402MeteringService();
const oddsService = new MockOddsService();

const logger = winston.createLogger({
  level: config.logLevel,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
  ),
  transports: [
    new winston.transports.Console(),
  ],
});

// Validation schema for hedge request
const hedgeRequestSchema = Joi.object({
  planId: Joi.string().required().min(1).max(100),
});

/**
 * POST /hedge
 * 
 * Executes cross-chain hedge strategy via LayerZero
 * 
 * Body:
 * - planId (string, required): The betting plan identifier to hedge
 * 
 * Response:
 * - lzMsgIdA: LayerZero message ID from Chain A
 * - txB: Transaction hash on Chain B (hedge execution)
 * - confirmTxA: Confirmation transaction hash on Chain A
 */
router.post('/', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Hedge execution request received', { 
    requestId, 
    body: req.body,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  try {
    // Validate request body
    const { error, value } = hedgeRequestSchema.validate(req.body);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        body: req.body,
        validationErrors: error.details,
      });
    }

    const { planId } = value as HedgeRequest;

    logger.info('Validated hedge request', { requestId, planId });

    // Charge for sending hedge message
    const sendHedgeCharge = await x402Service.charge('sendHedge');
    logger.debug('Charged for hedge message', { requestId, charge: sendHedgeCharge });

    // Extract market info from planId (assuming format like "plan-{marketId}-{timestamp}")
    const marketId = planId.includes('-') ? planId.split('-')[1] || planId : planId;
    
    // Get market odds and route for hedge calculation
    const odds = await oddsService.getOdds(marketId);
    const route = await oddsService.getRouteStrategy(marketId);

    logger.info('Market data retrieved for hedge', { 
      requestId, 
      planId, 
      marketId, 
      routeHedge: route.hedge,
      routeConfidence: route.confidence, 
    });

    // Prepare hedge payload
    const hedgePayload = JSON.stringify({
      planId,
      marketId,
      hedgeStrategy: route.hedge,
      odds: {
        home: odds.homeOdds,
        away: odds.awayOdds,
        draw: odds.drawOdds,
      },
      confidence: route.confidence,
      timestamp: Date.now(),
      chains: route.chains,
      action: 'execute_hedge',
    });

    logger.info('Hedge payload prepared', { 
      requestId, 
      payloadLength: hedgePayload.length,
      hedgeStrategy: route.hedge,
    });

    let lzMsgIdA: string;
    let txB: string;
    let confirmTxA: string;

    if (config.enableMockMode) {
      // Mock LayerZero cross-chain flow
      lzMsgIdA = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');

      // Simulate LayerZero message sending
      await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));
      
      txB = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');

      // Simulate Chain B hedge execution delay
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

      confirmTxA = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');

      logger.info('Mock hedge flow completed', { 
        requestId, 
        lzMsgIdA, 
        txB, 
        confirmTxA,
        note: 'Mock mode enabled',
      });

    } else {
      // Real LayerZero cross-chain execution
      
      // Step 1: Send hedge message via LayerZero from Chain A to Chain B
      const chainBEid = 40245; // Base Sepolia endpoint ID
      lzMsgIdA = await layerZeroService.sendMessage(chainBEid, hedgePayload);
      
      logger.info('LayerZero message sent from Chain A', { requestId, lzMsgIdA });

      // Step 2: Wait for message confirmation and execute hedge on Chain B
      const delivered = await layerZeroService.waitForDelivery(lzMsgIdA, 120000); // 2 minute timeout
      
      if (!delivered) {
        throw new Error('LayerZero message delivery timeout');
      }

      // Step 3: Execute hedge on Chain B (this would be triggered by the LayerZero message)
      // In practice, this would be handled by the OAppB contract automatically
      txB = await contractService.executeHedge(hedgePayload);
      
      logger.info('Hedge executed on Chain B', { requestId, txB });

      // Step 4: Send confirmation back to Chain A
      const confirmPayload = JSON.stringify({
        planId,
        hedgeTxB: txB,
        success: true,
        timestamp: Date.now(),
        action: 'confirm_hedge',
      });

      confirmTxA = await contractService.sendHedge(confirmPayload);
      
      logger.info('Hedge confirmation sent to Chain A', { requestId, confirmTxA });
    }

    // Prepare response
    const response: HedgeResponse = {
      lzMsgIdA,
      txB,
      confirmTxA,
    };

    // Log successful hedge execution
    logger.info('Hedge execution completed successfully', {
      requestId,
      planId,
      marketId,
      hedgeStrategy: route.hedge,
      lzMsgIdA,
      txB,
      confirmTxA,
      confidence: route.confidence,
    });

    res.status(200).json(response);

  } catch (error) {
    logger.error('Hedge execution failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : error,
      body: req.body,
    });

    if (error instanceof ValidationError) {
      res.status(400).json({
        error: 'Validation Error',
        message: error.message,
        code: error.code,
        context: error.context,
        requestId,
      });
    } else {
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to execute hedge strategy',
        requestId,
      });
    }
  }
});

/**
 * GET /hedge/status/:lzMsgId
 * 
 * Gets the status of a LayerZero hedge message
 */
router.get('/status/:lzMsgId', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  const { lzMsgId } = req.params;
  
  logger.info('Hedge status request received', { requestId, lzMsgId });

  try {
    if (!lzMsgId || !/^0x[a-fA-F0-9]{64}$/.test(lzMsgId)) {
      throw new ValidationError('Invalid LayerZero message ID format');
    }

    const status = await layerZeroService.getMessageStatus(lzMsgId);
    
    logger.info('Hedge status retrieved', { requestId, lzMsgId, status });

    res.status(200).json({
      lzMsgId,
      status,
      timestamp: Date.now(),
    });

  } catch (error) {
    logger.error('Hedge status request failed', {
      requestId,
      lzMsgId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    if (error instanceof ValidationError) {
      res.status(400).json({
        error: 'Validation Error',
        message: error.message,
        requestId,
      });
    } else {
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to get hedge status',
        requestId,
      });
    }
  }
});

/**
 * GET /hedge/history
 * 
 * Gets recent hedge execution history
 */
router.get('/history', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Hedge history request received', { requestId });

  try {
    // Get LayerZero message history
    const lzHistory = await layerZeroService.getMessageHistory(20);
    
    // Get x402 charges for hedge operations
    const charges = await x402Service.getChargesByAction('sendHedge');
    
    logger.info('Hedge history retrieved', { 
      requestId, 
      lzMessageCount: lzHistory.length,
      hedgeChargeCount: charges.length,
    });

    res.status(200).json({
      history: {
        layerZeroMessages: lzHistory,
        hedgeOperations: charges.length,
        recentCharges: charges.slice(-10), // Last 10 hedge charges
        summary: {
          totalMessages: lzHistory.length,
          pendingMessages: lzHistory.filter(msg => msg.status === 'pending').length,
          deliveredMessages: lzHistory.filter(msg => msg.status === 'delivered').length,
          failedMessages: lzHistory.filter(msg => msg.status === 'failed').length,
        },
      },
    });

  } catch (error) {
    logger.error('Hedge history request failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve hedge history',
      requestId,
    });
  }
});

/**
 * POST /hedge/retry/:lzMsgId
 * 
 * Retries a failed hedge message
 */
router.post('/retry/:lzMsgId', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  const { lzMsgId } = req.params;
  
  logger.info('Hedge retry request received', { requestId, lzMsgId });

  try {
    if (!lzMsgId || !/^0x[a-fA-F0-9]{64}$/.test(lzMsgId)) {
      throw new ValidationError('Invalid LayerZero message ID format');
    }

    const newMsgId = await layerZeroService.retryFailedMessage(lzMsgId);
    
    // Charge for retry operation
    const retryCharge = await x402Service.charge('sendHedge', 0.01); // Reduced fee for retry
    
    logger.info('Hedge message retried successfully', { 
      requestId, 
      originalMsgId: lzMsgId, 
      newMsgId,
      retryCharge,
    });

    res.status(200).json({
      originalMsgId: lzMsgId,
      newMsgId,
      retryCharge,
      message: 'Hedge message retry initiated successfully',
    });

  } catch (error) {
    logger.error('Hedge retry failed', {
      requestId,
      lzMsgId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    if (error instanceof ValidationError) {
      res.status(400).json({
        error: 'Validation Error',
        message: error.message,
        requestId,
      });
    } else {
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retry hedge message',
        requestId,
      });
    }
  }
});

export default router;