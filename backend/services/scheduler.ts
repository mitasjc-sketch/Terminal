import cron from 'node-cron';
import db from '../db.js';
import { calculateScore, getRiskLevel } from './analytics.js';

/**
 * Background Scheduler for live data updates
 */

export function startScheduler() {
  // LIVE: Every minute (Simulated)
  cron.schedule('* * * * *', async () => {
    console.log('[Scheduler] Running LIVE update...');
    // In a real app, you would fetch from Binance/CG here
    updateMarketSnapshots();
  });

  // PERIODIC: Every hour
  cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Running PERIODIC deep scan...');
    // Perform scoring, RSI calculation, etc.
  });
}

async function updateMarketSnapshots() {
  const coins = db.prepare('SELECT * FROM coins').all() as any[];
  
  for (const coin of coins) {
    // Generate some random movement for demo
    const lastSnapshot = db.prepare('SELECT * FROM snapshots WHERE coin_id = ? ORDER BY timestamp DESC LIMIT 1').get(coin.id) as any;
    
    if (!lastSnapshot) continue;

    const newPrice = lastSnapshot.price * (1 + (Math.random() * 0.01 - 0.005));
    const newChange = lastSnapshot.price_change_24h + (Math.random() * 0.2 - 0.1);
    
    const score = calculateScore({
      trend: lastSnapshot.trend,
      rsi_14: lastSnapshot.rsi_14 || 50,
      volume_vs_avg: 1.2,
      funding_rate: 0.01,
      relative_strength_btc: 0.5
    });

    db.prepare(`
      INSERT INTO snapshots (coin_id, price, price_change_24h, score, trend, risk, volume_24h)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      coin.id, 
      newPrice, 
      newChange, 
      score, 
      lastSnapshot.trend, 
      getRiskLevel(score), 
      lastSnapshot.volume_24h
    );
  }
}
