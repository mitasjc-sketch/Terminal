import fs from 'fs';
import path from 'path';
import os from 'os';

const LOG_DIR = path.join(process.cwd(), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');

export enum LogLevel {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
  DEBUG = 'DEBUG'
}

class Logger {
  constructor() {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
  }

  private formatMessage(level: LogLevel, message: string, meta?: any): string {
    const timestamp = new Date().toISOString();
    let logLine = `[${timestamp}] [${level}] ${message}`;
    if (meta) {
      if (meta instanceof Error) {
        logLine += `\nStack: ${meta.stack}`;
      } else {
        try {
          logLine += `\nMeta: ${JSON.stringify(meta, (key, value) => 
            typeof value === 'bigint' ? value.toString() : value, 2)}`;
        } catch (e) {
          logLine += `\nMeta: [Circular or non-serializable]`;
        }
      }
    }
    return logLine + '\n';
  }

  log(level: LogLevel, message: string, meta?: any) {
    const formatted = this.formatMessage(level, message, meta);
    console.log(formatted.trim());
    fs.appendFileSync(LOG_FILE, formatted);
  }

  info(message: string, meta?: any) {
    this.log(LogLevel.INFO, message, meta);
  }

  warn(message: string, meta?: any) {
    this.log(LogLevel.WARN, message, meta);
  }

  error(message: string, meta?: any) {
    this.log(LogLevel.ERROR, message, meta);
  }

  debug(message: string, meta?: any) {
    this.log(LogLevel.DEBUG, message, meta);
  }

  getLogPath() {
    return LOG_FILE;
  }

  clearLogs() {
    if (fs.existsSync(LOG_FILE)) {
      fs.writeFileSync(LOG_FILE, '');
    }
  }

  getSystemInfo() {
    return {
      version: 'v0.1.3',
      build: '18',
      date: '2026-05-02',
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpus: os.cpus().length,
      memory: Math.round(os.totalmem() / 1024 / 1024) + ' MB',
      uptime: Math.round(os.uptime()) + ' s',
      nodeVersion: process.version
    };
  }
}

export const logger = new Logger();
