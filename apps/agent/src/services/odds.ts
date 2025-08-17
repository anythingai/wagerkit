import { IOddsService, MarketOdds, RouteStrategy } from '../types';
import winston from 'winston';

export class MockOddsService implements IOddsService {
  private logger: winston.Logger;
  private mockOdds: Map<string, MarketOdds>;
  private mockRoutes: Map<string, RouteStrategy>;

  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
      transports: [
        new winston.transports.Console(),
      ],
    });

    this.mockOdds = new Map();
    this.mockRoutes = new Map();
    this.initializeMockData();
  }

  private initializeMockData(): void {
    // Initialize some mock betting markets with realistic odds
    const markets = [
      {
        marketId: 'match-001',
        homeOdds: 2.1,
        awayOdds: 3.4,
        drawOdds: 3.2,
        timestamp: Date.now(),
        source: 'MockOddsProvider',
      },
      {
        marketId: 'match-002', 
        homeOdds: 1.8,
        awayOdds: 4.2,
        drawOdds: 3.6,
        timestamp: Date.now(),
        source: 'MockOddsProvider',
      },
      {
        marketId: 'match-003',
        homeOdds: 2.5,
        awayOdds: 2.8,
        drawOdds: 3.1,
        timestamp: Date.now(),
        source: 'MockOddsProvider',
      },
      {
        marketId: 'btc-price-up',
        homeOdds: 1.9, // BTC price goes up
        awayOdds: 2.0, // BTC price goes down
        timestamp: Date.now(),
        source: 'MockOddsProvider',
      },
      {
        marketId: 'eth-outperform-btc',
        homeOdds: 2.2, // ETH outperforms BTC
        awayOdds: 1.7, // BTC outperforms ETH
        timestamp: Date.now(),
        source: 'MockOddsProvider',
      },
    ];

    // Store mock odds
    markets.forEach(market => {
      this.mockOdds.set(market.marketId, market);
    });

    // Initialize mock routing strategies
    const routes = [
      {
        marketId: 'match-001',
        route: {
          chains: ['A', 'B'],
          hedge: 'market-hedge-001',
          confidence: 0.85,
        },
      },
      {
        marketId: 'match-002',
        route: {
          chains: ['A', 'B'],
          hedge: 'market-hedge-002', 
          confidence: 0.78,
        },
      },
      {
        marketId: 'match-003',
        route: {
          chains: ['A', 'B'],
          hedge: 'arbitrage-003',
          confidence: 0.92,
        },
      },
      {
        marketId: 'btc-price-up',
        route: {
          chains: ['A', 'B'],
          hedge: 'crypto-hedge-001',
          confidence: 0.75,
        },
      },
      {
        marketId: 'eth-outperform-btc',
        route: {
          chains: ['A', 'B'], 
          hedge: 'crypto-arb-001',
          confidence: 0.88,
        },
      },
    ];

    routes.forEach(({ marketId, route }) => {
      this.mockRoutes.set(marketId, route);
    });

    this.logger.info('Mock odds and routes initialized', {
      oddsCount: this.mockOdds.size,
      routesCount: this.mockRoutes.size,
    });
  }

  async getOdds(marketId: string): Promise<MarketOdds> {
    this.logger.info('Fetching odds for market', { marketId });

    const odds = this.mockOdds.get(marketId);
    if (!odds) {
      // Generate dynamic odds for unknown markets
      return this.generateDynamicOdds(marketId);
    }

    // Add some realistic variance to the odds (±5%)
    const variance = 0.05;
    const homeVariance = 1 + (Math.random() - 0.5) * 2 * variance;
    const awayVariance = 1 + (Math.random() - 0.5) * 2 * variance;
    const drawVariance = odds.drawOdds ? 1 + (Math.random() - 0.5) * 2 * variance : undefined;

    const adjustedOdds: MarketOdds = {
      ...odds,
      homeOdds: Number((odds.homeOdds * homeVariance).toFixed(2)),
      awayOdds: Number((odds.awayOdds * awayVariance).toFixed(2)),
      timestamp: Date.now(),
      ...(odds.drawOdds && drawVariance ? { drawOdds: Number((odds.drawOdds * drawVariance).toFixed(2)) } : odds.drawOdds ? { drawOdds: odds.drawOdds } : {}),
    };

    this.logger.info('Odds retrieved successfully', { marketId, odds: adjustedOdds });
    return adjustedOdds;
  }

  async calculateEV(odds: MarketOdds, stake: number): Promise<number> {
    this.logger.info('Calculating expected value', { marketId: odds.marketId, stake });

    // Simple EV calculation assuming equal probability and looking for arbitrage opportunities
    // In practice, this would use sophisticated models and real market data
    
    const impliedProbHome = 1 / odds.homeOdds;
    const impliedProbAway = 1 / odds.awayOdds;
    const impliedProbDraw = odds.drawOdds ? 1 / odds.drawOdds : 0;
    
    const totalImpliedProb = impliedProbHome + impliedProbAway + impliedProbDraw;
    
    // If total implied probability < 1, there's potential positive EV
    let expectedValue = 0;
    
    if (totalImpliedProb < 0.95) {
      // Arbitrage opportunity detected
      const edge = (1 - totalImpliedProb) / 3; // Distribute edge evenly
      expectedValue = stake * edge;
      
      this.logger.info('Arbitrage opportunity detected', {
        marketId: odds.marketId,
        totalImpliedProb,
        edge,
        expectedValue,
      });
    } else if (totalImpliedProb < 1.02) {
      // Small positive EV opportunity
      expectedValue = stake * 0.03; // 3% expected return
    } else {
      // Negative EV - house edge too high
      expectedValue = stake * -0.05; // -5% expected return
    }

    const ev = Number(expectedValue.toFixed(4));
    this.logger.info('Expected value calculated', { marketId: odds.marketId, ev });
    
    return ev;
  }

  async getRouteStrategy(marketId: string): Promise<RouteStrategy> {
    this.logger.info('Fetching route strategy', { marketId });

    const route = this.mockRoutes.get(marketId);
    if (!route) {
      // Generate default routing strategy
      return this.generateDefaultRoute(marketId);
    }

    this.logger.info('Route strategy retrieved', { marketId, route });
    return route;
  }

  private generateDynamicOdds(marketId: string): MarketOdds {
    // Generate realistic but random odds for unknown markets
    const baseHome = 1.5 + Math.random() * 3; // 1.5 to 4.5
    const baseAway = 1.5 + Math.random() * 3;
    const baseDraw = Math.random() > 0.3 ? 2.8 + Math.random() * 1.5 : undefined; // 30% chance no draw

    const dynamicOdds: MarketOdds = {
      marketId,
      homeOdds: Number(baseHome.toFixed(2)),
      awayOdds: Number(baseAway.toFixed(2)),
      timestamp: Date.now(),
      source: 'MockOddsProvider-Dynamic',
      ...(baseDraw ? { drawOdds: Number(baseDraw.toFixed(2)) } : {}),
    };

    // Cache the generated odds for consistency
    this.mockOdds.set(marketId, dynamicOdds);

    this.logger.info('Generated dynamic odds for unknown market', { marketId, odds: dynamicOdds });
    return dynamicOdds;
  }

  private generateDefaultRoute(marketId: string): RouteStrategy {
    // Generate a default routing strategy
    const confidence = 0.6 + Math.random() * 0.3; // 60-90% confidence
    
    const defaultRoute: RouteStrategy = {
      chains: ['A', 'B'],
      hedge: `auto-hedge-${marketId}`,
      confidence: Number(confidence.toFixed(2)),
    };

    // Cache the generated route
    this.mockRoutes.set(marketId, defaultRoute);

    this.logger.info('Generated default route strategy', { marketId, route: defaultRoute });
    return defaultRoute;
  }

  // Utility methods for testing and administration

  async addMockMarket(marketId: string, odds: Partial<MarketOdds>): Promise<void> {
    const fullOdds: MarketOdds = {
      marketId,
      homeOdds: odds.homeOdds || 2.0,
      awayOdds: odds.awayOdds || 2.0,
      timestamp: Date.now(),
      source: 'MockOddsProvider-Manual',
      ...(odds.drawOdds ? { drawOdds: odds.drawOdds } : {}),
    };

    this.mockOdds.set(marketId, fullOdds);
    this.logger.info('Added mock market', { marketId, odds: fullOdds });
  }

  async updateMarketOdds(marketId: string, odds: Partial<MarketOdds>): Promise<void> {
    const existing = this.mockOdds.get(marketId);
    if (!existing) {
      throw new Error(`Market ${marketId} not found`);
    }

    const updated: MarketOdds = {
      ...existing,
      ...odds,
      marketId, // Ensure marketId doesn't change
      timestamp: Date.now(),
    };

    this.mockOdds.set(marketId, updated);
    this.logger.info('Updated market odds', { marketId, odds: updated });
  }

  async getAllMarkets(): Promise<MarketOdds[]> {
    return Array.from(this.mockOdds.values());
  }

  async getMarketCount(): Promise<number> {
    return this.mockOdds.size;
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    return this.mockOdds.size > 0;
  }
}