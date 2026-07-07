import { Controller, Get, Query } from '@nestjs/common';
import { MarketDataService } from './market-data.service';

@Controller('market')
export class MarketController {
  constructor(private readonly marketDataService: MarketDataService) {}

  @Get('quotes')
  getQuotes(@Query('symbols') symbols = '') {
    return this.marketDataService.getQuotes(symbols);
  }
}
