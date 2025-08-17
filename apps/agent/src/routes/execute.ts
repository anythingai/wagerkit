import { Router, Request, Response } from 'express';
import { ExecuteRequest, ExecuteResponse, ValidationError } from '../types';
import { ContractService } from '../services/contracts';
import { CDPWalletService } from '../services/wallet';
import { X402MeteringService } from '../services/x402';
import { MockOddsService } from '../services/odds';
import { config } from '../config';
import winston from 'winston';
import Joi from 'joi';
import { ethers } from 'ethers';

const router = Router();

// Initialize services
const contractService = new ContractService();
const walletService = new CDPWalletService();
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

// Validation schema for execute request
const executeRequestSchema = Joi.object({
  marketId: Joi.string().required().min(1).max(100),
  stake: Joi.string().required().pattern(/^\d+(\.\d+)?$/).custom((value, helpers) => {
    const numValue = parseFloat(value);
    if (numValue <= 0) {
      return helpers.error('any.invalid');
    }
    if (numValue > 10000) { // Max $10k stake
      return helpers.error('any.invalid');
    }
    return value;
  }),
});

/**
 * POST /execute
 * 
 * Executes a betting transaction on-chain with x402 metering
 * 
 * Body:
 * - marketId (string, required): The market identifier
 * - stake (string, required): Stake amount in USD (e.g., "25.50")
 * 
 * Response:
 * - x402: Array of charges applied for this operation
 * - txA: Transaction hash on Chain A
 */
router.post('/', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Execute bet request received', { 
    requestId, 
    body: req.body,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  try {
    // Validate request body
    const { error, value } = executeRequestSchema.validate(req.body);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        body: req.body,
        validationErrors: error.details,
      });
    }

    const { marketId, stake } = value as ExecuteRequest;
    const stakeAmount = parseFloat(stake);

    logger.info('Validated execute request', { requestId, marketId, stakeAmount });

    // Track x402 charges
    const x402Charges = [];

    // Charge for fetching odds
    const fetchOddsCharge = await x402Service.charge('fetchOdds');
    x402Charges.push(fetchOddsCharge);
    logger.debug('Charged for fetching odds', { requestId, charge: fetchOddsCharge });

    // Get market odds for validation
    const odds = await oddsService.getOdds(marketId);
    logger.info('Market odds retrieved for execution', { requestId, marketId, odds });

    // Charge for route computation
    const computeRouteCharge = await x402Service.charge('computeRoute');
    x402Charges.push(computeRouteCharge);
    logger.debug('Charged for route computation', { requestId, charge: computeRouteCharge });

    // Get route strategy
    const route = await oddsService.getRouteStrategy(marketId);
    logger.info('Route strategy retrieved for execution', { requestId, marketId, route });

    // Charge for bet execution
    const executeBetCharge = await x402Service.charge('executeBet');
    x402Charges.push(executeBetCharge);
    logger.debug('Charged for bet execution', { requestId, charge: executeBetCharge });

    // Prepare bet data
    const betData = JSON.stringify({
      marketId,
      stake: stakeAmount,
      odds: {
        home: odds.homeOdds,
        away: odds.awayOdds,
        draw: odds.drawOdds,
      },
      route: route.hedge,
      timestamp: Date.now(),
      source: 'agent-api',
    });

    logger.info('Bet data prepared', { requestId, betDataLength: betData.length });

    // Check wallet balance
    const walletAddress = await walletService.getAddress();
    const usdcBalance = await walletService.getBalance('USDC');
    const ethBalance = await walletService.getBalance('ETH');

    logger.info('Wallet balances checked', {
      requestId,
      walletAddress,
      usdcBalance,
      ethBalance,
    });

    // Validate sufficient balance (assuming USDC for betting)
    const usdcBalanceNum = parseFloat(usdcBalance);
    if (usdcBalanceNum < stakeAmount) {
      throw new ValidationError('Insufficient USDC balance for stake amount', {
        requested: stakeAmount,
        available: usdcBalanceNum,
        token: 'USDC',
      });
    }

    // Validate sufficient ETH for gas
    const ethBalanceNum = parseFloat(ethBalance);
    if (ethBalanceNum < 0.01) { // Minimum 0.01 ETH for gas
      throw new ValidationError('Insufficient ETH balance for transaction fees', {
        available: ethBalanceNum,
        minimum: 0.01,
        token: 'ETH',
      });
    }

    // Execute bet on-chain
    let txA: string;
    
    if (config.enableMockMode) {
      // Mock transaction for MVP
      txA = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');
      
      logger.info('Mock bet transaction created', { requestId, txA, note: 'Mock mode enabled' });
      
      // Simulate transaction delay
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
      
    } else {
      // Real transaction execution
      const mockTokenAddress = config.contracts.mockTokenA;
      const stakeWei = ethers.parseUnits(stake, 6); // Assuming 6 decimals for USDC-like token
      
      txA = await contractService.placeBet(
        mockTokenAddress,
        stakeWei.toString(),
        betData,
      );
      
      logger.info('Real bet transaction executed', { requestId, txA });
    }

    // Prepare response
    const response: ExecuteResponse = {
      x402: x402Charges,
      txA,
    };

    // Log successful execution
    logger.info('Bet execution completed successfully', {
      requestId,
      marketId,
      stakeAmount,
      txA,
      totalCharges: x402Charges.reduce((sum, charge) => sum + charge.amountUsd, 0),
      chargeCount: x402Charges.length,
    });

    res.status(200).json(response);

  } catch (error) {
    logger.error('Bet execution failed', {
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
        message: 'Failed to execute bet',
        requestId,
      });
    }
  }
});

/**
 * POST /execute/estimate
 * 
 * Estimates costs and gas for bet execution without actually executing
 */
router.post('/estimate', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Execute estimate request received', { requestId, body: req.body });

  try {
    // Validate request body
    const { error, value } = executeRequestSchema.validate(req.body);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        body: req.body,
        validationErrors: error.details,
      });
    }

    const { marketId, stake } = value as ExecuteRequest;
    const stakeAmount = parseFloat(stake);

    // Estimate x402 charges
    const estimatedCharges = [
      { action: 'fetchOdds', amountUsd: await x402Service.getActionPrice('fetchOdds') },
      { action: 'computeRoute', amountUsd: await x402Service.getActionPrice('computeRoute') },
      { action: 'executeBet', amountUsd: await x402Service.getActionPrice('executeBet') },
    ];

    // Estimate gas costs
    const estimatedGasCost = ethers.parseEther('0.005'); // Mock gas estimate

    // Get wallet balances for validation
    const walletAddress = await walletService.getAddress();
    const usdcBalance = await walletService.getBalance('USDC');
    const ethBalance = await walletService.getBalance('ETH');

    const totalX402Cost = estimatedCharges.reduce((sum, charge) => sum + charge.amountUsd, 0);
    const hasSufficientUSDC = parseFloat(usdcBalance) >= stakeAmount;
    const hasSufficientETH = parseFloat(ethBalance) >= parseFloat(ethers.formatEther(estimatedGasCost));

    logger.info('Execute estimation completed', {
      requestId,
      marketId,
      stakeAmount,
      totalX402Cost,
      estimatedGas: ethers.formatEther(estimatedGasCost),
      hasSufficientUSDC,
      hasSufficientETH,
    });

    res.status(200).json({
      marketId,
      stakeAmount,
      estimation: {
        x402Charges: estimatedCharges,
        totalX402Cost,
        estimatedGasCost: ethers.formatEther(estimatedGasCost),
        totalCostUSD: totalX402Cost + parseFloat(ethers.formatEther(estimatedGasCost)) * 2000, // Assume ETH = $2000
      },
      validation: {
        walletAddress,
        balances: {
          usdc: usdcBalance,
          eth: ethBalance,
        },
        sufficientBalance: hasSufficientUSDC && hasSufficientETH,
        warnings: [
          ...(hasSufficientUSDC ? [] : ['Insufficient USDC balance for stake']),
          ...(hasSufficientETH ? [] : ['Insufficient ETH balance for gas']),
        ],
      },
    });

  } catch (error) {
    logger.error('Execute estimation failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
      body: req.body,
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
        message: 'Failed to estimate execution costs',
        requestId,
      });
    }
  }
});

/**
 * GET /execute/history
 * 
 * Gets recent bet execution history
 */
router.get('/history', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Execute history request received', { requestId });

  try {
    // Get x402 charges history as a proxy for bet history
    const charges = await x402Service.getLedger();
    const executionCharges = charges.filter(charge => charge.action === 'executeBet');
    
    // Get summary by action
    const summary = await x402Service.getChargesSummary();
    
    logger.info('Execute history retrieved', { 
      requestId, 
      totalCharges: charges.length,
      executionCount: executionCharges.length,
    });

    res.status(200).json({
      history: {
        totalOperations: charges.length,
        executedBets: executionCharges.length,
        summary,
        recentExecutions: executionCharges.slice(-10), // Last 10 executions
      },
    });

  } catch (error) {
    logger.error('Execute history request failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve execution history',
      requestId,
    });
  }
});

export default router;