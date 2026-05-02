import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { initDb } from './backend/db.js';
import db from './backend/db.js';
import axios from 'axios';
import { startScheduler } from './backend/services/scheduler.js';
import { performDeepAnalysis } from './backend/services/deep_analysis.js';
import { logger, LogLevel } from './backend/services/logger.js';
import { createDiagnosticPack } from './backend/services/diagnostic.js';
import fs from 'fs';

import { TradingViewProvider } from './backend/providers/tradingview.js';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const tvProvider = new TradingViewProvider();
  await tvProvider.connect();

  // Global Start Time for Performance Tracking
  const serverStartTime = Date.now();

  try {
    logger.info('--- APPLICATION STARTUP ---');
    logger.info('System Info:', logger.getSystemInfo());

    // STARTUP CHECKS
    logger.info('Running Startup Checks...');
    
    // DB Check
    try {
      initDb();
      // Enable WAL mode for better performance on local machine
      db.pragma('journal_mode = WAL');
      db.pragma('synchronous = NORMAL');
      db.prepare('SELECT 1').get();
      logger.info('Startup Check: Database OK (WAL Mode Enabled)');
    } catch (e) {
      logger.error('Startup Check: Database FAILED', e);
    }

    // SQLite Integrity Check Route
    app.get('/api/system/db/check', (req, res) => {
      try {
        const result = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
        res.json({ status: result.integrity_check === 'ok' ? 'OK' : 'ERROR', detail: result.integrity_check });
      } catch (e) {
        res.status(500).json({ status: 'ERROR', error: e.message });
      }
    });

    // 2. Internet Check (Simple fetch)
    try {
      await axios.get('https://api.binance.com/api/v3/ping', { timeout: 5000 });
      logger.info('Startup Check: Internet/Binance OK');
    } catch (e) {
      logger.warn('Startup Check: Internet/Binance Warning - Limited connectivity');
    }

    // 3. Logger Dir Check (Already done in Logger constructor, but let's confirm)
    if (fs.existsSync(path.join(process.cwd(), 'logs'))) {
      logger.info('Startup Check: Logs Directory OK');
    }

    // Start Background Tasks
    startScheduler();
    logger.info('Scheduler started');

  } catch (e) {
    logger.error('Critical Startup Error', e);
  }

  app.use(express.json());

  // Logging Middleware for all API calls
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      if (req.path.startsWith('/api')) {
        logger.debug(`${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
      }
    });
    next();
  });

  // --- API ROUTES ---

  // Diagnostic & Logs
  app.get('/api/system/info', (req, res) => {
    res.json(logger.getSystemInfo());
  });

  app.get('/api/system/logs', (req, res) => {
    try {
      const logs = fs.readFileSync(logger.getLogPath(), 'utf-8');
      res.send(logs);
    } catch (e) {
      res.status(500).send('Could not read logs');
    }
  });

  app.post('/api/system/logs/clear', (req, res) => {
    logger.clearLogs();
    logger.info('Logs cleared by user');
    res.json({ status: 'success' });
  });

  app.get('/api/system/diagnostics/export', async (req, res) => {
    try {
      const zipPath = await createDiagnosticPack();
      res.download(zipPath);
    } catch (e) {
      logger.error('Diagnostic export failed', e);
      res.status(500).json({ error: 'Failed to export diagnostics' });
    }
  });

  app.get('/api/system/health', async (req, res) => {
    const results: any = {
      database: 'UNKNOWN',
      binance: 'UNKNOWN',
      coingecko: 'UNKNOWN',
      tradingview: 'UNKNOWN',
      ai: 'UNKNOWN',
      uptime: Math.round((Date.now() - serverStartTime) / 1000)
    };

    // DB
    try {
      db.prepare('SELECT 1').get();
      results.database = 'OK';
    } catch (e) { results.database = 'ERROR'; }

    // Binance
    try {
      await axios.get('https://api.binance.com/api/v3/ping', { timeout: 3000 });
      results.binance = 'OK';
    } catch (e) { results.binance = 'ERROR'; }

    // CoinGecko
    try {
      await axios.get('https://api.coingecko.com/api/v3/ping', { timeout: 3000 });
      results.coingecko = 'OK';
    } catch (e) { results.coingecko = 'ERROR'; }

    // TradingView (Port Check)
    try {
      // Try a lightweight request to the default debug port info endpoint
      await axios.get('http://localhost:9222/json/version', { timeout: 500 });
      results.tradingview = 'OK';
    } catch (e) { 
      results.tradingview = 'ERROR'; 
    }

    // AI
    try {
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('ai_key') as { value: string } | undefined;
      const apiKey = row?.value || process.env.GEMINI_API_KEY;
      if (apiKey && apiKey.length > 10) {
        results.ai = 'OK';
      } else {
        results.ai = 'ERROR';
      }
    } catch (e) { results.ai = 'ERROR'; }

    res.json(results);
  });

  // Settings Management
  app.get('/api/settings', (req, res) => {
    try {
      const rows = db.prepare('SELECT * FROM settings').all() as { key: string, value: string }[];
      const settings: Record<string, string> = {};
      rows.forEach(row => { settings[row.key] = row.value; });
      res.json(settings);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/settings', (req, res) => {
    try {
      const settings = req.body;
      const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
      db.transaction(() => {
        Object.entries(settings).forEach(([key, value]) => {
          upsert.run(key, typeof value === 'string' ? value : JSON.stringify(value));
        });
      })();
      res.json({ status: 'success' });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // AI Analysis Persistence
  app.get('/api/ai/analysis/:coinId', (req, res) => {
    const { coinId } = req.params;
    try {
      const analysis = db.prepare(`
        SELECT *, strftime('%Y-%m-%dT%H:%M:%SZ', timestamp) as timestamp 
        FROM ai_analysis 
        WHERE coin_id = ? 
        ORDER BY timestamp DESC LIMIT 1
      `).get(coinId);
      res.json(analysis || null);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ai/analysis/:coinId', (req, res) => {
    const { coinId } = req.params;
    const { summary, full_report, score, trend, risk, model, instruction } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO ai_analysis (coin_id, summary, full_report, score, trend, risk, model, instruction)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(coinId, summary, full_report, score, trend, risk, model, instruction);
      res.json({ status: 'success', id: info.lastInsertRowid });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // AI Chat History
  app.get('/api/ai/chats/:analysisId', (req, res) => {
    const { analysisId } = req.params;
    try {
      const chats = db.prepare('SELECT * FROM ai_chats WHERE analysis_id = ? ORDER BY timestamp ASC').all(analysisId);
      res.json(chats);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ai/chats/:analysisId', (req, res) => {
    const { analysisId } = req.params;
    const { role, content } = req.body;
    try {
      db.prepare('INSERT INTO ai_chats (analysis_id, role, content) VALUES (?, ?, ?)').run(analysisId, role, content);
      res.json({ status: 'success' });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // TradingView Watchlist Sync
  app.post('/api/sync/tradingview', async (req, res) => {
    try {
      const symbols = ['BTC', 'ETH', 'SOL', 'DOT', 'LINK', 'PEPE', 'TON', 'SUI', 'AVAX']; 
      db.transaction(() => {
        const insert = db.prepare('INSERT OR IGNORE INTO coins (id, symbol, name, category) VALUES (?, ?, ?, ?)');
        for (const symbol of symbols) {
          insert.run(symbol.toLowerCase(), symbol, symbol, 'TV Sync');
        }
      })();
      res.json({ status: 'success', count: symbols.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Manual Trigger for updates
  app.post('/api/coins/refresh', async (req, res) => {
    try {
      // In a real app, this would call providers
      res.json({ status: 'Refresh triggered' });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Deep Analysis Route
  app.post('/api/coins/:id/analyze', async (req, res) => {
    const { id } = req.params;
    const start = Date.now();
    logger.info(`START Deep Analysis for ${id}`);
    try {
      const report = await performDeepAnalysis(id);
      logger.info(`FINISH Deep Analysis for ${id} (${Date.now() - start}ms)`);
      res.json(report);
    } catch (e: any) {
      logger.error(`FAILED Deep Analysis for ${id}`, e);
      res.status(500).json({ error: e.message });
    }
  });

  // Market Stats (Mocked or proxy to CG)
  app.get('/api/market/global', async (req, res) => {
    try {
      // In a real app, fetch from CoinGecko or Binance
      res.json({
        btc_trend: 'Bullish',
        eth_trend: 'Bullish',
        altseason_idx: 45,
        market_risk: 'Medium',
        sentiment: 'Greed',
        last_updated: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch market stats' });
    }
  });

  // TradingView Real-time OHLC
  app.get('/api/tv/ohlc/:symbol', async (req, res) => {
    const { symbol } = req.params;
    try {
      if (!tvProvider) return res.status(500).json({ error: 'TV Provider not initialized' });
      const data = await tvProvider.getOHLC(symbol.toUpperCase());
      if (data) {
        res.json(data);
      } else {
        res.status(404).json({ error: 'Could not fetch OHLC from TV' });
      }
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Coins List
  app.get('/api/coins', (req, res) => {
    try {
      const coins = db.prepare(`
        SELECT c.*, s.price, s.price_change_24h, s.score, s.trend, s.risk, s.volume_24h, 
               strftime('%Y-%m-%dT%H:%M:%SZ', s.timestamp) as last_snapshot
        FROM coins c
        LEFT JOIN (
          SELECT * FROM snapshots ORDER BY timestamp DESC LIMIT 100
        ) s ON c.id = s.coin_id
        GROUP BY c.id
      `).all();
      res.json(coins);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Coin Detail
  app.get('/api/coins/:id', (req, res) => {
    const { id } = req.params;
    try {
      const coin = db.prepare('SELECT * FROM coins WHERE id = ?').get(id);
      const snapshot = db.prepare(`
        SELECT *, strftime('%Y-%m-%dT%H:%M:%SZ', timestamp) as timestamp FROM snapshots 
        WHERE coin_id = ? ORDER BY timestamp DESC LIMIT 1
      `).get(id);
      const history = db.prepare(`
        SELECT *, strftime('%Y-%m-%dT%H:%M:%SZ', timestamp) as timestamp FROM snapshots 
        WHERE coin_id = ? ORDER BY timestamp DESC LIMIT 30
      `).all(id);
      
      res.json({ coin, snapshot, history });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Binance Proxy (Optional, for live prices)
  app.get('/api/proxy/binance/ticker', async (req, res) => {
    const { symbol } = req.query;
    try {
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
      res.json(response.data);
    } catch (error) {
       res.status(500).json({ error: 'Binance proxy error' });
    }
  });

  // --- VITE MIDDLEWARE ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crypto Terminal Server running at http://localhost:${PORT}`);
  });

  // Handle unhandled Rejections
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at promise', { promise, reason });
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    // Graceful shutdown if needed, but for now we log
  });
}

startServer();
