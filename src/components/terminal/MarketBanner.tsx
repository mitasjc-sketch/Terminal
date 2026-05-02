import { TrendingUp, TrendingDown, Zap, AlertTriangle, Smile, Settings } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface MarketStats {
  btc_trend: string;
  eth_trend: string;
  altseason_idx: number;
  market_risk: string;
  sentiment: string;
  last_updated: string;
}

export function MarketBanner({ stats, onSettingsOpen }: { stats: MarketStats | null, onSettingsOpen: () => void }) {
  if (!stats) return <div className="h-[60px] bg-[#111111] border-b border-[#2A2A2A] animate-pulse" />;

  return (
    <div className="h-[60px] bg-[#111111] border-b border-[#2A2A2A] flex items-center px-6 space-x-8 shrink-0 overflow-x-auto custom-scrollbar">
      <StatBox label="BTC Status" value={stats.btc_trend} color={stats.btc_trend === 'Bullish' ? 'text-neon-green' : 'text-neon-red'} trend={stats.btc_trend === 'Bullish' ? '↑' : '↓'} />
      <StatBox label="ETH Status" value={stats.eth_trend} color={stats.eth_trend === 'Bullish' ? 'text-neon-green' : 'text-neon-red'} trend={stats.eth_trend === 'Bullish' ? '↑' : '↓'} border />
      <StatBox label="Altseason" value={`${stats.altseason_idx}%`} color="text-gray-100" border />
      <StatBox label="Риск рынка" value={stats.market_risk} color={stats.market_risk === 'Low' ? 'text-neon-green' : stats.market_risk === 'Medium' ? 'text-amber' : 'text-neon-red'} border />
      <StatBox label="Настроение" value={stats.sentiment} color="text-orange-500" border />
      
      <div className="flex-grow" />
      
      <div className="flex items-center space-x-6">
        <div className="text-right">
          <span className="text-[10px] text-gray-500 uppercase font-bold">Обновлено:</span>
          <span className="text-xs block font-mono text-gray-300">
            {stats.last_updated ? (() => {
              const date = new Date(stats.last_updated);
              return isNaN(date.getTime()) ? '--:--:--' : date.toLocaleTimeString('ru-RU');
            })() : '--:--:--'}
          </span>
        </div>

        <button 
          onClick={onSettingsOpen}
          className="p-2.5 rounded-lg border border-[#2A2A2A] bg-[#0A0A0A] text-gray-400 hover:text-white hover:border-gray-500 transition-all hover:shadow-[0_0_10px_rgba(255,255,255,0.05)] group"
          title="Настройки"
        >
          <Settings size={16} className="text-gray-500 group-hover:text-neon-green transition-colors" />
        </button>
      </div>
    </div>
  );
}

function StatBox({ label, value, color, trend, border }: { label: string, value: string, color: string, trend?: string, border?: boolean }) {
  return (
    <div className={cn("flex flex-col", border && "border-l border-[#2A2A2A] pl-8")}>
      <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">{label}</span>
      <span className={cn("text-sm font-mono flex items-center", color)}>
        {trend && <span className="mr-1">{trend}</span>}
        {value}
      </span>
    </div>
  );
}
