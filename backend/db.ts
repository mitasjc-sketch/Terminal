import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'crypto_terminal.db');
const db = new Database(dbPath);

// Initialize Tables
export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS coins (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      name TEXT,
      is_favorite INTEGER DEFAULT 0,
      is_hidden INTEGER DEFAULT 0,
      category TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coin_id TEXT,
      price REAL,
      price_change_24h REAL,
      volume_24h REAL,
      market_cap REAL,
      fdv REAL,
      rsi_15m REAL,
      rsi_1h REAL,
      rsi_4h REAL,
      rsi_1d REAL,
      trend TEXT,
      risk TEXT,
      score INTEGER,
      funding_rate REAL,
      open_interest REAL,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(coin_id) REFERENCES coins(id)
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coin_id TEXT,
      type TEXT, -- 'news', 'unlock', 'other'
      title TEXT,
      content TEXT,
      url TEXT,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(coin_id) REFERENCES coins(id)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coin_id TEXT,
      condition TEXT, -- e.g., 'price > 50000', 'score > 80'
      is_active INTEGER DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(coin_id) REFERENCES coins(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS ai_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coin_id TEXT,
      summary TEXT,
      full_report TEXT,
      score INTEGER,
      trend TEXT,
      risk TEXT,
      model TEXT,
      instruction TEXT,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(coin_id) REFERENCES coins(id)
    );

    CREATE TABLE IF NOT EXISTS ai_chats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id INTEGER,
      role TEXT, -- 'user' or 'model'
      content TEXT,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(analysis_id) REFERENCES ai_analysis(id) ON DELETE CASCADE
    );
  `);

  // Seed default coins if empty
  const count = db.prepare('SELECT COUNT(*) as count FROM coins').get() as { count: number };
  if (count.count === 0) {
    const insert = db.prepare('INSERT INTO coins (id, symbol, name, category) VALUES (?, ?, ?, ?)');
    insert.run('btc', 'BTC', 'Bitcoin', 'Large Cap');
    insert.run('eth', 'ETH', 'Ethereum', 'Large Cap');
    insert.run('sol', 'SOL', 'Solana', 'L1');
    insert.run('bnb', 'BNB', 'Binance Coin', 'Exchange');
    insert.run('doge', 'DOGE', 'Dogecoin', 'Meme');

    // Seed some snapshots
    const insertSnapshot = db.prepare(`
      INSERT INTO snapshots (coin_id, price, price_change_24h, score, trend, risk, volume_24h) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertSnapshot.run('btc', 65432.10, 2.5, 85, 'Bullish', 'Low', 35000000000);
    insertSnapshot.run('eth', 3456.78, 1.2, 78, 'Bullish', 'Low', 15000000000);
    insertSnapshot.run('sol', 145.67, -3.4, 65, 'Neutral', 'Medium', 5000000000);
    insertSnapshot.run('bnb', 580.12, 0.5, 72, 'Bullish', 'Low', 2000000000);
    insertSnapshot.run('doge', 0.16, 5.2, 55, 'Bullish', 'High', 1000000000);
  }
}

export default db;
