import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseService } from './database.service';
import { MarketController } from './market.controller';
import { MarketDataService } from './market-data.service';
import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';

@Module({
  imports: [],
  controllers: [AppController, MarketController, PortfolioController],
  providers: [AppService, DatabaseService, MarketDataService, PortfolioService],
})
export class AppModule {}
