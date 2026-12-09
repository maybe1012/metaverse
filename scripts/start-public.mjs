import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadDotEnv, pushCafe24File, readCafe24Config } from './cafe24-relay.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER_DIR = path.join(ROOT_DIR, 'apps', 'server');
const SERVER_ENTRY = path.join(SERVER_DIR, 'dist', 'index.js');
const CLOUDFLARED_LOCAL = path.join(
  ROOT_DIR,
  'tools',
  process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'
);
const URL_TXT_PATH = path.join(ROOT_DIR, 'deploy', 'cafe24', 'url.txt');
const LOG_PATH = path.join(ROOT_DIR, 'logs', 'start-public.log');
const MAX_LOG_BYTES = 2 * 1024 * 1024;

function createLogger() {
  fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
  try {
    if (fs.existsSync(LOG_PATH) && fs.statSync(LOG_PATH).size > MAX_LOG_BYTES) {
      fs.truncateSync(LOG_PATH, 0);
    }
  } catch {
    // best effort log rotation
  }
  const stream = fs.createWriteStream(LOG_PATH, { flags: 'a' });
  const writeRaw = (chunk) => {
    try {
      stream.write(chunk);
    } catch {
      // ignore stream errors
    }
  };
  const writeLine = (level, msg) => {
    const line = `[${new Date().toISOString()}] ${msg}`;
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
    writeRaw(`${line}\n`);
  };

  return {
    log: (msg) => writeLine('log', msg),
    warn: (msg) => writeLine('warn', msg),
    error: (msg) => writeLine('error', msg),
    writeRaw,
    close: () => stream.end()
  };
}

function resolveCloudflaredBin() {
  if (fs.existsSync(CLOUDFLARED_LOCAL)) return CLOUDFLARED_LOCAL;
  return process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
}

async function waitForServerHealth(port, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return true;
    } catch {
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function terminateChild(proc) {
  if (!proc || proc.killed || proc.exitCode !== null) return;
  try {
    proc.kill();
  } catch {
    // ignore already exited child
  }
}

async function main() {
  loadDotEnv(path.join(ROOT_DIR, '.env'));
  const logger = createLogger();

  if (!fs.existsSync(SERVER_ENTRY)) {
    logger.error(`[MellowTown] 빌드 파일이 없습니다: ${SERVER_ENTRY}`);
    logger.error('먼저 루트에서 npm run build 를 실행하세요.');
    logger.close();
    process.exit(1);
  }

  const port = Number(process.env.PORT || 3001);
  const cafe24Config = readCafe24Config(process.env, ROOT_DIR);
  logger.log(`[MellowTown] 서버 시작 중 (http://localhost:${port})...`);

  let shuttingDown = false;
  let cfProc = null;
  let retryTimer = null;

  const serverProc = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: SERVER_DIR,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const forwardStream = (chunk, target) => {
    target.write(chunk);
    logger.writeRaw(chunk);
  };
  serverProc.stdout.on('data', (chunk) => forwardStream(chunk, process.stdout));
  serverProc.stderr.on('data', (chunk) => forwardStream(chunk, process.stderr));

  serverProc.on('exit', (code) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (retryTimer) clearTimeout(retryTimer);
    logger.error(`[MellowTown] 서버가 종료되었습니다 (code=${code ?? 'unknown'}).`);
    terminateChild(cfProc);
    logger.close();
    process.exit(code && code !== 0 ? code : 1);
  });

  const healthy = await waitForServerHealth(port);
  if (!healthy) {
    logger.warn('[MellowTown] 경고: 20초 내에 /health 응답이 오지 않았습니다. 계속 터널을 시도합니다.');
  } else {
    logger.log('[MellowTown] 로컬 서버 정상 기동 완료! Cloudflare 터널을 엽니다...');
  }

  const cfBin = resolveCloudflaredBin();
  let tunnelFailures = 0;

  const startTunnel = () => {
    if (shuttingDown) return;
    const startedAt = Date.now();
    let capturedUrl = '';
    let sawRateLimit = false;

    cfProc = spawn(cfBin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const handleTunnelOutput = (chunk, target) => {
      const text = chunk.toString();
      target.write(chunk);
      logger.writeRaw(chunk);

      if (text.includes('429') || text.toLowerCase().includes('rate limit')) {
        sawRateLimit = true;
      }

      if (!capturedUrl) {
        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match) {
          capturedUrl = match[0];
          tunnelFailures = 0;
          fs.mkdirSync(path.dirname(URL_TXT_PATH), { recursive: true });
          fs.writeFileSync(URL_TXT_PATH, `${capturedUrl}\n`, 'utf8');

          if (process.platform === 'win32') {
            try {
              execSync(`powershell -NoProfile -Command "Set-Clipboard -Value '${capturedUrl}'"`);
            } catch {
              // clipboard copy best effort
            }
          }

          logger.log('============================================================');
          logger.log(`✨ MellowTown 외부 접속 주소: ${capturedUrl}`);
          logger.log(`📄 로컬 저장됨: ${URL_TXT_PATH}`);

          if (cafe24Config.enabled) {
            logger.log(
              `🚀 Cafe24 자동 갱신 시작 (${cafe24Config.user}@${cafe24Config.host}:${cafe24Config.remotePath}/url.txt)...`
            );
            void pushCafe24File({
              config: cafe24Config,
              localFilePath: URL_TXT_PATH,
              remoteFileName: 'url.txt',
              retries: 5,
              baseDelayMs: 3000,
              logger
            }).then((res) => {
              if (res.ok) {
                const targetHint = cafe24Config.publicUrl
                  ? `${cafe24Config.publicUrl}/`
                  : 'Cafe24 url.txt';
                logger.log(
                  `✅ Cafe24 url.txt 자동 갱신 완료! (${res.attempts}회 시도) → ${targetHint}`
                );
              } else {
                logger.error(`❌ Cafe24 url.txt 자동 갱신 실패: ${res.error}`);
              }
            });
          } else {
            logger.log('👉 위 url.txt 파일을 Cafe24 /metaverse/ 폴더에 업로드하세요!');
          }
          logger.log('============================================================');
        }
      }
    };

    cfProc.stdout.on('data', (chunk) => handleTunnelOutput(chunk, process.stdout));
    cfProc.stderr.on('data', (chunk) => handleTunnelOutput(chunk, process.stderr));
    cfProc.on('error', (err) => {
      logger.error(`[MellowTown] cloudflared 실행 실패 (${cfBin}): ${err.message}`);
    });
    cfProc.on('exit', (code) => {
      if (shuttingDown) return;
      const livedLong = Date.now() - startedAt > 60000;
      if (livedLong) {
        tunnelFailures = 0;
      } else {
        tunnelFailures += 1;
      }
      const baseWaitSec = sawRateLimit ? 60 : 10;
      const delaySec = Math.min(180, baseWaitSec * Math.min(4, Math.max(1, tunnelFailures)));
      logger.warn(
        `[MellowTown] cloudflared 터널 종료 (code=${code ?? 'unknown'}). 로컬 서버는 유지하며 ${delaySec}초 후 터널을 재연결합니다.`
      );
      retryTimer = setTimeout(startTunnel, delaySec * 1000);
    });
  };

  startTunnel();

  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (retryTimer) clearTimeout(retryTimer);
    logger.log('[MellowTown] 종료 신호를 받아 서버와 터널을 정리합니다...');
    terminateChild(cfProc);
    terminateChild(serverProc);
    logger.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
