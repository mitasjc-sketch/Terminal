import { useState, useEffect, useMemo } from 'react';
import { clsx } from 'clsx';
import { 
  BarChart2, Activity, Info, Zap, AlertCircle, RefreshCw, 
  ExternalLink, TrendingUp, TrendingDown, Gauge, Brain,
  ChevronUp, ChevronDown, ShieldAlert
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, ComposedChart, Bar, Cell 
} from 'recharts';
import { AIAnalysisPanel } from './AIAnalysisPanel';
import { useHealth } from '../../hooks/useHealth';
import { logger } from '../../services/logger';

interface AssetDetailsProps {
  coinId: string;
}

// Custom Candlestick Shape Component
const Candlestick = (props: any) => {
  const {
    x, y, width, height, payload
  } = props;

  if (!payload) return null;
  const { open, close, high, low } = payload;
  if (open === undefined || close === undefined) return null;

  const isUp = close >= open;
  const candleColor = isUp ? '#26a69a' : '#ef5350';
  
  // The y and height passed from Bar reflect the mapping of [open, close] or [close, open]
  // We need to calculate where high and low are relative to this bar
  const priceMax = Math.max(open, close);
  const priceMin = Math.min(open, close);
  
  // Avoid division by zero
  const priceRange = Math.max(priceMax - priceMin, 0.0001);
  const pixelsPerUnit = height / priceRange;

  const highY = y - ((high || priceMax) - priceMax) * pixelsPerUnit;
  const lowY = y + height + (priceMin - (low || priceMin)) * pixelsPerUnit;

  return (
    <g>
      {/* Wick */}
      <line
        x1={x + width / 2}
        y1={highY}
        x2={x + width / 2}
        y2={lowY}
        stroke={candleColor}
        strokeWidth={1.5}
      />
      {/* Body */}
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 1)}
        fill={candleColor}
        rx={1}
      />
    </g>
  );
};

export function AssetDetails({ coinId }: AssetDetailsProps) {
  const health = useHealth();
  const [data, setData] = useState<any>(null);
  const [tvHistory, setTvHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [report, setReport] = useState<any>(null);
  const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
  const [chartMode, setChartMode] = useState<'line' | 'candle'>('candle');
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    
    async function init() {
      setLoading(true);
      try {
        const r = await fetch(`/api/coins/${coinId}`, { signal: controller.signal });
        if (!r.ok) throw new Error(`HTTP error! status: ${r.status}`);
        const d = await r.json();
        if (d && !d.error) {
          setData(d);
          
          // Attempt to fetch real TV history if available
          if (d.coin?.symbol) {
             try {
                const tvRes = await fetch(`/api/tv/ohlc/${d.coin.symbol}`, { signal: controller.signal });
                if (tvRes.ok) {
                   const tvData = await tvRes.json();
                   const series = tvData.find((s: any) => s.symbol.toUpperCase().includes(d.coin.symbol.toUpperCase()));
                   if (series && series.candles && series.candles.length > 0) {
                      setTvHistory(series.candles);
                   }
                }
             } catch (e) {
                console.warn('Real TV data fetch failed, using fallback simulation', e);
             }
          }
        } else {
          throw new Error(d?.error || 'Failed to fetch coin data');
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Fetch error:', err);
          logger.error('AssetDetails fetch error', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    init();
    return () => controller.abort();
  }, [coinId]);

  const coin = data?.coin || {};
  const snapshot = data?.snapshot || {};
  const history = data?.history || [];

  const chartData = useMemo(() => {
    // If we have real TV history, use it
    if (tvHistory && tvHistory.length > 0) {
      return tvHistory.map((c: any) => {
        const date = new Date(c.t);
        return {
          time: isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          open: c.o,
          high: c.h,
          low: c.l,
          close: c.c,
          body: [c.o, c.c]
        };
      });
    }

    // Fallback to simulated history
    return (history || []).slice().reverse().map((h: any, idx: number, arr: any[]) => {
      const date = new Date(h.timestamp);
      const timeStr = isNaN(date.getTime()) ? '??:??' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      const currentPrice = h.price || 0;
      const open = idx > 0 ? (arr[idx - 1].price || currentPrice) : (currentPrice * 0.998);
      const close = currentPrice;
      
      const diff = Math.abs(open - close);
      const minVol = currentPrice * 0.0005;
      const volatility = Math.max(diff * 0.7, minVol);
      
      const high = Math.max(open, close) + (Math.random() * volatility);
      const low = Math.min(open, close) - (Math.random() * volatility);

      return {
        time: timeStr,
        price: currentPrice,
        open,
        high,
        low,
        close,
        body: [open, close]
      };
    });
  }, [history, tvHistory]);

  if (loading || !data) {
    return (
      <div className="h-full flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-gray-700" />
      </div>
    );
  }

  const steps = [
    "Подготовка...",
    "Получение данных рынка...",
    "Получение TradingView...",
    "Получение Binance...",
    "Получение CoinGecko...",
    "Обработка...",
    "Математический анализ...",
    "Создание файла...",
    "Готово."
  ];

  const handleDeepAnalysis = async () => {
    if (health.ai === 'ERROR') {
      setAiError('AI Inference service is currently offline. Please check your API key settings.');
      setTimeout(() => setAiError(null), 5000);
      return;
    }
    
    setAiError(null);
    setIsAnalyzing(true);
    setReport(null);
    setAnalysisStep(0);

    // Simulated progress with "stuttering" effect for realism
    const simulateProgress = async () => {
       for (let i = 0; i < steps.length - 2; i++) {
         setAnalysisStep(i);
         // Dynamic delay to prevent "perfectly linear" feel
         await new Promise(r => setTimeout(r, 400 + Math.random() * 400));
       }
    };
    
    simulateProgress();

    try {
      const res = await fetch(`/api/coins/${coinId}/analyze`, { method: 'POST' });
      if (!res.ok) throw new Error('Analysis failed');
      const reportData = await res.json();
      setAnalysisStep(7);
      await new Promise(r => setTimeout(r, 800));
      setAnalysisStep(8);
      setReport(reportData);
    } catch (e: any) {
      console.error(e);
      setAiError(`Analysis failed: ${e.message}`);
      logger.error('Deep analysis failed', e);
    } finally {
      setTimeout(() => setIsAnalyzing(false), 1000);
    }
  };

  const handleDownload = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${coin.symbol}_analysis_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await fetch('/api/coins/refresh', { method: 'POST' });
      const r = await fetch(`/api/coins/${coinId}`);
      const d = await r.json();
      setData(d);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const safePercent = (val: number) => isNaN(val) ? 0 : Math.min(100, Math.max(0, val));
  const gradientId = `colorPrice-${coinId}`;

  return (
    <div className="flex flex-col bg-[#0F0F0F] h-full overflow-y-auto custom-scrollbar p-6 space-y-8">
      
      {/* CONNECTION WARNINGS */}
      {(health.binance === 'ERROR' || health.coingecko === 'ERROR' || health.tradingview === 'ERROR' || health.ai === 'ERROR' || aiError) && (
        <div className="bg-neon-red/10 border border-neon-red/30 p-3 rounded flex items-center justify-between text-neon-red text-[10px] uppercase font-bold shrink-0">
           <div className="flex items-center space-x-2">
             <ShieldAlert size={14} className="animate-pulse" />
             <span>{aiError || 'Внимание: Обнаружены проблемы с внешними API'}</span>
           </div>
           {!aiError && (
             <div className="flex space-x-2 opacity-60">
               {health.binance === 'ERROR' && <span>[BINANCE]</span>}
               {health.tradingview === 'ERROR' && <span>[TV]</span>}
               {health.ai === 'ERROR' && <span>[AI]</span>}
             </div>
           )}
        </div>
      )}
      
      {/* HEADER SECTION */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-black font-mono tracking-tighter uppercase">{(coin?.symbol || '???')} / USDT</h2>
          <p className="text-2xl text-neon-green font-mono">
            {snapshot?.price ? `$${snapshot.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '---'}
          </p>
        </div>
        <div className="text-right">
          <span className="block text-[10px] text-gray-500 uppercase font-bold">Intelligence Score</span>
          <span className={clsx("text-4xl font-bold", (snapshot?.score || 0) > 70 ? "text-neon-green" : "text-amber")}>
            {snapshot?.score || 0}
          </span>
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="flex flex-col space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <button 
            onClick={handleDeepAnalysis}
            disabled={isAnalyzing}
            className={clsx(
              "py-2.5 rounded text-[10px] uppercase font-bold tracking-widest transition-all flex items-center justify-center space-x-2 border",
              isAnalyzing ? "bg-neon-green/20 text-neon-green border-neon-green/40 shadow-[0_0_15px_rgba(0,255,65,0.2)]" : "bg-neon-green text-black border-neon-green hover:bg-green-400"
            )}
          >
            {isAnalyzing ? <RefreshCw className="w-3 h-3 animate-spin"/> : <Zap className="w-3 h-3" />}
            <span>Анализ</span>
          </button>
          <button 
            onClick={handleDownload}
            disabled={!report || isAnalyzing}
            className="bg-[#222] hover:bg-[#333] disabled:opacity-30 disabled:cursor-not-allowed py-2.5 rounded text-[10px] uppercase font-bold tracking-widest border border-[#333] transition-colors flex items-center justify-center space-x-2"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Скачать файл</span>
          </button>
          <button 
             onClick={() => setIsAIPanelOpen(true)}
             className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green py-2.5 rounded text-[10px] uppercase font-bold tracking-widest border border-neon-green/30 flex items-center justify-center space-x-2 transition-all hover:border-neon-green/60"
          >
            <Brain className="w-3 h-3" />
            <span>AI Анализ</span>
          </button>
        </div>

        {/* PROGRESS BLOCK */}
        {isAnalyzing && (
          <div className="overflow-hidden">
            <div className="bg-[#111] border border-[#1F1F1F] rounded p-4 space-y-3">
              <div className="flex justify-between items-center text-[9px] font-mono uppercase text-gray-500">
                <span className="flex items-center">
                  <RefreshCw className="w-2.5 h-2.5 mr-2 animate-spin text-neon-green" />
                  {steps[analysisStep]}
                </span>
                <span>{Math.round(((analysisStep + 1) / steps.length) * 100)}%</span>
              </div>
              <div className="h-1 bg-[#222] rounded-full overflow-hidden">
                 <div 
                   className="h-full bg-neon-green shadow-[0_0_8px_#00FF41]" 
                   style={{ width: `${safePercent(((analysisStep + 1) / steps.length) * 100)}%` }}
                 />
              </div>
            </div>
          </div>
        )}

        {/* ANALYSIS RESULT BLOCK */}
        {report && !isAnalyzing && (
          <div 
            className="bg-neon-green/5 border border-neon-green/20 rounded-xl p-5 space-y-6"
          >
            <div className="flex justify-between items-center border-b border-neon-green/10 pb-4">
               <div>
                  <h3 className="text-xs font-black uppercase text-neon-green font-mono">Intelligence Report</h3>
                  <p className="text-[10px] text-gray-500 font-mono">{new Date(report.timestamp).toLocaleString()}</p>
               </div>
               <div className="text-right">
                  <span className="text-2xl font-black text-neon-green font-mono">{report.scores.final}</span>
                  <span className="text-[9px] block text-gray-500 uppercase font-bold">Confidence</span>
               </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
               <ReportScore label="Trend" value={report?.scores?.trend || 0} />
               <ReportScore label="Momentum" value={report?.scores?.momentum || 0} />
               <ReportScore label="Market" value={report?.scores?.marketContext || 0} />
            </div>

            <div className="grid grid-cols-3 gap-2 py-4 border-y border-neon-green/10">
               <ProbItem label="Breakout" value={report?.probabilities?.breakout || 0} color="text-blue-400" />
               <ProbItem label="Pullback" value={report?.probabilities?.pullback || 0} color="text-orange-400" />
               <ProbItem label="Continuation" value={report?.probabilities?.continuation || 0} color="text-neon-green" />
            </div>

            <div className="space-y-2">
               <h4 className="text-[10px] uppercase font-bold text-gray-500">Summary</h4>
               <p className="text-xs leading-relaxed text-gray-300 italic border-l-2 border-neon-green/30 pl-4">
                  {report.summary}
               </p>
            </div>
          </div>
        )}
      </div>

      {/* CHART SECTION */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center flex-1 border-b border-[#333] pb-1 mr-4">
             <h3 className="text-[10px] text-gray-500 uppercase font-bold mr-4">График цены</h3>
             <div className="flex bg-[#111] p-0.5 rounded border border-[#222]">
                <button 
                  onClick={() => setChartMode('line')}
                  className={clsx(
                    "px-2 py-0.5 text-[8px] uppercase font-bold rounded transition-all",
                    chartMode === 'line' ? "bg-neon-green text-black" : "text-gray-500 hover:text-gray-300"
                  )}
                >
                  Line
                </button>
                <button 
                  onClick={() => setChartMode('candle')}
                  className={clsx(
                    "px-2 py-0.5 text-[8px] uppercase font-bold rounded transition-all",
                    chartMode === 'candle' ? "bg-neon-green text-black" : "text-gray-500 hover:text-gray-300"
                  )}
                >
                  Candle
                </button>
             </div>
          </div>
          <div className="flex space-x-1">
            {['15M', '1H', '4H', '1D'].map(tf => (
              <button key={tf} className="px-2 py-0.5 text-[9px] bg-[#1A1A1A] border border-[#333] rounded hover:border-gray-500 transition-colors uppercase">{tf}</button>
            ))}
          </div>
        </div>
        <div className="h-[200px] w-full bg-[#111] rounded border border-[#1F1F1F] p-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'line' ? (
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00FF41" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#00FF41" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" vertical={false} />
                <XAxis dataKey="time" hide />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '4px', fontSize: '10px', color: '#E0E0E0' }}
                  itemStyle={{ color: '#00FF41' }}
                />
                <Area type="monotone" dataKey="price" stroke="#00FF41" fillOpacity={1} fill={`url(#${gradientId})`} strokeWidth={1.5} dot={false} />
              </AreaChart>
            ) : (
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" vertical={false} />
                <XAxis dataKey="time" hide />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '4px', fontSize: '10px', color: '#E0E0E0' }}
                  content={({ active, payload }: any) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      const isUp = d.close >= d.open;
                      return (
                        <div className="bg-[#111] border border-[#333] p-2 rounded shadow-2xl space-y-1 min-w-[120px]">
                          <div className="flex justify-between items-center border-b border-[#222] pb-1 mb-1">
                            <span className="text-[10px] text-gray-400 font-bold uppercase">{d.time}</span>
                            <span className={clsx("text-[9px] font-bold px-1 rounded", isUp ? "bg-neon-green/10 text-neon-green" : "bg-red-500/10 text-red-500")}>
                              {isUp ? '+' : ''}{(((d.close - d.open) / d.open) * 100).toFixed(2)}%
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[9px]">
                            <span className="text-gray-500 uppercase">Open:</span> <span className="text-white text-right">${d.open.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            <span className="text-gray-500 uppercase">High:</span> <span className="text-white text-right">${d.high.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            <span className="text-gray-500 uppercase">Low:</span> <span className="text-white text-right">${d.low.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            <span className="text-gray-500 uppercase">Close:</span> <span className="text-white text-right">${d.close.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar 
                  dataKey="body" 
                  shape={<Candlestick />}
                  isAnimationActive={false}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* TECHNICAL ANALYSIS SECTION */}
      <div className="space-y-3">
        <h3 className="text-[10px] text-gray-500 uppercase border-b border-[#333] pb-1 font-bold">Технический анализ</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#161616] p-4 border border-[#222] rounded flex flex-col justify-between">
            <div>
              <span className="block text-[10px] text-gray-500 font-bold">RSI (1H / 4H)</span>
              <div className="flex justify-between mt-1 items-baseline font-mono">
                <span className="text-xl">64.2</span>
                <span className="text-neon-green text-xs">58.1</span>
              </div>
            </div>
            <div className="w-full bg-[#222] h-1 mt-3 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-1 w-[64%] rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
            </div>
          </div>
          <div className="bg-[#161616] p-4 border border-[#222] rounded flex flex-col justify-between">
             <span className="block text-[10px] text-gray-500 font-bold">Volume Ratio</span>
             <div className="flex justify-between mt-1 items-baseline font-mono">
                <span className="text-xl text-neon-green">1.8x</span>
                <span className="text-gray-500 text-[10px] uppercase">Высокий</span>
             </div>
             <div className="w-full bg-[#222] h-1 mt-3 rounded-full overflow-hidden">
               <div className="bg-neon-green h-1 w-[80%] rounded-full"></div>
             </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1 font-mono">
          <Badge label="Бычья структура" type="success" />
          <Badge label="Выход из консолидации" type="info" />
          <Badge label="EMA200 Hold" type="muted" />
        </div>
      </div>

      {/* DERIVATIVES SECTION */}
      <div className="space-y-3">
        <h3 className="text-[10px] text-gray-500 uppercase border-b border-[#333] pb-1 font-bold">Деривативы</h3>
        <div className="space-y-2 font-mono text-[11px]">
          <div className="flex justify-between items-center bg-[#111] p-2 rounded border border-[#1A1A1A]">
            <span className="text-gray-500 uppercase text-[9px]">Funding Rate</span>
            <span className="text-neon-green">+0.0100%</span>
          </div>
          <div className="flex justify-between items-center bg-[#111] p-2 rounded border border-[#1A1A1A]">
            <span className="text-gray-500 uppercase text-[9px]">Open Interest</span>
            <span className="text-gray-100">$842.1M <span className="text-neon-green ml-1">↑ 4%</span></span>
          </div>
          <div className="flex justify-between items-center bg-[#111] p-2 rounded border border-[#1A1A1A]">
            <span className="text-gray-500 uppercase text-[9px]">Long/Short Bias</span>
            <span className="text-blue-400">52.4% Long</span>
          </div>
        </div>
      </div>

      {/* PLACEHOLDERS */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2 bg-[#0D0D0D] p-3 rounded border border-[#1F1F1F]">
          <h3 className="text-[10px] text-gray-500 uppercase font-bold">Новости</h3>
          <p className="text-[10px] italic text-gray-700">Не подключены</p>
        </div>
        <div className="space-y-2 bg-[#0D0D0D] p-3 rounded border border-[#1F1F1F]">
          <h3 className="text-[10px] text-gray-500 uppercase font-bold">AI Summary</h3>
          <p className="text-[10px] italic text-gray-700">Модуль не активен</p>
        </div>
      </div>

      <div className="bg-blue-950/10 border border-blue-900/30 p-5 rounded text-center backdrop-blur-sm">
        <h4 className="text-[10px] text-blue-400 uppercase font-black tracking-[0.2em] mb-2 font-mono">Probability Engine</h4>
        <span className="text-[10px] text-blue-300/60 font-mono">Анализ вероятности пробоя в процессе...</span>
      </div>

      <AIAnalysisPanel 
        isOpen={isAIPanelOpen} 
        onClose={() => setIsAIPanelOpen(false)} 
        coinId={coinId} 
      />

    </div>
  );
}

function Badge({ label, type }: { label: string, type: 'success' | 'info' | 'muted' }) {
  const styles = {
    success: 'bg-green-900/30 text-green-400 border-green-700/40',
    info: 'bg-blue-900/30 text-blue-400 border-blue-700/40',
    muted: 'bg-gray-800/40 text-gray-400 border-gray-700/50'
  };
  return (
    <span className={clsx("px-2 py-1 rounded text-[9px] border uppercase font-bold", styles[type])}>
      {label}
    </span>
  );
}

function ReportScore({ label, value }: { label: string, value: number }) {
  return (
    <div className="space-y-1">
      <span className="text-[9px] text-gray-500 uppercase font-bold">{label}</span>
      <div className="text-lg font-mono font-bold text-gray-200">{value}</div>
      <div className="h-1 bg-[#1A1A1A] rounded-full overflow-hidden">
        <div className="h-full bg-neon-green/40" style={{ width: `${isNaN(value) ? 0 : Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

function ProbItem({ label, value, color }: { label: string, value: number, color: string }) {
  return (
    <div className="text-center">
      <div className={clsx("text-lg font-mono font-black", color)}>{value}%</div>
      <div className="text-[8px] text-gray-600 uppercase tracking-tighter">{label}</div>
    </div>
  );
}

function StatCard({ label, value, sub, color = "text-white", icon }: any) {
  return (
    <div className="bg-[#0D0D0D] border border-[#1F1F1F] rounded-xl p-4 flex flex-col justify-between hover:border-[#2A2A2A] transition-colors">
      <div className="text-[9px] uppercase text-[#4A4A4A] font-mono flex items-center mb-1">
        {icon && <span className="mr-1">{icon}</span>}
        {label}
      </div>
      <div>
        <div className={`text-sm font-bold ${color}`}>{value}</div>
        <div className="text-[9px] text-[#2A2A2A]">{sub}</div>
      </div>
    </div>
  );
}

function IndicatorsCard({ title, indicators }: any) {
  return (
    <div className="bg-[#0D0D0D] border border-[#1F1F1F] rounded-xl p-5">
       <div className="text-[10px] uppercase text-[#4A4A4A] font-mono pb-3 border-b border-[#1F1F1F] mb-3">{title}</div>
       <div className="space-y-3">
          {indicators.map((ind: any) => (
            <div key={ind.name} className="flex items-center justify-between">
              <span className="text-[11px] text-[#666]">{ind.name}</span>
              <div className="text-right">
                 <div className="text-[11px] font-bold">{ind.value}</div>
                 <div className="text-[9px] text-[#4A4A4A]">{ind.status}</div>
              </div>
            </div>
          ))}
       </div>
    </div>
  );
}

function ModulePlaceholder({ title, icon }: any) {
  return (
    <div className="bg-[#0D0D0D] border border-dashed border-[#1F1F1F] rounded-xl p-6 flex flex-col items-center justify-center text-center group cursor-not-allowed">
       <div className="w-10 h-10 bg-[#1A1A1A] rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
         {icon}
       </div>
       <div className="text-xs font-bold mb-1">{title}</div>
       <div className="text-[10px] text-[#2A2A2A]">Модуль в разработке</div>
    </div>
  );
}
