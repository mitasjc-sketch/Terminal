import { Activity, Database, Cloud, Wifi, Cpu } from 'lucide-react';
import { clsx } from 'clsx';
import { useHealth } from '../../hooks/useHealth';

export function StatusBar() {
  const health = useHealth();

  return (
    <div className="h-[30px] bg-[#0A0A0A] border-t border-[#2A2A2A] flex items-center px-4 justify-between font-mono shrink-0 relative z-50">
      <div className="flex items-center space-x-6 overflow-x-auto no-scrollbar">
        <StatusItem 
          label="TradingView" 
          status={health.tradingview} 
        />
        <StatusItem 
          label="Binance" 
          status={health.binance} 
        />
        <StatusItem 
          label="CoinGecko" 
          status={health.coingecko}
        />
        <StatusItem 
          label="AI Inference" 
          status={health.ai}
          icon={<Cpu size={10} className="mr-1" />}
        />
        <StatusItem 
          label={`DB: ${health.database}`} 
          status={health.database} 
        />
      </div>
      
      <div className="flex items-center space-x-4 shrink-0">
        <span className="text-[9px] text-gray-700 uppercase font-bold tracking-widest hidden lg:inline">
          Uptime: {Math.floor(health.uptime / 3600)}h {Math.floor((health.uptime % 3600) / 60)}m
        </span>
        <div className="text-[10px] text-gray-500 uppercase tracking-tight flex items-center">
          <span className="text-neon-green/60 mr-2">v0.1.3</span>
          <span className="border-l border-[#222] pl-3 py-1">{new Date().toLocaleDateString()}</span>
        </div>
      </div>
    </div>
  );
}

function StatusItem({ label, status, icon }: { label: string, status: 'OK' | 'ERROR' | 'UNKNOWN', icon?: React.ReactNode }) {
  const isConnected = status === 'OK';
  const isError = status === 'ERROR';
  const isUnknown = status === 'UNKNOWN';

  return (
    <div className="flex items-center space-x-1.5 whitespace-nowrap">
      <div className={clsx(
        "w-1.5 h-1.5 rounded-full transition-all duration-500",
        isConnected ? "bg-neon-green shadow-[0_0_8px_#00FF41]" : 
        isError ? "bg-neon-red shadow-[0_0_8px_#FF3B30]" : 
        "bg-gray-700"
      )} />
      <span className={clsx(
        "text-[9px] uppercase transition-colors",
        isConnected ? "text-gray-400" : isError ? "text-neon-red font-bold" : "text-gray-600"
      )}>
        <span className="flex items-center tracking-tight">
          {icon}
          {label}
        </span>
      </span>
    </div>
  );
}
