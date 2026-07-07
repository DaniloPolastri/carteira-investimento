import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  AssetPurchasePlan,
  PortfolioItem,
  PortfolioPosition,
  RecordedPurchase,
  normalizeTicker,
} from '@carteira-investimento/shared-types';

type AllocationRow = {
  symbol: string;
  target_percent: number;
};

type PurchaseRow = {
  id: number;
  symbol: string;
  quantity: number;
  purchase_price: number;
  total_spent: number;
  purchased_at: string;
};

type PositionRow = {
  symbol: string;
  quantity: number;
  total_invested: number;
};

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly dbPath =
    process.env.SQLITE_DB_PATH ?? join(process.cwd(), 'data', 'portfolio.sqlite');
  private db!: DatabaseSync;

  onModuleInit(): void {
    mkdirSync(dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS portfolio_allocations (
        symbol TEXT PRIMARY KEY,
        target_percent REAL NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        purchase_price REAL NOT NULL,
        total_spent REAL NOT NULL,
        purchased_at TEXT NOT NULL
      );
    `);
  }

  onModuleDestroy(): void {
    this.close();
  }

  close(): void {
    this.db?.close();
  }

  getAllocations(): PortfolioItem[] {
    return (
      this.db
      .prepare(
        'SELECT symbol, target_percent FROM portfolio_allocations ORDER BY symbol',
      )
      .all() as AllocationRow[]
    ).map((row) => ({
        symbol: row.symbol,
        targetPercent: row.target_percent,
      }));
  }

  saveAllocations(items: PortfolioItem[]): PortfolioItem[] {
    const normalizedItems = items.map((item) => ({
      symbol: normalizeTicker(item.symbol),
      targetPercent: Number(item.targetPercent),
    }));
    const now = new Date().toISOString();

    this.db.exec('BEGIN');
    try {
      this.db.exec('DELETE FROM portfolio_allocations');
      const insert = this.db.prepare(`
        INSERT INTO portfolio_allocations (symbol, target_percent, updated_at)
        VALUES (?, ?, ?)
      `);

      for (const item of normalizedItems) {
        insert.run(item.symbol, item.targetPercent, now);
      }

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return normalizedItems;
  }

  deleteAsset(symbol: string): void {
    const normalizedSymbol = normalizeTicker(symbol);

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare('DELETE FROM portfolio_allocations WHERE symbol = ?')
        .run(normalizedSymbol);
      this.db
        .prepare('DELETE FROM purchases WHERE symbol = ?')
        .run(normalizedSymbol);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  recordPurchasePlan(items: AssetPurchasePlan[]): RecordedPurchase[] {
    const now = new Date().toISOString();
    const insert = this.db.prepare(`
      INSERT INTO purchases (symbol, quantity, purchase_price, total_spent, purchased_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const recorded: RecordedPurchase[] = [];

    this.db.exec('BEGIN');
    try {
      for (const item of items) {
        if (item.quantityToBuy <= 0) {
          continue;
        }

        const symbol = normalizeTicker(item.symbol);
        const totalSpent = roundCurrency(item.quantityToBuy * item.price);
        const result = insert.run(
          symbol,
          item.quantityToBuy,
          item.price,
          totalSpent,
          now,
        );

        recorded.push({
          id: Number(result.lastInsertRowid),
          symbol,
          quantity: item.quantityToBuy,
          purchasePrice: item.price,
          totalSpent,
          purchasedAt: now,
        });
      }

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return recorded;
  }

  getPurchases(): RecordedPurchase[] {
    return (
      this.db
      .prepare(
        `SELECT id, symbol, quantity, purchase_price, total_spent, purchased_at
         FROM purchases
         ORDER BY purchased_at DESC, id DESC`,
      )
      .all() as PurchaseRow[]
    ).map(mapPurchaseRow);
  }

  getPositionCostBasis(): PositionRow[] {
    return this.db
      .prepare(
        `SELECT symbol, SUM(quantity) AS quantity, SUM(total_spent) AS total_invested
         FROM purchases
         GROUP BY symbol
         HAVING SUM(quantity) > 0
         ORDER BY symbol`,
      )
      .all() as PositionRow[];
  }

  buildPositions(
    quotesBySymbol: Map<string, number>,
    allocationBySymbol: Map<string, number>,
  ): PortfolioPosition[] {
    return this.getPositionCostBasis().map((row) => {
      const currentPrice = quotesBySymbol.get(row.symbol) ?? 0;
      const currentValue = roundCurrency(row.quantity * currentPrice);
      const totalInvested = roundCurrency(row.total_invested);
      const profitLoss = roundCurrency(currentValue - totalInvested);

      return {
        symbol: row.symbol,
        quantity: row.quantity,
        averagePrice: roundCurrency(totalInvested / row.quantity),
        totalInvested,
        currentPrice,
        currentValue,
        profitLoss,
        profitLossPercent:
          totalInvested > 0 ? roundCurrency((profitLoss / totalInvested) * 100) : 0,
        targetPercent: allocationBySymbol.get(row.symbol),
      };
    });
  }
}

function mapPurchaseRow(row: PurchaseRow): RecordedPurchase {
  return {
    id: row.id,
    symbol: row.symbol,
    quantity: row.quantity,
    purchasePrice: row.purchase_price,
    totalSpent: row.total_spent,
    purchasedAt: row.purchased_at,
  };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
