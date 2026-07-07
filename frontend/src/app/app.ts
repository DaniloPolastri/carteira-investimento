import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  calculateContributionPlan,
  ContributionPlanResult,
  MarketQuote,
  PortfolioItem,
  PortfolioPosition,
  PortfolioState,
  RebalanceContributionResult,
  validateContributionPlan,
} from '@carteira-investimento/shared-types';

type EditablePortfolioItem = PortfolioItem & {
  id: number;
};

type PurchasePlanResponse = {
  positions: PortfolioPosition[];
};

@Component({
  imports: [CurrencyPipe, DatePipe, DecimalPipe, FormsModule],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  private nextItemId = 3;
  private messageTimeoutId?: ReturnType<typeof setTimeout>;

  protected readonly contributionAmount = signal(1000);
  protected readonly newSymbol = signal('');
  protected readonly newTargetPercent = signal(25);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly saveStatus = signal('');
  protected readonly purchaseStatus = signal('');
  protected readonly quotes = signal<MarketQuote[]>([]);
  protected readonly positions = signal<PortfolioPosition[]>([]);
  protected readonly result = signal<ContributionPlanResult | null>(null);
  protected readonly rebalanceResult = signal<RebalanceContributionResult | null>(null);
  protected readonly items = signal<EditablePortfolioItem[]>([
    { id: 1, symbol: 'PETR4', targetPercent: 50 },
    { id: 2, symbol: 'VALE3', targetPercent: 50 },
  ]);

  protected readonly totalPercent = computed(() =>
    this.items().reduce((total, item) => total + Number(item.targetPercent), 0),
  );
  protected readonly totalCurrentPositionValue = computed(() =>
    this.positions().reduce((total, position) => total + position.currentValue, 0),
  );

  protected readonly canCalculate = computed(() => {
    const validation = validateContributionPlan({
      contributionAmount: Number(this.contributionAmount()),
      items: this.items(),
    });

    return validation.valid && !this.loading();
  });

  ngOnInit(): void {
    this.http.get<PortfolioState>('/api/portfolio').subscribe({
      next: (state) => {
        if (state.items.length > 0) {
          this.replaceItems(state.items);
        }
        this.positions.set(state.positions);
      },
      error: () => {
        this.showTemporaryError('Nao foi possivel carregar a carteira salva.');
      },
    });
  }

  protected addItem(): void {
    const symbol = this.newSymbol().trim().toUpperCase();
    const targetPercent = Number(this.newTargetPercent());

    if (!symbol || !Number.isFinite(targetPercent) || targetPercent <= 0) {
      this.showTemporaryError('Informe um ticker e uma porcentagem maior que zero.');
      return;
    }

    if (this.items().some((item) => item.symbol === symbol)) {
      this.showTemporaryError(`O ticker ${symbol} ja esta na carteira.`);
      return;
    }

    const nextItems = [
      ...this.items(),
      { id: this.nextItemId, symbol, targetPercent },
    ];
    if (!this.canApplyTargetPercentChange(nextItems)) {
      return;
    }

    this.items.update((items) => [
      ...items,
      { id: this.nextItemId++, symbol, targetPercent },
    ]);
    this.newSymbol.set('');
    this.newTargetPercent.set(0);
    this.resetCalculation();
    this.persistAllocations();
  }

  protected updateNewSymbol(symbol: string): void {
    this.newSymbol.set(symbol);
    this.clearAddItemValidationMessage();
  }

  protected updateNewTargetPercent(targetPercent: number): void {
    this.newTargetPercent.set(Number(targetPercent));
    this.clearAddItemValidationMessage();
  }

  protected removeItem(id: number): void {
    const itemToRemove = this.items().find((item) => item.id === id);
    if (
      itemToRemove &&
      this.positions().some((position) => position.symbol === itemToRemove.symbol)
    ) {
      this.showTemporaryError(
        `${itemToRemove.symbol} possui posicao comprada. Exclua pela tabela de posicoes compradas.`,
      );
      return;
    }

    this.items.update((items) => items.filter((item) => item.id !== id));
    this.resetCalculation();
    this.persistAllocations();
  }

  protected updateSymbol(id: number, symbol: string): void {
    this.items.update((items) =>
      items.map((item) =>
        item.id === id ? { ...item, symbol: symbol.toUpperCase() } : item,
      ),
    );
    this.resetCalculation();
    this.persistAllocations();
  }

  protected updateTargetPercent(id: number, targetPercent: number): void {
    const nextTargetPercent = Number(targetPercent);
    const nextItems = this.items().map((item) =>
      item.id === id ? { ...item, targetPercent: nextTargetPercent } : item,
    );

    if (!this.canApplyTargetPercentChange(nextItems)) {
      return;
    }

    this.items.update((items) =>
      items.map((item) =>
        item.id === id ? { ...item, targetPercent: nextTargetPercent } : item,
      ),
    );
    this.resetCalculation();
    this.persistAllocations();
  }

  protected restoreTargetPercent(event: Event, targetPercent: number): void {
    (event.target as HTMLInputElement).value = String(targetPercent);
    if (this.saveStatus() === 'Meta nao salva.') {
      this.error.set('');
      this.saveStatus.set('');
    }
  }

  protected updatePositionTargetPercent(symbol: string, targetPercent: number): void {
    const normalizedSymbol = symbol.toUpperCase();
    const currentItems = this.items();
    const existingItem = currentItems.find((item) => item.symbol === normalizedSymbol);

    if (existingItem) {
      this.updateTargetPercent(existingItem.id, targetPercent);
      return;
    }

    const nextItems = [
      ...currentItems,
      {
        id: this.nextItemId,
        symbol: normalizedSymbol,
        targetPercent: Number(targetPercent),
      },
    ];
    if (!this.canApplyTargetPercentChange(nextItems)) {
      return;
    }

    this.items.update((items) => [
      ...items,
      {
        id: this.nextItemId++,
        symbol: normalizedSymbol,
        targetPercent: Number(targetPercent),
      },
    ]);
    this.resetCalculation();
    this.persistAllocations();
  }

  protected getTargetAllocatedValue(position: PortfolioPosition): number {
    const targetPercent = Number(position.targetPercent ?? 0);
    return (this.totalCurrentPositionValue() * targetPercent) / 100;
  }

  protected getCurrentAllocatedPercent(position: PortfolioPosition): number {
    const total = this.totalCurrentPositionValue();
    return total > 0 ? (position.currentValue / total) * 100 : 0;
  }

  protected deletePosition(symbol: string): void {
    const normalizedSymbol = symbol.toUpperCase();
    this.loading.set(true);
    this.error.set('');
    this.http.delete<PortfolioState>(`/api/portfolio/assets/${normalizedSymbol}`).subscribe({
      next: (state) => {
        this.replaceItems(state.items);
        this.positions.set(state.positions);
        this.resetCalculation();
        this.loading.set(false);
      },
      error: (error) => {
        this.showTemporaryError(
          this.getHttpErrorMessage(error, `Nao foi possivel excluir ${normalizedSymbol}.`),
        );
        this.loading.set(false);
      },
    });
  }

  protected calculate(): void {
    const input = this.buildContributionInput();
    const validation = validateContributionPlan(input);

    if (!validation.valid) {
      this.showTemporaryError(validation.errors.join(' '));
      return;
    }

    const symbols = input.items.map((item) => item.symbol).join(',');
    this.loading.set(true);
    this.error.set('');
    this.purchaseStatus.set('');

    this.http.get<MarketQuote[]>(`/api/market/quotes?symbols=${symbols}`).subscribe({
      next: (quotes) => {
        try {
          this.quotes.set(quotes);
          this.result.set(calculateContributionPlan(input, quotes));
          this.rebalanceResult.set(null);
        } catch (error) {
          this.showTemporaryError(
            error instanceof Error
              ? error.message
              : 'Nao foi possivel calcular a carteira.',
          );
        } finally {
          this.loading.set(false);
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.result.set(null);
        this.showTemporaryError(
          this.getHttpErrorMessage(
            error,
            'Nao foi possivel buscar as cotacoes agora.',
          ),
        );
      },
    });
  }

  protected rebalanceContribution(): void {
    const contributionAmount = Number(this.contributionAmount());
    if (!Number.isFinite(contributionAmount) || contributionAmount <= 0) {
      this.showTemporaryError('Informe um aporte maior que zero.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.purchaseStatus.set('');

    this.http
      .post<RebalanceContributionResult>('/api/portfolio/rebalance-contribution', {
        contributionAmount,
      })
      .subscribe({
        next: (result) => {
          this.rebalanceResult.set(result);
          this.result.set(null);
          this.loading.set(false);
        },
        error: (error) => {
          this.showTemporaryError(
            this.getHttpErrorMessage(
              error,
              'Nao foi possivel rebalancear o aporte.',
            ),
          );
          this.loading.set(false);
        },
      });
  }

  protected markSuggestedAsBought(): void {
    const resultItems = this.result()?.items ?? this.rebalanceResult()?.items;
    if (!resultItems) {
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.purchaseStatus.set('');

    this.http
      .post<PurchasePlanResponse>('/api/portfolio/purchases/from-plan', {
        items: resultItems,
      })
      .subscribe({
        next: (response) => {
          this.positions.set(response.positions);
          this.purchaseStatus.set('Compras registradas na carteira.');
          this.rebalanceResult.set(null);
          this.result.set(null);
          this.loading.set(false);
        },
        error: (error) => {
          this.showTemporaryError(
            this.getHttpErrorMessage(
              error,
              'Nao foi possivel registrar as compras sugeridas.',
            ),
          );
          this.loading.set(false);
        },
      });
  }

  private persistAllocations(): void {
    const items = this.items().map(({ symbol, targetPercent }) => ({
      symbol,
      targetPercent: Number(targetPercent),
    }));

    const hasInvalidItem = items.some(
      (item) =>
        item.symbol.length === 0 ||
        !/^[A-Z]{4}\d{1,2}$/.test(item.symbol) ||
        item.targetPercent <= 0,
    );
    if (hasInvalidItem) {
      this.saveStatus.set('Aguardando ticker valido.');
      return;
    }

    this.saving.set(true);
    this.saveStatus.set('Salvando...');

    this.http.put<PortfolioItem[]>('/api/portfolio/allocations', { items }).subscribe({
      next: (savedItems) => {
        this.replaceItems(savedItems);
        this.saving.set(false);
        this.saveStatus.set('Alocacao salva.');
      },
      error: () => {
        this.saving.set(false);
        this.saveStatus.set('');
        this.showTemporaryError('Nao foi possivel salvar a alocacao.');
      },
    });
  }

  private canApplyTargetPercentChange(items: PortfolioItem[]): boolean {
    const totalPercent = items.reduce(
      (total, item) => total + Number(item.targetPercent),
      0,
    );

    if (totalPercent > 100.01) {
      this.showTemporaryError(
        'A soma das metas nao pode passar de 100%. Reduza outra posicao antes de aumentar esta.',
      );
      this.saveStatus.set('Meta nao salva.');
      return false;
    }

    return true;
  }

  private replaceItems(items: PortfolioItem[]): void {
    this.nextItemId = 1;
    this.items.set(
      items.map((item) => ({
        id: this.nextItemId++,
        symbol: item.symbol,
        targetPercent: item.targetPercent,
      })),
    );
  }

  private buildContributionInput() {
    return {
      contributionAmount: Number(this.contributionAmount()),
      items: this.items().map(({ symbol, targetPercent }) => ({
        symbol,
        targetPercent: Number(targetPercent),
      })),
    };
  }

  private resetCalculation(): void {
    this.result.set(null);
    this.rebalanceResult.set(null);
    this.purchaseStatus.set('');
    this.error.set('');
  }

  private getHttpErrorMessage(error: unknown, fallback: string): string {
    const message =
      typeof error === 'object' &&
      error !== null &&
      'error' in error &&
      typeof (error as { error?: { message?: unknown } }).error?.message === 'string'
        ? (error as { error: { message: string } }).error.message
        : 'Verifique se todos os tickers estao disponiveis na API.';

    return `${fallback} ${message}`;
  }

  private showTemporaryError(message: string): void {
    this.error.set(message);
    clearTimeout(this.messageTimeoutId);
    this.messageTimeoutId = setTimeout(() => {
      if (this.error() === message) {
        this.error.set('');
      }
    }, 5000);
  }

  private clearAddItemValidationMessage(): void {
    if (
      this.error() === 'Informe um ticker e uma porcentagem maior que zero.' ||
      this.saveStatus() === 'Meta nao salva.'
    ) {
      this.error.set('');
      this.saveStatus.set('');
    }
  }
}
