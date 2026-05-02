import db from '../db.js';
import axios from 'axios';

/**
 * Deep Analysis Service
 * Implements Step 1 - Step 6 of the analytical framework
 */

export interface AnalysisReport {
  id: string;
  symbol: string;
  timestamp: string;
  marketContext: MarketContext;
  coinData: CoinData;
  scores: Scores;
  probabilities: Probabilities;
  summary: string;
  raw: any;
}

interface MarketContext {
  btcTrend: string;
  btcDominance: number;
  total3Trend: string;
  riskMode: 'Risk ON' | 'Risk OFF' | 'Neutral';
  altseasonScore: number;
  breadth: { growing: number; falling: number };
}

interface CoinData {
  price: number;
  change24h: number;
  volume24h: number;
  marketCap: number;
  fdv: number;
  circulatingSupply: number;
  technical: {
    rsi1h: number;
    rsi4h: number;
    rsi1d: number;
    trend1h: string;
    trend4h: string;
    trend1d: string;
  };
  derivatives: {
    fundingRate: number;
    openInterest: number;
    longShortRatio: number;
  };
}

interface Scores {
  trend: number;
  momentum: number;
  volume: number;
  risk: number;
  relativeStrength: number;
  marketContext: number;
  final: number;
}

interface Probabilities {
  breakout: number;
  pullback: number;
  continuation: number;
}

export async function performDeepAnalysis(coinId: string): Promise<AnalysisReport> {
  const coin = db.prepare('SELECT * FROM coins WHERE id = ?').get(coinId) as any;
  if (!coin) throw new Error('Coin not found');

  // STEP 1: Market Context
  // In a real app we fetch from CG/TV. Here we simulate/use DB globals
  const marketContext = await fetchMarketContext();

  // STEP 2: Coin Data (Simulate aggregation from multiple sources)
  const coinData = await fetchCoinData(coin.symbol);

  // STEP 3: Normalization (Integrated in Step 2 for this version)

  // STEP 4: Mathematical Analysis
  const scores = calculateDeepScores(coinData, marketContext);
  const probabilities = calculateProbabilities(coinData, scores);

  // STEP 5: Summary Generation
  const summary = generateSummary(coin.symbol, scores, marketContext, probabilities);

  const report: AnalysisReport = {
    id: coinId,
    symbol: coin.symbol,
    timestamp: new Date().toISOString(),
    marketContext,
    coinData,
    scores,
    probabilities,
    summary,
    raw: { /* original raw responses */ }
  };

  return report;
}

async function fetchMarketContext(): Promise<MarketContext> {
  // Mocking market breadth
  return {
    btcTrend: 'Bullish',
    btcDominance: 52.4,
    total3Trend: 'Neutral',
    riskMode: 'Risk ON',
    altseasonScore: 45,
    breadth: { growing: 65, falling: 35 }
  };
}

async function fetchCoinData(symbol: string): Promise<CoinData> {
  // Simulator for aggregated data from TV/Binance/CG
  return {
    price: 65241.20,
    change24h: 3.42,
    volume24h: 38400000000,
    marketCap: 1280000000000,
    fdv: 1350000000000,
    circulatingSupply: 19700000,
    technical: {
      rsi1h: 64.5,
      rsi4h: 59.2,
      rsi1d: 54.8,
      trend1h: 'Bullish',
      trend4h: 'Bullish',
      trend1d: 'Bullish'
    },
    derivatives: {
      fundingRate: 0.0125,
      openInterest: 842000000,
      longShortRatio: 1.52
    }
  };
}

function calculateDeepScores(data: CoinData, market: MarketContext): Scores {
  // STEP 4: Mathematical Analysis
  
  // Trend Score based on alignment
  let trendScore = 50;
  if (data.technical.trend1d === 'Bullish') trendScore += 20;
  if (data.technical.trend4h === 'Bullish') trendScore += 10;
  if (data.technical.rsi1d > 50) trendScore += 10;

  // Momentum Score
  let momentumScore = Math.min(100, (data.technical.rsi1h + data.technical.rsi4h) / 1.3);

  // Volume Score
  let volumeScore = Math.min(100, (data.volume24h / 1e9) * 2);

  // Risk Score (Inverse)
  let riskScore = 100 - (Math.abs(data.technical.rsi1d - 50) + (data.change24h > 10 ? 30 : 0));

  // RS Score
  let rsScore = 50 + (data.change24h > 1 ? 20 : -10);

  // Market Context
  let mktScore = market.riskMode === 'Risk ON' ? 85 : 50;
  
  const final = Math.round((trendScore * 0.3) + (momentumScore * 0.2) + (volumeScore * 0.15) + (riskScore * 0.15) + (rsScore * 0.2));

  return { 
    trend: Math.round(trendScore), 
    momentum: Math.round(momentumScore), 
    volume: Math.round(volumeScore), 
    risk: Math.round(riskScore), 
    relativeStrength: Math.round(rsScore), 
    marketContext: mktScore, 
    final 
  };
}

function calculateProbabilities(data: CoinData, scores: Scores): Probabilities {
  // Simple probability model based on scores and trend
  let breakout = 30;
  if (scores.momentum > 70 && scores.trend > 70) breakout = 75;
  
  let pullback = 20;
  if (data.technical.rsi1h > 75) pullback = 65;

  let continuation = 50;
  if (scores.trend > 60) continuation = 70;

  return { breakout, pullback, continuation };
}

function generateSummary(symbol: string, scores: Scores, market: MarketContext, probs: Probabilities): string {
  let text = `${symbol} демонстрирует `;
  if (scores.final > 80) text += "исключительную силу";
  else if (scores.final > 60) text += "умеренный бычий настрой";
  else text += "неопределенность";

  text += `. Рыночный контекст (${market.riskMode}) `;
  text += market.riskMode === 'Risk ON' ? "способствует росту." : "сдерживает агрессивные покупки.";
  
  if (probs.breakout > 60) text += " Высокая вероятность локального прорыва.";
  if (probs.pullback > 60) text += " Актив перегрет, возможен откат перед продолжением.";

  return text;
}
