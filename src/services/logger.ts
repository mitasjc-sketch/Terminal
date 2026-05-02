type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

class ClientLogger {
  async log(level: LogLevel, message: string, meta?: any) {
    const timestamp = new Date().toISOString();
    const formatted = `[${timestamp}] [CLIENT-${level}] ${message}`;
    
    // Console output for development
    switch (level) {
      case 'INFO': console.log(formatted, meta || ''); break;
      case 'WARN': console.warn(formatted, meta || ''); break;
      case 'ERROR': console.error(formatted, meta || ''); break;
      case 'DEBUG': console.debug(formatted, meta || ''); break;
    }

    // Attempt to push to server if possible (optional, maybe too much traffic)
    // For now, let's just use it manually for critical errors.
  }

  info(message: string, meta?: any) { this.log('INFO', message, meta); }
  warn(message: string, meta?: any) { this.log('WARN', message, meta); }
  error(message: string, meta?: any) { this.log('ERROR', message, meta); }
  debug(message: string, meta?: any) { this.log('DEBUG', message, meta); }
}

export const logger = new ClientLogger();
