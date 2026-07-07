import { BadGatewayException, BadRequestException, Injectable } from '@nestjs/common';
import { MarketQuote, normalizeTicker } from '@carteira-investimento/shared-types';

type BrapiQuoteResult = {
  symbol?: string;
  requestedSymbol?: string;
  data?: {
    shortName?: string;
    currency?: string;
    regularMarketPrice?: number;
    regularMarketTime?: string;
  };
};

type BrapiQuoteResponse = {
  results?: BrapiQuoteResult[];
};

@Injectable()
export class MarketDataService {
  async getQuotes(symbolsParam: string): Promise<MarketQuote[]> {
    const symbols = this.parseSymbols(symbolsParam);
    return this.fetchQuotes(symbols);
  }

  normalizeQuotes(payload: BrapiQuoteResponse): MarketQuote[] {
    return (payload.results ?? []).map((item) => {
      const data = item.data ?? {};
      const symbol = normalizeTicker(item.symbol ?? item.requestedSymbol ?? '');

      if (!symbol || !Number.isFinite(data.regularMarketPrice)) {
        throw new BadGatewayException('Market data provider returned an invalid quote.');
      }

      return {
        symbol,
        shortName: data.shortName,
        currency: data.currency === 'BRL' ? 'BRL' : 'BRL',
        price: data.regularMarketPrice as number,
        regularMarketTime: data.regularMarketTime,
        source: 'brapi',
      };
    });
  }

  private async fetchQuotes(symbols: string[]): Promise<MarketQuote[]> {
    const url = new URL('https://brapi.dev/api/v2/stocks/quote');
    url.searchParams.set('symbols', symbols.join(','));

    const headers: Record<string, string> = {};
    if (process.env.BRAPI_API_TOKEN) {
      headers.Authorization = `Bearer ${process.env.BRAPI_API_TOKEN}`;
    }

    let response: Response;
    try {
      response = await fetch(url, { headers });
    } catch {
      throw new BadGatewayException('Unable to reach market data provider.');
    }

    if (!response.ok) {
      if (symbols.length > 1) {
        return this.fetchQuotesIndividually(symbols);
      }

      throw new BadGatewayException(`No market price available for: ${symbols[0]}.`);
    }

    const payload = (await response.json()) as BrapiQuoteResponse;
    const quotes = this.normalizeQuotes(payload);
    const returnedSymbols = new Set(quotes.map((quote) => quote.symbol));
    const missingSymbols = symbols.filter((symbol) => !returnedSymbols.has(symbol));

    if (missingSymbols.length > 0) {
      throw new BadGatewayException(
        `No market price available for: ${missingSymbols.join(', ')}.`,
      );
    }

    return quotes;
  }

  private async fetchQuotesIndividually(symbols: string[]): Promise<MarketQuote[]> {
    const results = await Promise.allSettled(
      symbols.map(async (symbol) => ({
        symbol,
        quotes: await this.fetchQuotes([symbol]),
      })),
    );
    const quotes = results.flatMap((result) =>
      result.status === 'fulfilled' ? result.value.quotes : [],
    );
    const unavailableSymbols = results.flatMap((result, index) =>
      result.status === 'rejected' ? [symbols[index]] : [],
    );

    if (unavailableSymbols.length > 0) {
      throw new BadGatewayException(
        `No market price available for: ${unavailableSymbols.join(', ')}.`,
      );
    }

    return quotes;
  }

  private parseSymbols(symbolsParam: string): string[] {
    const symbols = symbolsParam
      .split(',')
      .map(normalizeTicker)
      .filter(Boolean);

    if (symbols.length === 0) {
      throw new BadRequestException('At least one ticker symbol is required.');
    }

    const uniqueSymbols = Array.from(new Set(symbols));
    const invalidSymbol = uniqueSymbols.find(
      (symbol) => !/^[A-Z]{4}\d{1,2}$/.test(symbol),
    );

    if (invalidSymbol) {
      throw new BadRequestException(`Ticker ${invalidSymbol} is invalid.`);
    }

    return uniqueSymbols;
  }
}
