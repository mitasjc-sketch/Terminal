/**
 * Basic scoring engine for crypto assets
 * Score 0-100 based on various metrics
 */

export interface ScoringMetrics {
  trend: 'Bullish' | 'Bearish' | 'Neutral';
  rsi_14: number;
  volume_vs_avg: number;
  funding_rate: number;
  relative_strength_btc: number;
}

export function calculateScore(metrics: ScoringMetrics): number {
  let score = 50; // Base score

  // 1. Trend Factor (Weight: 30)
  if (metrics.trend === 'Bullish') score += 15;
  if (metrics.trend === 'Bearish') score -= 15;

  // 2. Relative Strength BTC (Weight: 20)
  score += metrics.relative_strength_btc * 10; // Scaling factor

  // 3. RSI Factor (Weight: 15)
  // Overbought (RSI > 70) is risky, but high RSI in bull market can be good strength
  if (metrics.rsi_14 > 70) {
    if (metrics.trend === 'Bullish') score += 5; // Strength
    else score -= 10; // Overextended
  } else if (metrics.rsi_14 < 30) {
    score -= 10; // Weakness
  } else {
    score += 5; // Healthy
  }

  // 4. Volume Factor (Weight: 20)
  if (metrics.volume_vs_avg > 1.5) score += 10;
  if (metrics.volume_vs_avg < 0.5) score -= 10;

  // 5. Funding Rate (Weight: 15)
  // Extremely high funding - risk of leverage shakeout
  if (metrics.funding_rate > 0.05) score -= 10;
  if (metrics.funding_rate < 0) score += 5; // Short squeeze potential

  // Clamp 0-100
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function getRiskLevel(score: number): 'Low' | 'Medium' | 'High' {
  if (score > 75) return 'Low'; // Strength is low risk for continuation
  if (score > 40) return 'Medium';
  return 'High';
}
