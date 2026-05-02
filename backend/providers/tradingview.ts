import CDP from 'chrome-remote-interface';

/**
 * Provider for connecting to local TradingView instance via CDP (debug port)
 * Requires TradingView/Chrome to be launched with --remote-debugging-port=9222
 */
export class TradingViewProvider {
  private port: number;
  private client: any;
  private lastConnectAttempt = 0;
  private connectInterval = 5000; // 5 seconds between attempts

  constructor(port = 9222) {
    this.port = port;
  }

  async connect() {
    this.lastConnectAttempt = Date.now();
    try {
      if (this.client) {
        try {
          await this.client.close();
        } catch (e) { /* ignore */ }
      }
      this.client = await CDP({ port: this.port });
      
      this.client.on('disconnect', () => {
        console.warn('[TV Provider] CDP Disconnected.');
        this.client = null;
      });

      const { Page, Runtime, Network } = this.client;
      await Promise.all([Page.enable(), Runtime.enable(), Network.enable()]);
      console.log('[TV Provider] Connected to TradingView');
      return true;
    } catch (err: any) {
      console.error('[TV Provider] Connection failed (Is TradingView running with --remote-debugging-port=9222?):', err.message);
      this.client = null;
      return false;
    }
  }

  private async ensureConnected() {
    if (!this.client) {
      if (Date.now() - this.lastConnectAttempt < this.connectInterval) {
        return false;
      }
      return await this.connect();
    }
    return true;
  }

  async getSymbolData(symbol: string) {
    if (!await this.ensureConnected()) return null;
    
    try {
      const expression = `
        (() => {
          try {
            const price = document.querySelector('[class*="lastValue-"]')?.textContent || 
                          document.querySelector('.price-3685375')?.textContent || '0';
            const symbol = document.querySelector('[class*="title-"]')?.textContent || '';
            const change = document.querySelector('[class*="change-"]')?.textContent || '0';
            
            return {
              price: parseFloat(price.replace(/[^0-9.]/g, '')),
              symbol: symbol.trim(),
              change: change.trim()
            };
          } catch(e) { return null; }
        })()
      `;
      
      const result = await this.client.Runtime.evaluate({
        expression,
        returnByValue: true
      });
      
      return result.result.value;
    } catch (e) {
      console.error('[TV Provider] getSymbolData failed:', e.message);
      return null;
    }
  }

  async getOHLC(symbol: string) {
    if (!await this.ensureConnected()) return null;

    try {
      // Attempt to extract candles from TradingView's internal data
      // This varies by version but we try common paths
      const expression = `
        (() => {
          try {
            // Most TV versions store chart data in a accessible-ish way for scrapers
            if (window.TradingView && window.TradingView.activeChart) {
                const chart = window.TradingView.activeChart();
                // This is a simplified extraction
                return chart.dataSources()
                    .filter(ds => ds.params && ds.params.symbol)
                    .map(ds => ({
                        symbol: ds.params.symbol,
                        candles: ds._data ? ds._data.map(p => ({
                            t: p[0], o: p[1], h: p[2], l: p[3], c: p[4], v: p[5]
                        })) : []
                    }));
            }
            return null;
          } catch(e) { return null; }
        })()
      `;

      const result = await this.client.Runtime.evaluate({
        expression,
        returnByValue: true
      });

      return result.result.value;
    } catch (e) {
      return null;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.close();
    }
  }
}
