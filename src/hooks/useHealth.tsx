import React, { createContext, useContext, useState, useEffect } from 'react';

interface HealthStatus {
  database: 'OK' | 'ERROR' | 'UNKNOWN';
  binance: 'OK' | 'ERROR' | 'UNKNOWN';
  coingecko: 'OK' | 'ERROR' | 'UNKNOWN';
  tradingview: 'OK' | 'ERROR' | 'UNKNOWN';
  ai: 'OK' | 'ERROR' | 'UNKNOWN';
  uptime: number;
}

const HealthContext = createContext<HealthStatus>({
  database: 'UNKNOWN',
  binance: 'UNKNOWN',
  coingecko: 'UNKNOWN',
  tradingview: 'UNKNOWN',
  ai: 'UNKNOWN',
  uptime: 0
});

export const HealthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [health, setHealth] = useState<HealthStatus>({
    database: 'UNKNOWN',
    binance: 'UNKNOWN',
    coingecko: 'UNKNOWN',
    tradingview: 'UNKNOWN',
    ai: 'UNKNOWN',
    uptime: 0
  });

  useEffect(() => {
    const controller = new AbortController();
    
    const fetchHealth = async () => {
      try {
        const res = await fetch('/api/system/health', { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          setHealth(data);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          // Fallback for network error
          setHealth(prev => ({ ...prev, database: 'ERROR', binance: 'ERROR', coingecko: 'ERROR' }));
        }
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 15000); // Check every 15s instead of 30s
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  return (
    <HealthContext.Provider value={health}>
      {children}
    </HealthContext.Provider>
  );
};

export const useHealth = () => useContext(HealthContext);
