import { useState, useEffect, useMemo } from 'react';
import { MarketBanner } from './components/terminal/MarketBanner';
import { AssetList } from './components/terminal/AssetList';
import { AssetDetails } from './components/terminal/AssetDetails';
import { StatusBar } from './components/terminal/StatusBar';
import { SettingsModal } from './components/terminal/SettingsModal';
import { ErrorDisplay } from './components/terminal/ErrorDisplay';
import { DebugPanel } from './components/terminal/DebugPanel';
import { Search } from 'lucide-react';
import { logger } from './services/logger';

export default function App() {
  const [selectedCoinId, setSelectedCoinId] = useState<string | null>(() => {
    return localStorage.getItem('last_coin') || 'btc';
  });
  const [coins, setCoins] = useState<any[]>([]);
  const [marketStats, setMarketStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCoins = useMemo(() => {
    return coins.filter(c => 
      c.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [coins, searchQuery]);

  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [coinsRes, marketRes] = await Promise.all([
        fetch('/api/coins').then(r => r.ok ? r.json() : []),
        fetch('/api/market/global').then(r => r.ok ? r.json() : null)
      ]);
      setCoins(coinsRes || []);
      setMarketStats(marketRes);
      if (!silent) logger.info('Initial data fetched successfully', { coinCount: coinsRes?.length });
    } catch (err) {
      logger.error('Failed to fetch initial data', err);
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    logger.info('Application Client Startup');
    fetchData();
    
    // Auto-refresh coins every 60s
    const interval = setInterval(() => fetchData(true), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedCoinId) {
      localStorage.setItem('last_coin', selectedCoinId);
      logger.debug(`Coin selected: ${selectedCoinId}`);
    }
  }, [selectedCoinId]);

  return (
    <div className="flex flex-col h-screen bg-[#0A0A0A] text-gray-200 font-sans selection:bg-neon-green/20 overflow-hidden select-none">
      {/* Global Systems */}
      <ErrorDisplay />
      <DebugPanel isOpen={isDebugOpen} onClose={() => setIsDebugOpen(false)} />
      
      {/* Settings Modal */}
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onDebugToggle={() => setIsDebugOpen(true)}
      />

      {/* Top Banner */}
      <MarketBanner stats={marketStats} onSettingsOpen={() => setIsSettingsOpen(true)} />

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar - Coin Table (62% Split) */}
        <div className="w-[62%] border-r border-[#2A2A2A] flex flex-col">
          <div className="p-3 bg-[#161616] flex items-center space-x-2 shrink-0">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
              <input 
                type="text" 
                placeholder="Поиск монеты..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-[#333] rounded px-3 py-1.5 pl-9 text-sm focus:outline-none focus:border-gray-500 transition-colors placeholder:text-gray-700 font-mono"
              />
            </div>
            <div className="flex bg-[#0A0A0A] border border-[#333] rounded p-0.5 shrink-0">
              <button className="px-3 py-1.5 text-[10px] bg-[#333] rounded text-white font-bold uppercase tracking-wider transition-all">Все</button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <AssetList 
              coins={filteredCoins} 
              selectedId={selectedCoinId} 
              onSelect={setSelectedCoinId} 
            />
          </div>
        </div>

        {/* Right Content - Details (38% Split) */}
        <div className="w-[38%] bg-[#0F0F0F] overflow-hidden">
          {selectedCoinId ? (
            <div className="h-full">
              <AssetDetails coinId={selectedCoinId} />
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50 space-y-4">
              <div className="p-4 rounded-full bg-[#111] border border-[#1F1F1F]">
                <Search size={32} />
              </div>
              <span className="text-[10px] uppercase tracking-widest font-mono">Выберите актив для глубокого анализа</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <StatusBar />
    </div>
  );
}
