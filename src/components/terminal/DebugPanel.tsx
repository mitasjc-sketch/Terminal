import { useState, useEffect } from 'react';
import { 
  X, Activity, Cpu, Database, Globe, Zap, 
  RefreshCw, Trash2, Download, AlertCircle, 
  Terminal, ShieldCheck, Box, HardDrive
} from 'lucide-react';
import { clsx } from 'clsx';
import { logger } from '../../services/logger';

interface HealthStatus {
  database: 'OK' | 'ERROR' | 'UNKNOWN';
  binance: 'OK' | 'ERROR' | 'UNKNOWN';
  coingecko: 'OK' | 'ERROR' | 'UNKNOWN';
  tradingview: 'OK' | 'ERROR' | 'UNKNOWN';
  ai: 'OK' | 'ERROR' | 'UNKNOWN';
  uptime: number;
}

interface SysInfo {
  version: string;
  build: string;
  date: string;
  platform: string;
  nodeVersion: string;
}

export function DebugPanel({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [info, setInfo] = useState<SysInfo | null>(null);
  const [lastCheck, setLastCheck] = useState<Date>(new Date());
  const [isChecking, setIsChecking] = useState(false);

  const fetchHealth = async (signal?: AbortSignal) => {
    setIsChecking(true);
    try {
      const [hResp, iResp] = await Promise.all([
        fetch('/api/system/health', { signal }),
        fetch('/api/system/info', { signal })
      ]);

      if (!hResp.ok || !iResp.ok) {
        throw new Error(`Health fetch failed: ${hResp.status} / ${iResp.status}`);
      }

      const hData = await hResp.json();
      const iData = await iResp.json();

      setHealth(hData);
      setInfo(iData);
      setLastCheck(new Date());
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        logger.error('Failed to fetch health/info', { error: e.message });
      }
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const controller = new AbortController();
      fetchHealth(controller.signal);
      const interval = setInterval(() => fetchHealth(controller.signal), 10000);
      return () => {
        clearInterval(interval);
        controller.abort();
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const exportDiagnostics = () => {
    window.location.href = '/api/system/diagnostics/export';
  };

  const clearLogs = async () => {
    if (confirm('Очистить лог-файл?')) {
      await fetch('/api/system/logs/clear', { method: 'POST' });
      fetchHealth();
    }
  };

  const restartApp = () => {
    window.location.reload();
  };

  const resetCache = () => {
    if (confirm('Сбросить кеш и настройки?')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  const checkDb = async () => {
    setIsChecking(true);
    try {
      const res = await fetch('/api/system/db/check');
      const data = await res.json();
      alert(`DB Integrity: ${data.status}\nDetail: ${data.detail || data.error}`);
    } catch (e) {
      alert('Failed to check DB');
    } finally {
      setIsChecking(false);
    }
  };

  const StatusItem = ({ label, status, icon: Icon }: { label: string, status?: string, icon: any }) => (
    <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg p-3 flex items-center justify-between">
      <div className="flex items-center space-x-3 text-gray-400">
        <Icon size={16} />
        <span className="text-[10px] font-mono uppercase tracking-wider">{label}</span>
      </div>
      <div className={clsx(
        "text-[10px] font-bold px-2 py-0.5 rounded",
        status === 'OK' ? "bg-neon-green/10 text-neon-green" : "bg-red-500/10 text-red-500"
      )}>
        {status || '...'}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-[#0D0D0D] border-l border-[#1F1F1F] z-[100] shadow-2xl flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-[#1F1F1F] flex justify-between items-center bg-[#0F0F0F]">
        <div className="flex items-center space-x-3 text-neon-green">
          <Terminal size={18} />
          <span className="font-bold uppercase tracking-widest text-[11px]">Панель отладки</span>
        </div>
        <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        {/* Version Info */}
        <div className="grid grid-cols-2 gap-3 pb-6 border-b border-[#1A1A1A]">
           <div className="bg-[#050505] p-3 rounded-lg border border-[#121212]">
              <span className="text-[9px] text-gray-600 block uppercase mb-1">Версия</span>
              <span className="text-xs font-mono text-white">{info?.version || '0.1.3'}</span>
           </div>
           <div className="bg-[#050505] p-3 rounded-lg border border-[#121212]">
              <span className="text-[9px] text-gray-600 block uppercase mb-1">Build</span>
              <span className="text-xs font-mono text-white">#{info?.build || '18'}</span>
           </div>
           <div className="bg-[#050505] p-3 rounded-lg border border-[#121212] col-span-2">
              <span className="text-[9px] text-gray-600 block uppercase mb-1">Дата сборки</span>
              <span className="text-xs font-mono text-white">{info?.date || '2026-05-02'}</span>
           </div>
        </div>

        {/* Health Section */}
        <div className="space-y-3">
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Статус систем</span>
            <span className="text-[9px] text-gray-600 font-mono italic">обновлено: {lastCheck.toLocaleTimeString()}</span>
          </div>
          
          <div className="grid grid-cols-1 gap-2">
            <StatusItem label="Database (SQLite)" status={health?.database} icon={Database} />
            <StatusItem label="Binance Connectivity" status={health?.binance} icon={Zap} />
            <StatusItem label="CoinGecko API" status={health?.coingecko} icon={Globe} />
            <StatusItem label="TradingView Port" status={health?.tradingview} icon={Activity} />
            <StatusItem label="AI Engine" status={health?.ai} icon={ShieldCheck} />
          </div>
        </div>

        {/* Stats Section */}
        <div className="space-y-3">
           <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest px-1">Метрики</span>
           <div className="bg-[#050505] rounded-xl border border-[#121212] p-4 divide-y divide-[#1A1A1A]">
              <div className="pb-3 flex justify-between items-center">
                <span className="text-[10px] text-gray-500 flex items-center"><Box size={12} className="mr-2"/> Uptime</span>
                <span className="text-xs font-mono text-white">{health?.uptime ? `${Math.floor(health.uptime / 60)}m ${health.uptime % 60}s` : '...'}</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[10px] text-gray-500 flex items-center"><HardDrive size={12} className="mr-2"/> Platform</span>
                <span className="text-xs font-mono text-white">{info?.platform || '...'}</span>
              </div>
              <div className="pt-3 flex justify-between items-center">
                <span className="text-[10px] text-gray-500 flex items-center"><Cpu size={12} className="mr-2"/> Node.js</span>
                <span className="text-xs font-mono text-white">{info?.nodeVersion || '...'}</span>
              </div>
           </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-4">
          <button 
            onClick={exportDiagnostics}
            className="w-full bg-white/5 border border-white/10 hover:border-white/20 text-white py-3 rounded-lg flex items-center justify-center space-x-3 transition-all group"
          >
            <Download size={16} className="text-neon-green" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Экспорт диагностики</span>
          </button>

          <button 
            onClick={() => fetchHealth()}
            disabled={isChecking}
            className="w-full bg-white/5 border border-white/10 hover:border-white/20 text-white py-3 rounded-lg flex items-center justify-center space-x-3 transition-all"
          >
            <RefreshCw size={16} className={clsx("text-gray-400", isChecking && "animate-spin")} />
            <span className="text-[10px] font-bold uppercase tracking-widest">Проверить всё</span>
          </button>

          <button 
            onClick={checkDb}
            disabled={isChecking}
            className="w-full bg-white/5 border border-white/10 hover:border-white/20 text-white py-3 rounded-lg flex items-center justify-center space-x-3 transition-all"
          >
            <Database size={16} className="text-gray-400" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Проверить БД</span>
          </button>
          
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={restartApp}
              className="bg-white/5 border border-white/10 hover:border-neon-green/30 text-white py-3 rounded-lg flex items-center justify-center space-x-2 transition-all"
            >
              <RefreshCw size={14} className="text-blue-500" />
              <span className="text-[9px] font-bold uppercase tracking-widest">Перезапуск</span>
            </button>
            <button 
              onClick={resetCache}
              className="bg-white/5 border border-white/10 hover:border-neon-red/30 text-white py-3 rounded-lg flex items-center justify-center space-x-2 transition-all"
            >
              <Trash2 size={14} className="text-neon-red" />
              <span className="text-[9px] font-bold uppercase tracking-widest">Сброс кеша</span>
            </button>
          </div>
          
          <button 
            onClick={() => window.open('/api/system/logs', '_blank')}
            className="w-full bg-white/5 border border-white/10 hover:border-white/20 text-white py-3 rounded-lg flex items-center justify-center space-x-3 transition-all"
          >
            <Box size={16} className="text-amber" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Просмотреть лог</span>
          </button>

          <button 
            onClick={clearLogs}
            className="w-full bg-red-500/5 border border-red-500/10 hover:border-red-500/20 text-red-500 py-3 rounded-lg flex items-center justify-center space-x-3 transition-all"
          >
            <Trash2 size={16} />
            <span className="text-[10px] font-bold uppercase tracking-widest">Очистить лог</span>
          </button>
        </div>
      </div>

      <div className="p-4 border-t border-[#121212] bg-[#050505]">
        <div className="flex items-center space-x-2 text-[9px] text-gray-600 mb-2">
            <AlertCircle size={10} />
            <span>Панель для технической диагностики</span>
        </div>
        <div className="text-[9px] text-gray-700 font-mono">
            LOG_FILE: /logs/app.log
        </div>
      </div>
    </div>
  );
}
