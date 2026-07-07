import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AssetPurchasePlan,
  PortfolioItem,
  PortfolioPosition,
  PortfolioState,
  RebalanceContributionRequest,
  calculateRebalanceContributionPlan,
  normalizeTicker,
} from '@carteira-investimento/shared-types';
import { DatabaseService } from './database.service';
import { MarketDataService } from './market-data.service';

@Injectable()
export class PortfolioService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly marketDataService: MarketDataService,
  ) {}

  async getPortfolio(): Promise<PortfolioState> {
    const items = this.databaseService.getAllocations();

    return {
      items,
      positions: await this.getPositions(),
    };
  }

  saveAllocations(items: PortfolioItem[]): PortfolioItem[] {
    this.validateAllocations(items);
    return this.databaseService.saveAllocations(items);
  }

  async getPositions(): Promise<PortfolioPosition[]> {
    const costBasis = this.databaseService.getPositionCostBasis();
    if (costBasis.length === 0) {
      return [];
    }

    const symbols = costBasis.map((row) => row.symbol);
    const quotes = await this.marketDataService.getQuotes(symbols.join(','));
    const quotesBySymbol = new Map(
      quotes.map((quote) => [normalizeTicker(quote.symbol), quote.price]),
    );
    const allocationBySymbol = new Map(
      this.databaseService
        .getAllocations()
        .map((item) => [normalizeTicker(item.symbol), item.targetPercent]),
    );

    return this.databaseService.buildPositions(quotesBySymbol, allocationBySymbol);
  }

  async recordPurchasePlan(items: AssetPurchasePlan[]) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('Purchase plan items are required.');
    }

    const recorded = this.databaseService.recordPurchasePlan(items);

    return {
      recorded,
      positions: await this.getPositions(),
    };
  }

  async rebalanceContribution(request: RebalanceContributionRequest) {
    const contributionAmount = Number(request.contributionAmount);
    if (!Number.isFinite(contributionAmount) || contributionAmount <= 0) {
      throw new BadRequestException('Contribution amount must be greater than zero.');
    }

    const allocations = this.databaseService.getAllocations();
    if (allocations.length === 0) {
      throw new BadRequestException('Define portfolio allocation before rebalancing.');
    }

    const positions = await this.getPositions();
    const symbols = Array.from(
      new Set([
        ...allocations.map((item) => normalizeTicker(item.symbol)),
        ...positions.map((position) => normalizeTicker(position.symbol)),
      ]),
    );
    const quotes = await this.marketDataService.getQuotes(symbols.join(','));

    return calculateRebalanceContributionPlan({
      contributionAmount,
      allocations,
      positions,
      quotes,
    });
  }

  async deleteAsset(symbol: string): Promise<PortfolioState> {
    const normalizedSymbol = normalizeTicker(symbol);
    if (!/^[A-Z]{4}\d{1,2}$/.test(normalizedSymbol)) {
      throw new BadRequestException(`Ticker ${normalizedSymbol || '(empty)'} is invalid.`);
    }

    this.databaseService.deleteAsset(normalizedSymbol);
    return this.getPortfolio();
  }

  private validateAllocations(items: PortfolioItem[]): void {
    if (!Array.isArray(items)) {
      throw new BadRequestException('Allocation items are required.');
    }

    const seenSymbols = new Set<string>();
    for (const item of items) {
      const symbol = normalizeTicker(item.symbol ?? '');

      if (!/^[A-Z]{4}\d{1,2}$/.test(symbol)) {
        throw new BadRequestException(`Ticker ${symbol || '(empty)'} is invalid.`);
      }

      if (seenSymbols.has(symbol)) {
        throw new BadRequestException(`Ticker ${symbol} is duplicated.`);
      }
      seenSymbols.add(symbol);

      if (!Number.isFinite(Number(item.targetPercent)) || Number(item.targetPercent) <= 0) {
        throw new BadRequestException(
          `Ticker ${symbol} must have a target percent greater than zero.`,
        );
      }
    }
  }
}
