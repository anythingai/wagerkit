import { Router, Request, Response } from 'express';
import { PlanRequest, PlanResponse, ValidationError } from '../types';
import { MockOddsService } from '../services/odds';
import { X402MeteringService } from '../services/x402';
import winston from 'winston';
import Joi from 'joi';

const router = Router();

// Initialize services
const oddsService = new MockOddsService();
const x402Service = new X402MeteringService();

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
  ),
  transports: [
    new winston.transports.Console(),
  ],
});

// Validation schema for plan request
const planRequestSchema = Joi.object({
  marketId: Joi.string().required().min(1).max(100),
});

/**
 * GET /plan?marketId=string
 * 
 * Gets betting plan with odds, route strategy, and expected value calculation
 * for a given market ID.
 * 
 * Query Parameters:
 * - marketId (string, required): The market identifier to get odds for
 * 
 * Response:
 * - odds: Market odds data
 * - route: Optimal routing strategy
 * - estimatedEV: Expected value calculation
 */
router.get('/', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Plan request received', { 
    requestId, 
    query: req.query,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  try {
    // Validate query parameters
    const { error, value } = planRequestSchema.validate(req.query);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        query: req.query,
        validationErrors: error.details,
      });
    }

    const { marketId } = value as PlanRequest;

    // Charge for odds fetching
    const fetchOddsCharge = await x402Service.charge('fetchOdds');
    logger.debug('Charged for odds fetching', { requestId, charge: fetchOddsCharge });

    // Get market odds
    const odds = await oddsService.getOdds(marketId);
    logger.info('Market odds retrieved', { requestId, marketId, odds });

    // Charge for route computation
    const computeRouteCharge = await x402Service.charge('computeRoute');
    logger.debug('Charged for route computation', { requestId, charge: computeRouteCharge });

    // Get route strategy
    const route = await oddsService.getRouteStrategy(marketId);
    logger.info('Route strategy retrieved', { requestId, marketId, route });

    // Charge for EV calculation
    const calculateEVCharge = await x402Service.charge('calculateEV');
    logger.debug('Charged for EV calculation', { requestId, charge: calculateEVCharge });

    // Calculate expected value (using a default stake for calculation)
    const defaultStake = 100; // $100 default stake for EV calculation
    const estimatedEV = await oddsService.calculateEV(odds, defaultStake);
    logger.info('Expected value calculated', { requestId, marketId, estimatedEV, defaultStake });

    // Prepare response
    const response: PlanResponse = {
      odds,
      route,
      estimatedEV: Number((estimatedEV / defaultStake).toFixed(4)), // Return as ratio rather than absolute value
    };

    // Log successful response
    logger.info('Plan request completed successfully', {
      requestId,
      marketId,
      responseData: {
        hasOdds: !!response.odds,
        hasRoute: !!response.route,
        estimatedEV: response.estimatedEV,
      },
      charges: [fetchOddsCharge, computeRouteCharge, calculateEVCharge],
    });

    res.status(200).json(response);

  } catch (error) {
    logger.error('Plan request failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : error,
      query: req.query,
    });

    if (error instanceof ValidationError) {
      res.status(400).json({
        error: 'Validation Error',
        message: error.message,
        code: error.code,
        requestId,
      });
    } else {
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to generate betting plan',
        requestId,
      });
    }
  }
});

/**
 * GET /plan/markets
 * 
 * Gets list of available markets for betting
 */
router.get('/markets', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Markets list request received', { requestId });

  try {
    const markets = await oddsService.getAllMarkets();
    
    logger.info('Markets list retrieved', { 
      requestId, 
      marketCount: markets.length, 
    });

    res.status(200).json({
      markets: markets.map(market => ({
        marketId: market.marketId,
        homeOdds: market.homeOdds,
        awayOdds: market.awayOdds,
        drawOdds: market.drawOdds,
        source: market.source,
        timestamp: market.timestamp,
      })),
      count: markets.length,
    });

  } catch (error) {
    logger.error('Markets list request failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve markets list',
      requestId,
    });
  }
});

/**
 * GET /plan/:marketId/details
 * 
 * Gets detailed analysis for a specific market
 */
router.get('/:marketId/details', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  const { marketId } = req.params;
  
  logger.info('Market details request received', { requestId, marketId });

  try {
    // Validate market ID
    if (!marketId || marketId.length < 1 || marketId.length > 100) {
      throw new ValidationError('Invalid market ID');
    }

    // Get market data
    const odds = await oddsService.getOdds(marketId);
    const route = await oddsService.getRouteStrategy(marketId);

    // Calculate EV for different stake amounts
    const stakeAmounts = [10, 50, 100, 500, 1000];
    const evAnalysis = await Promise.all(
      stakeAmounts.map(async (stake) => {
        const ev = await oddsService.calculateEV(odds, stake);
        return {
          stake,
          expectedValue: ev,
          expectedReturn: ev + stake,
          roi: Number((ev / stake * 100).toFixed(2)),
        };
      }),
    );

    // Calculate implied probabilities
    const impliedProbabilities = {
      home: Number((1 / odds.homeOdds).toFixed(4)),
      away: Number((1 / odds.awayOdds).toFixed(4)),
      draw: odds.drawOdds ? Number((1 / odds.drawOdds).toFixed(4)) : undefined,
    };

    const totalImpliedProb = impliedProbabilities.home + impliedProbabilities.away + (impliedProbabilities.draw || 0);
    const bookmakerMargin = Number(((totalImpliedProb - 1) * 100).toFixed(2));

    logger.info('Market details analysis completed', {
      requestId,
      marketId,
      bookmakerMargin,
      routeConfidence: route.confidence,
    });

    res.status(200).json({
      marketId,
      odds,
      route,
      analysis: {
        impliedProbabilities,
        bookmakerMargin,
        totalImpliedProbability: Number(totalImpliedProb.toFixed(4)),
        evAnalysis,
        recommendation: bookmakerMargin < 5 ? 'favorable' : bookmakerMargin < 10 ? 'acceptable' : 'unfavorable',
      },
    });

  } catch (error) {
    logger.error('Market details request failed', {
      requestId,
      marketId,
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
        message: 'Failed to retrieve market details',
        requestId,
      });
    }
  }
});

export default router;