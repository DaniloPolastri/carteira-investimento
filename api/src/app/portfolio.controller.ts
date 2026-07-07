import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import {
  PortfolioItem,
  RecordPurchasePlanRequest,
  RebalanceContributionRequest,
} from '@carteira-investimento/shared-types';
import { PortfolioService } from './portfolio.service';

@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  @Get()
  getPortfolio() {
    return this.portfolioService.getPortfolio();
  }

  @Put('allocations')
  saveAllocations(@Body() body: { items: PortfolioItem[] }) {
    return this.portfolioService.saveAllocations(body.items ?? []);
  }

  @Get('positions')
  getPositions() {
    return this.portfolioService.getPositions();
  }

  @Post('purchases/from-plan')
  recordPurchasePlan(@Body() body: RecordPurchasePlanRequest) {
    return this.portfolioService.recordPurchasePlan(body.items ?? []);
  }

  @Post('rebalance-contribution')
  rebalanceContribution(@Body() body: RebalanceContributionRequest) {
    return this.portfolioService.rebalanceContribution(body);
  }

  @Delete('assets/:symbol')
  deleteAsset(@Param('symbol') symbol: string) {
    return this.portfolioService.deleteAsset(symbol);
  }
}
