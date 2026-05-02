import fs from 'fs';
import path from 'path';
import archiver from 'archiver';
import { logger } from './logger';

export async function createDiagnosticPack(): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `diagnostic_pack_${timestamp}.zip`;
  const filePath = path.join(process.cwd(), 'logs', fileName);
  
  const output = fs.createWriteStream(filePath);
  const archive = archiver('zip', {
    zlib: { level: 9 }
  });

  return new Promise((resolve, reject) => {
    output.on('close', () => {
      logger.info(`Diagnostic pack created: ${fileName} (${archive.pointer()} bytes)`);
      resolve(filePath);
    });

    archive.on('error', (err) => {
      logger.error('Failed to create diagnostic pack', err);
      reject(err);
    });

    archive.pipe(output);

    // Add log file
    const logPath = logger.getLogPath();
    if (fs.existsSync(logPath)) {
      archive.file(logPath, { name: 'app.log' });
    }

    // Add system info
    const sysInfo = JSON.stringify(logger.getSystemInfo(), null, 2);
    archive.append(sysInfo, { name: 'system_info.txt' });

    // Add DB if exists
    const dbPath = path.join(process.cwd(), 'crypto_terminal.db');
    if (fs.existsSync(dbPath)) {
      archive.file(dbPath, { name: 'database.db' });
    }

    // Add version info
    const versionInfo = `v0.1.3\nbuild 18\n2026-05-02`;
    archive.append(versionInfo, { name: 'version.txt' });

    archive.finalize();
  });
}
