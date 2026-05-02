import { useState, useEffect } from 'react';
import { AlertCircle, X, Terminal, Download } from 'lucide-react';
import { logger } from '../../services/logger';

export function ErrorDisplay() {
  const [error, setError] = useState<{ message: string, stack?: string } | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const message = event.message || '';
      // Ignore generic or non-actionable errors
      if (
        message.includes('Script error') || 
        message.includes('ResizeObserver') ||
        message.includes('extension') ||
        message.includes('top.location') ||
        message.includes('Load failed') ||
        message.includes('Failed to fetch')
      ) {
        logger.debug('Suppressed benign or generic error.', { message });
        return;
      }
      
      logger.error('Global Error caught', event.error);
      setTimeout(() => {
        setError({
          message: event.message,
          stack: event.error?.stack
        });
      }, 0);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      
      // Attempt to extract a useful message
      let message = '';
      if (typeof reason === 'string') {
        message = reason;
      } else if (reason && typeof reason === 'object') {
        message = reason.message || reason.error?.message || JSON.stringify(reason);
      } else {
        message = String(reason || 'Unknown Rejection');
      }
      
      // Also suppress script errors in promise rejections
      if (
        message.includes('Script error') || 
        message.includes('Load failed') ||
        message.includes('Failed to fetch') ||
        message === '[object Object]' || 
        !message
      ) {
        logger.debug('Suppressed generic or empty rejection.', { reason });
        return;
      }

      logger.error('Unhandled Promise Rejection', event.reason);
      setTimeout(() => {
        setError({
          message: 'Unhandled Promise Rejection: ' + message,
          stack: reason?.stack
        });
      }, 0);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  if (!error) return null;

  const downloadLogs = () => {
    window.location.href = '/api/system/logs';
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6 bg-black/60 backdrop-blur-md">
      <div className="w-full max-w-xl bg-red-950/20 border border-red-500/30 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl">
        <div className="p-4 border-b border-red-500/20 flex justify-between items-center bg-red-500/10">
          <div className="flex items-center space-x-3 text-red-400">
            <AlertCircle size={20} />
            <span className="font-bold uppercase tracking-widest text-[10px]">Критическая ошибка системы</span>
          </div>
          <button onClick={() => setError(null)} className="text-red-400/50 hover:text-red-400 transition-colors">
            <X size={18} />
          </button>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <h3 className="text-white font-medium text-lg">Произошла ошибка выполнения</h3>
            <p className="text-red-300/70 text-sm leading-relaxed">
              Приложение столкнулось с неожиданной проблемой. Подробности записаны в системный журнал.
            </p>
          </div>

          <div className="bg-black/40 rounded-lg p-4 border border-red-500/10 font-mono text-[11px] overflow-x-auto max-h-[200px] custom-scrollbar text-red-200/60 selection:bg-red-500/30">
            <div className="flex items-center space-x-2 text-red-500/40 mb-2 border-b border-red-500/5 pb-1">
              <Terminal size={12} />
              <span>STDOUT / ERR</span>
            </div>
            {error.message}
            {error.stack && (
              <div className="mt-4 opacity-50 whitespace-pre">
                {error.stack}
              </div>
            )}
          </div>

          <div className="flex space-x-3 pt-2">
            <button 
              onClick={downloadLogs}
              className="flex-1 bg-red-500/20 text-red-400 border border-red-500/30 py-3 rounded-xl font-bold uppercase tracking-wider text-[10px] hover:bg-red-500/30 transition-all flex items-center justify-center space-x-2"
            >
              <Download size={14} />
              <span>Просмотреть логи</span>
            </button>
            <button 
              onClick={() => setError(null)}
              className="px-6 bg-white/5 text-white py-3 rounded-xl font-bold uppercase tracking-wider text-[10px] hover:bg-white/10 transition-all"
            >
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
