import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLOUDFLARED_LOCAL = path.join(ROOT_DIR, 'tools', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
const URL_TXT_PATH = path.join(ROOT_DIR, 'deploy', 'cafe24', 'url.txt');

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

function readPortFromEnv() {
  if (process.env.PORT) return Number(process.env.PORT);
  const envPath = path.join(ROOT_DIR, '.env');
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, 'utf8').match(/^PORT\s*=\s*(\d+)/m);
    if (match) return Number(match[1]);
  }
  return 3001;
}

async function main() {
  const port = readPortFromEnv();
  console.log(`[MellowTown] 서버 시작 중 (http://localhost:${port})...`);

  const serverProc = spawn('npm', ['run', 'start'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  serverProc.on('exit', (code) => {
    console.error(`[MellowTown] 서버가 종료되었습니다 (code=${code ?? 'unknown'}).`);
    process.exit(code ?? 1);
  });

  const healthy = await waitForServerHealth(port);
  if (!healthy) {
    console.warn('[MellowTown] 경고: 20초 내에 /health 응답이 오지 않았습니다. 계속 터널을 시도합니다.');
  } else {
    console.log('[MellowTown] 로컬 서버 정상 기동 완료! Cloudflare 터널을 엽니다...');
  }

  const cfBin = resolveCloudflaredBin();
  const cfProc = spawn(cfBin, ['tunnel', '--url', `http://127.0.0.1:${port}`], {
    cwd: ROOT_DIR,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let capturedUrl = '';
  const onChunk = (chunk) => {
    const text = chunk.toString();
    process.stdout.write(text);
    if (!capturedUrl) {
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match) {
        capturedUrl = match[0];
        fs.mkdirSync(path.dirname(URL_TXT_PATH), { recursive: true });
        fs.writeFileSync(URL_TXT_PATH, `${capturedUrl}\n`, 'utf8');
        if (process.platform === 'win32') {
          try {
            execSync(`powershell -NoProfile -Command "Set-Clipboard -Value '${capturedUrl}'"`);
          } catch {
            // clipboard copy best effort
          }
        }
        console.log('\n============================================================');
        console.log(`✨ MellowTown 외부 접속 주소: ${capturedUrl}`);
        console.log(`📄 자동 저장됨: ${URL_TXT_PATH}`);
        console.log('👉 위 url.txt 파일을 Cafe24 /metaverse/ 폴더에 업로드하세요!');
        console.log('   (접속 주소가 클립보드에도 복사되었습니다)');
        console.log('============================================================\n');
      }
    }
  };

  cfProc.stdout.on('data', onChunk);
  cfProc.stderr.on('data', onChunk);
  cfProc.on('error', (err) => {
    console.error(`[MellowTown] cloudflared 실행 실패 (${cfBin}):`, err.message);
    console.error('👉 D:\\metaverse\\tools\\cloudflared.exe 경로에 파일이 있는지 확인해 주세요.');
  });

  const shutdown = () => {
    cfProc.kill();
    serverProc.kill();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
