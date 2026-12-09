import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_URL_TXT = path.join(ROOT_DIR, 'deploy', 'cafe24', 'url.txt');
const DEFAULT_HTML_FILE = path.join(ROOT_DIR, 'deploy', 'cafe24', 'index.html');

export function parseDotEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function loadDotEnv(envPath = path.join(ROOT_DIR, '.env')) {
  if (!fs.existsSync(envPath)) return {};
  const parsed = parseDotEnv(fs.readFileSync(envPath, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return parsed;
}

export function readCafe24Config(env = process.env, rootDir = ROOT_DIR) {
  const host = (env.CAFE24_SSH_HOST ?? '').trim();
  const user = (env.CAFE24_SSH_USER ?? '').trim();
  const rawPath = (env.CAFE24_SSH_PATH ?? '').trim();
  const rawKey = (env.CAFE24_SSH_KEY ?? '').trim();
  const rawPort = (env.CAFE24_SSH_PORT ?? '3822').trim();
  const publicUrl = (env.CAFE24_PUBLIC_URL ?? '').trim().replace(/\/+$/, '');

  if (!host || !user || !rawPath || !rawKey) {
    return {
      enabled: false,
      reason: 'CAFE24_SSH_HOST/USER/PATH/KEY 중 일부가 설정되지 않았습니다.',
      host,
      port: Number(rawPort) || 3822,
      user,
      remotePath: rawPath.replace(/^\/+|\/+$/g, ''),
      keyPath: rawKey ? (path.isAbsolute(rawKey) ? rawKey : path.resolve(rootDir, rawKey)) : '',
      publicUrl
    };
  }

  const port = Number(rawPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`유효하지 않은 CAFE24_SSH_PORT 값입니다: ${rawPort}`);
  }

  const remotePath = rawPath.replace(/\/+$/, '');
  const keyPath = path.isAbsolute(rawKey) ? rawKey : path.resolve(rootDir, rawKey);

  return {
    enabled: true,
    host,
    port,
    user,
    remotePath,
    keyPath,
    publicUrl
  };
}

export function resolveScpBin() {
  if (process.platform === 'win32') {
    const winScp = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'OpenSSH', 'scp.exe');
    if (fs.existsSync(winScp)) return winScp;
    return 'scp.exe';
  }
  return 'scp';
}

export function buildScpArgs(config, localFilePath, remoteFileName = 'url.txt') {
  const cleanName = remoteFileName.replace(/^\/+/, '');
  const remoteTarget = `${config.user}@${config.host}:${config.remotePath}/${cleanName}`;
  return [
    '-q',
    '-i',
    config.keyPath,
    '-P',
    String(config.port),
    '-o',
    'BatchMode=yes',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    'ConnectTimeout=15',
    localFilePath,
    remoteTarget
  ];
}

export function uploadFileViaScp(config, localFilePath, remoteFileName = 'url.txt') {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(config.keyPath)) {
      reject(new Error(`SSH 키 파일이 없습니다: ${config.keyPath}`));
      return;
    }
    if (!fs.existsSync(localFilePath)) {
      reject(new Error(`업로드할 로컬 파일이 없습니다: ${localFilePath}`));
      return;
    }

    const scpBin = resolveScpBin();
    const args = buildScpArgs(config, localFilePath, remoteFileName);
    const child = spawn(scpBin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (err) => {
      reject(new Error(`scp 실행 실패 (${scpBin}): ${err.message}`));
    });
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(stderr.trim() || `scp 종료 코드 ${code}`));
    });
  });
}

export async function pushCafe24File({
  config,
  localFilePath = DEFAULT_URL_TXT,
  remoteFileName = 'url.txt',
  retries = 5,
  baseDelayMs = 3000,
  uploader = uploadFileViaScp,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  logger = console
} = {}) {
  const cfg = config ?? readCafe24Config();
  if (!cfg.enabled) {
    return { ok: false, skipped: true, reason: cfg.reason, attempts: 0 };
  }

  let lastError = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await uploader(cfg, localFilePath, remoteFileName);
      return { ok: true, skipped: false, attempts: attempt };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < retries) {
        const waitMs = baseDelayMs * attempt;
        logger.warn(
          `[Cafe24] ${remoteFileName} 업로드 실패 (${attempt}/${retries}): ${lastError.message} — ${Math.round(waitMs / 1000)}초 후 재시도`
        );
        await sleep(waitMs);
      }
    }
  }

  return {
    ok: false,
    skipped: false,
    attempts: retries,
    error: lastError?.message ?? 'unknown error'
  };
}

async function runCli() {
  loadDotEnv();
  const args = new Set(process.argv.slice(2));
  const config = readCafe24Config();

  if (!config.enabled) {
    console.error(`[Cafe24] 설정이 비어 있습니다: ${config.reason}`);
    process.exit(1);
  }

  const files = [{ local: DEFAULT_URL_TXT, remote: 'url.txt' }];
  if (args.has('--sync-html')) {
    files.unshift({ local: DEFAULT_HTML_FILE, remote: 'index.html' });
  }

  for (const item of files) {
    console.log(`[Cafe24] ${item.remote} 업로드 중 (${config.user}@${config.host}:${config.remotePath}/${item.remote})...`);
    const res = await pushCafe24File({
      config,
      localFilePath: item.local,
      remoteFileName: item.remote,
      retries: 3,
      baseDelayMs: 2000
    });
    if (!res.ok) {
      console.error(`[Cafe24] ${item.remote} 업로드 실패: ${res.error}`);
      process.exit(1);
    }
    console.log(`[Cafe24] ${item.remote} 업로드 완료 (${res.attempts}회 시도)`);
  }

  if (config.publicUrl) {
    console.log(`[Cafe24] 확인 주소: ${config.publicUrl}/`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
