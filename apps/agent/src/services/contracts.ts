import { ethers, Contract, Provider, Wallet } from 'ethers';
import { IContractService, BetPlacedEvent, HedgeRequestedEvent, PayoutRequestedEvent, ContractError } from '../types';
import { config, getChainConfig, getContractAddress, isContractDeployed } from '../config';
import winston from 'winston';

// Import contract ABIs (extracted from the artifacts)
import { betExecutorABI, oAppAABI, payoutManagerABI, hedgeExecutorABI, oAppBABI, recipientVaultABI } from './contract-abis';

export class ContractService implements IContractService {
  private chainAProvider: Provider;
  private chainBProvider: Provider;
  private wallet: Wallet;
  private walletA: Wallet;
  private walletB: Wallet;
  private logger: winston.Logger;

  // Contract instances
  private betExecutor?: Contract;
  private oAppA?: Contract;
  private payoutManager?: Contract;
  private hedgeExecutor?: Contract;
  private oAppB?: Contract;
  private recipientVault?: Contract;

  constructor() {
    this.logger = winston.createLogger({
      level: config.logLevel,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
      transports: [
        new winston.transports.Console(),
      ],
    });

    // Initialize providers
    const chainAConfig = getChainConfig('A');
    const chainBConfig = getChainConfig('B');
    
    this.chainAProvider = new ethers.JsonRpcProvider(chainAConfig.rpcUrl);
    this.chainBProvider = new ethers.JsonRpcProvider(chainBConfig.rpcUrl);

    // Initialize wallet
    this.wallet = new ethers.Wallet(config.demoPrivateKey);
    this.walletA = this.wallet.connect(this.chainAProvider);
    this.walletB = this.wallet.connect(this.chainBProvider);

    this.initializeContracts();
  }

  private initializeContracts(): void {
    try {
      // Initialize Chain A contracts if deployed
      if (isContractDeployed('betExecutorA')) {
        this.betExecutor = new Contract(
          getContractAddress('betExecutorA'),
          betExecutorABI,
          this.walletA,
        );
      }

      if (isContractDeployed('oAppA')) {
        this.oAppA = new Contract(
          getContractAddress('oAppA'),
          oAppAABI,
          this.walletA,
        );
      }

      if (isContractDeployed('payoutManagerA')) {
        this.payoutManager = new Contract(
          getContractAddress('payoutManagerA'),
          payoutManagerABI,
          this.walletA,
        );
      }

      // Initialize Chain B contracts if deployed
      if (isContractDeployed('hedgeExecutorB')) {
        this.hedgeExecutor = new Contract(
          getContractAddress('hedgeExecutorB'),
          hedgeExecutorABI,
          this.walletB,
        );
      }

      if (isContractDeployed('oAppB')) {
        this.oAppB = new Contract(
          getContractAddress('oAppB'),
          oAppBABI,
          this.walletB,
        );
      }

      if (isContractDeployed('recipientVaultB')) {
        this.recipientVault = new Contract(
          getContractAddress('recipientVaultB'),
          recipientVaultABI,
          this.walletB,
        );
      }

      this.logger.info('Contract instances initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize contracts', { error });
      throw new ContractError('Contract initialization failed', { error });
    }
  }

  // =============================================================================
  // CHAIN A OPERATIONS
  // =============================================================================

  async placeBet(asset: string, amount: string, data: string): Promise<string> {
    if (!this.betExecutor) {
      throw new ContractError('BetExecutor contract not available');
    }

    try {
      const amountWei = ethers.parseUnits(amount, 6); // Assuming 6 decimals like USDC
      
      this.logger.info('Placing bet', { asset, amount, data });
      
      const tx = await this.betExecutor!.placeBet(asset, amountWei, data);
      await tx.wait();
      
      this.logger.info('Bet placed successfully', { txHash: tx.hash });
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to place bet', { error, asset, amount, data });
      throw new ContractError('Failed to place bet', { error, asset, amount, data });
    }
  }

  async sendHedge(payload: string): Promise<string> {
    if (!this.oAppA) {
      throw new ContractError('OAppA contract not available');
    }

    try {
      this.logger.info('Sending hedge message', { payload });
      
      const tx = await this.oAppA!.sendHedge(payload, {
        value: ethers.parseEther('0.01'), // Estimate LayerZero fees
      });
      await tx.wait();
      
      this.logger.info('Hedge message sent successfully', { txHash: tx.hash });
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to send hedge', { error, payload });
      throw new ContractError('Failed to send hedge', { error, payload });
    }
  }

  async requestPayout(to: string, amount: string, dstChain: string, token: string): Promise<string> {
    if (!this.payoutManager) {
      throw new ContractError('PayoutManager contract not available');
    }

    try {
      const amountWei = ethers.parseUnits(amount, 6);
      const dstSelector = this.getDstChainSelector(dstChain);
      
      this.logger.info('Requesting payout', { to, amount, dstChain, token });
      
      const tx = await this.payoutManager!.requestPayout(to, amountWei, dstSelector, token, {
        value: ethers.parseEther('0.005'), // Estimate CCIP fees
      });
      await tx.wait();
      
      this.logger.info('Payout requested successfully', { txHash: tx.hash });
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to request payout', { error, to, amount, dstChain, token });
      throw new ContractError('Failed to request payout', { error, to, amount, dstChain, token });
    }
  }

  // =============================================================================
  // CHAIN B OPERATIONS
  // =============================================================================

  async executeHedge(plan: string): Promise<string> {
    if (!this.hedgeExecutor) {
      throw new ContractError('HedgeExecutor contract not available');
    }

    try {
      this.logger.info('Executing hedge', { plan });
      
      const tx = await this.hedgeExecutor!.executeHedge(plan);
      await tx.wait();
      
      this.logger.info('Hedge executed successfully', { txHash: tx.hash });
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to execute hedge', { error, plan });
      throw new ContractError('Failed to execute hedge', { error, plan });
    }
  }

  async distributePayout(ref: string): Promise<void> {
    if (!this.recipientVault) {
      throw new ContractError('RecipientVault contract not available');
    }

    try {
      this.logger.info('Distributing payout', { ref });
      
      const tx = await this.recipientVault!.manualDistributePayout(ref);
      await tx.wait();
      
      this.logger.info('Payout distributed successfully', { txHash: tx.hash, ref });
    } catch (error) {
      this.logger.error('Failed to distribute payout', { error, ref });
      throw new ContractError('Failed to distribute payout', { error, ref });
    }
  }

  // =============================================================================
  // EVENT MONITORING
  // =============================================================================

  async monitorBetEvents(): Promise<void> {
    if (!this.betExecutor) {
      this.logger.warn('BetExecutor not available for event monitoring');
      return;
    }

    try {
      this.betExecutor.on('BetPlaced', (user: string, asset: string, amount: bigint, data: string, ref: string, event) => {
        const betEvent: BetPlacedEvent = { user, asset, amount, data, ref };
        this.logger.info('BetPlaced event received', { betEvent, txHash: event.transactionHash });
        this.handleBetPlacedEvent(betEvent);
      });

      this.logger.info('Started monitoring BetExecutor events');
    } catch (error) {
      this.logger.error('Failed to start bet event monitoring', { error });
      throw new ContractError('Failed to start bet event monitoring', { error });
    }
  }

  async monitorHedgeEvents(): Promise<void> {
    if (!this.oAppA) {
      this.logger.warn('OAppA not available for event monitoring');
      return;
    }

    try {
      this.oAppA.on('HedgeRequested', (msgId: string, payload: string, sender: string, event) => {
        const hedgeEvent: HedgeRequestedEvent = { msgId, payload, sender };
        this.logger.info('HedgeRequested event received', { hedgeEvent, txHash: event.transactionHash });
        this.handleHedgeRequestedEvent(hedgeEvent);
      });

      this.logger.info('Started monitoring OAppA hedge events');
    } catch (error) {
      this.logger.error('Failed to start hedge event monitoring', { error });
      throw new ContractError('Failed to start hedge event monitoring', { error });
    }
  }

  async monitorPayoutEvents(): Promise<void> {
    if (!this.payoutManager) {
      this.logger.warn('PayoutManager not available for event monitoring');
      return;
    }

    try {
      this.payoutManager.on('PayoutRequested', (to: string, amount: bigint, dstSelector: bigint, ref: string, messageId: string, event) => {
        const payoutEvent: PayoutRequestedEvent = { to, amount, dstSelector, ref, messageId };
        this.logger.info('PayoutRequested event received', { payoutEvent, txHash: event.transactionHash });
        this.handlePayoutRequestedEvent(payoutEvent);
      });

      this.logger.info('Started monitoring PayoutManager events');
    } catch (error) {
      this.logger.error('Failed to start payout event monitoring', { error });
      throw new ContractError('Failed to start payout event monitoring', { error });
    }
  }

  // =============================================================================
  // EVENT HANDLERS
  // =============================================================================

  private async handleBetPlacedEvent(event: BetPlacedEvent): Promise<void> {
    // TODO: Implement bet event handling logic
    // This could trigger hedge planning and execution
    this.logger.info('Processing BetPlaced event', { event });
  }

  private async handleHedgeRequestedEvent(event: HedgeRequestedEvent): Promise<void> {
    // TODO: Implement hedge request handling logic
    // This could trigger cross-chain hedge execution
    this.logger.info('Processing HedgeRequested event', { event });
  }

  private async handlePayoutRequestedEvent(event: PayoutRequestedEvent): Promise<void> {
    // TODO: Implement payout request handling logic  
    // This could trigger cross-chain payout distribution
    this.logger.info('Processing PayoutRequested event', { event });
  }

  // =============================================================================
  // UTILITY METHODS
  // =============================================================================

  private getDstChainSelector(dstChain: string): bigint {
    // Map chain names to CCIP chain selectors
    const chainSelectors: Record<string, string> = {
      'A': config.networks.chainA.ccipChainSelector || '0',
      'B': config.networks.chainB.ccipChainSelector || '0',
    };

    const selector = chainSelectors[dstChain];
    if (!selector || selector === '0') {
      throw new ContractError(`Invalid destination chain: ${dstChain}`);
    }

    return BigInt(selector);
  }

  async getWalletAddress(): Promise<string> {
    return this.wallet.address;
  }

  async getChainABalance(tokenAddress?: string): Promise<string> {
    if (tokenAddress) {
      // Get ERC20 token balance
      const tokenContract = new Contract(
        tokenAddress,
        ['function balanceOf(address) view returns (uint256)'],
        this.chainAProvider,
      );
      const balance = await tokenContract.balanceOf!(this.wallet.address);
      return ethers.formatUnits(balance, 6);
    } else {
      // Get native ETH balance
      const balance = await this.chainAProvider.getBalance(this.wallet.address);
      return ethers.formatEther(balance);
    }
  }

  async getChainBBalance(tokenAddress?: string): Promise<string> {
    if (tokenAddress) {
      // Get ERC20 token balance
      const tokenContract = new Contract(
        tokenAddress,
        ['function balanceOf(address) view returns (uint256)'],
        this.chainBProvider,
      );
      const balance = await tokenContract.balanceOf!(this.wallet.address);
      return ethers.formatUnits(balance, 6);
    } else {
      // Get native ETH balance
      const balance = await this.chainBProvider.getBalance(this.wallet.address);
      return ethers.formatEther(balance);
    }
  }

  // Health check method
  async healthCheck(): Promise<boolean> {
    try {
      // Check RPC connectivity
      await Promise.all([
        this.chainAProvider.getBlockNumber(),
        this.chainBProvider.getBlockNumber(),
      ]);
      
      return true;
    } catch (error) {
      this.logger.error('Health check failed', { error });
      return false;
    }
  }
}