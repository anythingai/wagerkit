import { Router, Request, Response } from 'express';
import { PayoutRequest, PayoutResponse, ValidationError } from '../types';
import { ContractService } from '../services/contracts';
import { CCIPService } from '../services/ccip';
import { X402MeteringService } from '../services/x402';
import { CDPWalletService } from '../services/wallet';
import { config } from '../config';
import winston from 'winston';
import Joi from 'joi';
import { ethers } from 'ethers';

const router = Router();

// Initialize services
const contractService = new ContractService();
const ccipService = new CCIPService();
const x402Service = new X402MeteringService();
const walletService = new CDPWalletService();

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

// Validation schema for payout request
const payoutRequestSchema = Joi.object({
  to: Joi.string().required().pattern(/^0x[a-fA-F0-9]{40}$/, 'Ethereum address'),
  amount: Joi.string().required().pattern(/^\d+(\.\d+)?$/).custom((value, helpers) => {
    const numValue = parseFloat(value);
    if (numValue <= 0) {
      return helpers.error('any.invalid');
    }
    if (numValue > 100000) { // Max $100k payout
      return helpers.error('any.invalid');
    }
    return value;
  }),
  dstChain: Joi.string().required().valid('A', 'B', 'sepolia', 'base-sepolia'),
});

/**
 * POST /payout
 * 
 * Initiates cross-chain payout via CCIP
 * 
 * Body:
 * - to (string, required): Recipient Ethereum address (0x...)
 * - amount (string, required): Payout amount in USD (e.g., "150.75")
 * - dstChain (string, required): Destination chain ('A', 'B', 'sepolia', 'base-sepolia')
 * 
 * Response:
 * - ccipTxA: CCIP transaction hash on source chain (Chain A)
 * - ccipRxB: CCIP receipt/delivery hash on destination chain
 */
router.post('/', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Payout request received', { 
    requestId, 
    body: req.body,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  try {
    // Validate request body
    const { error, value } = payoutRequestSchema.validate(req.body);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        body: req.body,
        validationErrors: error.details,
      });
    }

    const { to, amount, dstChain } = value as PayoutRequest;
    const payoutAmount = parseFloat(amount);

    logger.info('Validated payout request', { requestId, to, payoutAmount, dstChain });

    // Charge for payout request
    const payoutCharge = await x402Service.charge('requestPayout');
    logger.debug('Charged for payout request', { requestId, charge: payoutCharge });

    // Validate recipient address checksum
    if (!ethers.isAddress(to)) {
      throw new ValidationError('Invalid recipient address', { to });
    }

    // Check wallet balance for payout
    const walletAddress = await walletService.getAddress();
    const usdcBalance = await walletService.getBalance('USDC');
    const ethBalance = await walletService.getBalance('ETH');

    logger.info('Wallet balances checked for payout', {
      requestId,
      walletAddress,
      usdcBalance,
      ethBalance,
      payoutAmount,
    });

    // Validate sufficient balance
    const usdcBalanceNum = parseFloat(usdcBalance);
    if (usdcBalanceNum < payoutAmount) {
      throw new ValidationError('Insufficient balance for payout amount', {
        requested: payoutAmount,
        available: usdcBalanceNum,
        token: 'USDC',
      });
    }

    // Validate sufficient ETH for CCIP fees
    const ethBalanceNum = parseFloat(ethBalance);
    const estimatedCCIPFee = await ccipService.estimateFees(dstChain, to, JSON.stringify({ 
      amount: payoutAmount, 
      token: 'USDC', 
    }));
    const estimatedFeeEth = parseFloat(ethers.formatEther(estimatedCCIPFee));

    if (ethBalanceNum < estimatedFeeEth * 1.2) { // 20% buffer for fee fluctuations
      throw new ValidationError('Insufficient ETH balance for CCIP fees', {
        available: ethBalanceNum,
        required: estimatedFeeEth,
        token: 'ETH',
      });
    }

    // Prepare payout data
    const payoutData = JSON.stringify({
      recipient: to,
      amount: payoutAmount,
      token: 'USDC',
      sourceChain: 'A',
      destinationChain: dstChain,
      timestamp: Date.now(),
      requestId,
      action: 'cross_chain_payout',
    });

    logger.info('Payout data prepared', { 
      requestId, 
      payoutDataLength: payoutData.length,
      estimatedFeeEth,
    });

    let ccipTxA: string;
    let ccipRxB: string;

    if (config.enableMockMode) {
      // Mock CCIP cross-chain flow
      ccipTxA = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');

      // Simulate CCIP processing delay
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
      
      ccipRxB = '0x' + Array.from({ length: 64 }, () => 
        Math.floor(Math.random() * 16).toString(16),
      ).join('');

      // Simulate destination chain processing
      await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));

      logger.info('Mock CCIP payout flow completed', { 
        requestId, 
        ccipTxA, 
        ccipRxB,
        note: 'Mock mode enabled',
      });

    } else {
      // Real CCIP cross-chain execution
      
      // Step 1: Request payout via PayoutManager contract on Chain A
      const mockTokenAddress = config.contracts.mockTokenA;
      ccipTxA = await contractService.requestPayout(to, amount, dstChain, mockTokenAddress);
      
      logger.info('CCIP payout requested on Chain A', { requestId, ccipTxA });

      // Step 2: Send CCIP message with token transfer
      const ccipMessageId = await ccipService.sendTokens(dstChain, to, 'USDC', amount);
      
      logger.info('CCIP message sent for payout', { requestId, ccipMessageId });

      // Step 3: Wait for CCIP delivery confirmation
      const delivered = await ccipService.waitForDelivery(ccipMessageId, 300000); // 5 minute timeout
      
      if (!delivered) {
        throw new Error('CCIP payout delivery timeout');
      }

      // Step 4: Get delivery receipt (in practice, this would be the transaction hash on destination chain)
      const tokenTransferStatus = await ccipService.getTokenTransferStatus(ccipMessageId);
      ccipRxB = ccipMessageId; // Use message ID as receipt reference
      
      logger.info('CCIP payout delivered to destination', { 
        requestId, 
        ccipRxB, 
        tokenTransferStatus, 
      });
    }

    // Prepare response
    const response: PayoutResponse = {
      ccipTxA,
      ccipRxB,
    };

    // Log successful payout execution
    logger.info('Payout execution completed successfully', {
      requestId,
      to,
      payoutAmount,
      dstChain,
      ccipTxA,
      ccipRxB,
      estimatedFeeEth,
    });

    res.status(200).json(response);

  } catch (error) {
    logger.error('Payout execution failed', {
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
        message: 'Failed to execute payout',
        requestId,
      });
    }
  }
});

/**
 * GET /payout/status/:ccipMessageId
 * 
 * Gets the status of a CCIP payout message
 */
router.get('/status/:ccipMessageId', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  const { ccipMessageId } = req.params;
  
  logger.info('Payout status request received', { requestId, ccipMessageId });

  try {
    if (!ccipMessageId || !/^0x[a-fA-F0-9]{64}$/.test(ccipMessageId)) {
      throw new ValidationError('Invalid CCIP message ID format');
    }

    const status = await ccipService.getMessageStatus(ccipMessageId);
    const tokenStatus = await ccipService.getTokenTransferStatus(ccipMessageId);
    
    logger.info('Payout status retrieved', { 
      requestId, 
      ccipMessageId, 
      status, 
      tokenDelivered: tokenStatus.delivered, 
    });

    res.status(200).json({
      ccipMessageId,
      status,
      tokenTransfer: tokenStatus,
      timestamp: Date.now(),
    });

  } catch (error) {
    logger.error('Payout status request failed', {
      requestId,
      ccipMessageId,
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
        message: 'Failed to get payout status',
        requestId,
      });
    }
  }
});

/**
 * POST /payout/estimate
 * 
 * Estimates costs for payout execution without actually executing
 */
router.post('/estimate', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Payout estimate request received', { requestId, body: req.body });

  try {
    // Validate request body
    const { error, value } = payoutRequestSchema.validate(req.body);
    if (error) {
      throw new ValidationError(`Invalid request parameters: ${error.details[0]?.message}`, {
        body: req.body,
        validationErrors: error.details,
      });
    }

    const { to, amount, dstChain } = value as PayoutRequest;
    const payoutAmount = parseFloat(amount);

    // Estimate CCIP fees
    const payoutData = JSON.stringify({ amount: payoutAmount, token: 'USDC' });
    const estimatedCCIPFee = await ccipService.estimateFees(dstChain, to, payoutData);

    // Estimate x402 charges
    const x402Cost = await x402Service.getActionPrice('requestPayout');

    // Get wallet balances for validation
    const walletAddress = await walletService.getAddress();
    const usdcBalance = await walletService.getBalance('USDC');
    const ethBalance = await walletService.getBalance('ETH');

    const estimatedFeeEth = parseFloat(ethers.formatEther(estimatedCCIPFee));
    const hasSufficientUSDC = parseFloat(usdcBalance) >= payoutAmount;
    const hasSufficientETH = parseFloat(ethBalance) >= estimatedFeeEth * 1.2; // 20% buffer

    logger.info('Payout estimation completed', {
      requestId,
      to,
      payoutAmount,
      dstChain,
      estimatedFeeEth,
      x402Cost,
      hasSufficientUSDC,
      hasSufficientETH,
    });

    res.status(200).json({
      to,
      amount: payoutAmount,
      dstChain,
      estimation: {
        ccipFeeEth: estimatedFeeEth,
        ccipFeeUsd: estimatedFeeEth * 2000, // Assume ETH = $2000
        x402Cost,
        totalCostUsd: (estimatedFeeEth * 2000) + x402Cost,
      },
      validation: {
        walletAddress,
        balances: {
          usdc: usdcBalance,
          eth: ethBalance,
        },
        sufficientBalance: hasSufficientUSDC && hasSufficientETH,
        warnings: [
          ...(hasSufficientUSDC ? [] : ['Insufficient USDC balance for payout']),
          ...(hasSufficientETH ? [] : ['Insufficient ETH balance for CCIP fees']),
        ],
      },
    });

  } catch (error) {
    logger.error('Payout estimation failed', {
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
        message: 'Failed to estimate payout costs',
        requestId,
      });
    }
  }
});

/**
 * GET /payout/history
 * 
 * Gets recent payout execution history
 */
router.get('/history', async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substring(7);
  
  logger.info('Payout history request received', { requestId });

  try {
    // Get CCIP message history
    const ccipHistory = await ccipService.getMessageHistory(20);
    
    // Get x402 charges for payout operations
    const charges = await x402Service.getChargesByAction('requestPayout');
    
    logger.info('Payout history retrieved', { 
      requestId, 
      ccipMessageCount: ccipHistory.length,
      payoutChargeCount: charges.length,
    });

    res.status(200).json({
      history: {
        ccipMessages: ccipHistory,
        payoutOperations: charges.length,
        recentCharges: charges.slice(-10), // Last 10 payout charges
        summary: {
          totalMessages: ccipHistory.length,
          pendingMessages: ccipHistory.filter(msg => msg.status === 'pending').length,
          deliveredMessages: ccipHistory.filter(msg => msg.status === 'delivered').length,
          failedMessages: ccipHistory.filter(msg => msg.status === 'failed').length,
        },
      },
    });

  } catch (error) {
    logger.error('Payout history request failed', {
      requestId,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
      } : error,
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve payout history',
      requestId,
    });
  }
});

export default router;