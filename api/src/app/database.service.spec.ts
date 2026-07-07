import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseService } from './database.service';

describe('DatabaseService', () => {
  let previousDbPath: string | undefined;
  let tempDir: string;
  let service: DatabaseService;

  beforeEach(() => {
    previousDbPath = process.env.SQLITE_DB_PATH;
    tempDir = mkdtempSync(join(tmpdir(), 'portfolio-sqlite-'));
    process.env.SQLITE_DB_PATH = join(tempDir, 'test.sqlite');
    service = new DatabaseService();
    service.onModuleInit();
  });

  afterEach(() => {
    service.close();
    if (previousDbPath === undefined) {
      delete process.env.SQLITE_DB_PATH;
    } else {
      process.env.SQLITE_DB_PATH = previousDbPath;
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('persists allocations in sqlite', () => {
    service.saveAllocations([
      { symbol: 'petr4', targetPercent: 60 },
      { symbol: 'VALE3', targetPercent: 40 },
    ]);

    expect(service.getAllocations()).toEqual([
      { symbol: 'PETR4', targetPercent: 60 },
      { symbol: 'VALE3', targetPercent: 40 },
    ]);
  });

  it('records purchases and calculates position profit/loss', () => {
    service.saveAllocations([{ symbol: 'PETR4', targetPercent: 100 }]);
    service.recordPurchasePlan([
      {
        symbol: 'PETR4',
        targetPercent: 100,
        price: 40,
        targetAmount: 1000,
        quantityToBuy: 10,
        estimatedSpent: 400,
        cashRemainder: 600,
      },
    ]);

    const positions = service.buildPositions(
      new Map([['PETR4', 44]]),
      new Map([['PETR4', 100]]),
    );

    expect(positions).toEqual([
      {
        symbol: 'PETR4',
        quantity: 10,
        averagePrice: 40,
        totalInvested: 400,
        currentPrice: 44,
        currentValue: 440,
        profitLoss: 40,
        profitLossPercent: 10,
        targetPercent: 100,
      },
    ]);
  });

  it('deletes an asset allocation and purchases', () => {
    service.saveAllocations([
      { symbol: 'PETR4', targetPercent: 50 },
      { symbol: 'VALE3', targetPercent: 50 },
    ]);
    service.recordPurchasePlan([
      {
        symbol: 'PETR4',
        targetPercent: 50,
        price: 40,
        targetAmount: 500,
        quantityToBuy: 2,
        estimatedSpent: 80,
        cashRemainder: 420,
      },
    ]);

    service.deleteAsset('PETR4');

    expect(service.getAllocations()).toEqual([
      { symbol: 'VALE3', targetPercent: 50 },
    ]);
    expect(service.getPositionCostBasis()).toEqual([]);
  });
});
