import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the portfolio planner', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({ items: [], positions: [] });
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'Planejador de aporte',
    );
    expect(compiled.textContent).not.toContain('Rebalancear aporte');
    http.verify();
  });

  it('fetches quotes and renders purchase quantities', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({ items: [], positions: [] });
    const button = fixture.nativeElement.querySelector(
      '.primary-button',
    ) as HTMLButtonElement;
    button.click();

    const request = http.expectOne('/api/market/quotes?symbols=PETR4,VALE3');
    request.flush([
      { symbol: 'PETR4', currency: 'BRL', price: 38.5, source: 'brapi' },
      { symbol: 'VALE3', currency: 'BRL', price: 62.1, source: 'brapi' },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('PETR4');
    expect(compiled.textContent).toContain('13');
    expect(compiled.textContent).toContain('VALE3');
    expect(compiled.textContent).toContain('8');

    http.verify();
  });

  it('records suggested purchases and renders positions', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({ items: [], positions: [] });

    const calculateButton = fixture.nativeElement.querySelector(
      '.primary-button',
    ) as HTMLButtonElement;
    calculateButton.click();

    http.expectOne('/api/market/quotes?symbols=PETR4,VALE3').flush([
      { symbol: 'PETR4', currency: 'BRL', price: 40, source: 'brapi' },
      { symbol: 'VALE3', currency: 'BRL', price: 50, source: 'brapi' },
    ]);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const confirmButton = Array.from(buttons).find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Marcar sugeridas'),
    ) as HTMLButtonElement;
    confirmButton.click();

    http.expectOne('/api/portfolio/purchases/from-plan').flush({
      positions: [
        {
          symbol: 'PETR4',
          quantity: 12,
          averagePrice: 40,
          totalInvested: 480,
          currentPrice: 42,
          currentValue: 504,
          profitLoss: 24,
          profitLossPercent: 5,
          targetPercent: 50,
        },
      ],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Posicoes compradas');
    expect(compiled.textContent).toContain('PETR4');
    expect(compiled.textContent).toContain('Valor alocado');
    expect(compiled.textContent).toContain('Alocado %');
    expect(compiled.textContent).toContain('Valor meta');
    expect(compiled.textContent).toContain('5.00%');

    http.verify();
  });

  it('deletes a purchased position', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({
      items: [{ symbol: 'PETR4', targetPercent: 50 }],
      positions: [
        {
          symbol: 'PETR4',
          quantity: 12,
          averagePrice: 40,
          totalInvested: 480,
          currentPrice: 42,
          currentValue: 504,
          profitLoss: 24,
          profitLossPercent: 5,
          targetPercent: 50,
        },
      ],
    });
    fixture.detectChanges();

    const deleteButton = fixture.nativeElement.querySelector(
      '.danger-button',
    ) as HTMLButtonElement;
    deleteButton.click();

    http.expectOne('/api/portfolio/assets/PETR4').flush({
      items: [],
      positions: [],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Nenhuma compra registrada');

    http.verify();
  });

  it('prevents target allocation from exceeding 100 percent', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({
      items: [
        { symbol: 'PETR4', targetPercent: 50 },
        { symbol: 'VALE3', targetPercent: 50 },
      ],
      positions: [
        {
          symbol: 'PETR4',
          quantity: 12,
          averagePrice: 40,
          totalInvested: 480,
          currentPrice: 42,
          currentValue: 504,
          profitLoss: 24,
          profitLossPercent: 5,
          targetPercent: 50,
        },
      ],
    });
    fixture.detectChanges();

    const targetInput = fixture.nativeElement.querySelector(
      '.positions-row input',
    ) as HTMLInputElement;
    targetInput.value = '60';
    targetInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    targetInput.dispatchEvent(new Event('blur'));

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'A soma das metas nao pode passar de 100%',
    );
    expect(targetInput.value).toBe('50');

    fixture.detectChanges();
    expect(compiled.textContent).not.toContain(
      'A soma das metas nao pode passar de 100%',
    );
    http.verify();
  });

  it('prevents adding a ticker when allocation would exceed 100 percent', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({
      items: [
        { symbol: 'PETR4', targetPercent: 50 },
        { symbol: 'VALE3', targetPercent: 50 },
      ],
      positions: [],
    });
    fixture.detectChanges();

    const inputs = fixture.nativeElement.querySelectorAll(
      '.add-row input',
    ) as NodeListOf<HTMLInputElement>;
    inputs[0].value = 'ITUB4';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '5';
    inputs[1].dispatchEvent(new Event('input'));

    const addButton = fixture.nativeElement.querySelector(
      '.secondary-button',
    ) as HTMLButtonElement;
    addButton.click();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'A soma das metas nao pode passar de 100%',
    );
    expect(compiled.textContent).not.toContain('ITUB4');
    http.verify();
  });

  it('prevents removing allocation when ticker has a purchased position', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({
      items: [{ symbol: 'PETR4', targetPercent: 100 }],
      positions: [
        {
          symbol: 'PETR4',
          quantity: 1,
          averagePrice: 40,
          totalInvested: 40,
          currentPrice: 40,
          currentValue: 40,
          profitLoss: 0,
          profitLossPercent: 0,
          targetPercent: 100,
        },
      ],
    });
    fixture.detectChanges();

    const removeAllocationButton = fixture.nativeElement.querySelector(
      '.table-row:not(.table-head) .icon-button',
    ) as HTMLButtonElement;
    removeAllocationButton.click();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'PETR4 possui posicao comprada. Exclua pela tabela de posicoes compradas.',
    );
    expect(compiled.textContent).toContain('PETR4');
    http.verify();
  });

  it('clears add ticker validation when user edits the add fields', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({ items: [], positions: [] });
    fixture.detectChanges();

    const addButton = fixture.nativeElement.querySelector(
      '.secondary-button',
    ) as HTMLButtonElement;
    addButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Informe um ticker e uma porcentagem maior que zero.',
    );

    const symbolInput = fixture.nativeElement.querySelector(
      '.add-row input',
    ) as HTMLInputElement;
    symbolInput.value = 'ITUB4';
    symbolInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain(
      'Informe um ticker e uma porcentagem maior que zero.',
    );
    http.verify();
  });

  it('renders contribution rebalancing results', async () => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    http.expectOne('/api/portfolio').flush({
      items: [{ symbol: 'PETR4', targetPercent: 100 }],
      positions: [
        {
          symbol: 'PETR4',
          quantity: 10,
          averagePrice: 40,
          totalInvested: 400,
          currentPrice: 40,
          currentValue: 400,
          profitLoss: 0,
          profitLossPercent: 0,
          targetPercent: 100,
        },
      ],
    });
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const rebalanceButton = Array.from(buttons).find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Rebalancear aporte'),
    ) as HTMLButtonElement;
    rebalanceButton.click();

    http.expectOne('/api/portfolio/rebalance-contribution').flush({
      contributionAmount: 1000,
      currentPortfolioValue: 500,
      projectedPortfolioValue: 1500,
      totalEstimatedSpent: 960,
      totalUnallocatedCash: 40,
      items: [
        {
          symbol: 'PETR4',
          targetPercent: 100,
          price: 40,
          targetAmount: 1500,
          currentQuantity: 10,
          currentValue: 400,
          targetProjectedValue: 1500,
          deficit: 1100,
          quantityToBuy: 24,
          estimatedSpent: 960,
          cashRemainder: 140,
          projectedValue: 1360,
          projectedPercent: 90.67,
        },
      ],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Carteira atual');
    expect(compiled.textContent).toContain('Deficit');
    expect(compiled.textContent).toContain('90.67%');

    http.verify();
  });
});
