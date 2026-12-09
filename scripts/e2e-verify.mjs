import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.E2E_URL ?? 'http://localhost:5173';
const OUT_DIR = process.env.E2E_OUT_DIR ?? '';

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
];

function resolveBrowserPath() {
  for (const p of BROWSER_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function main() {
  const executablePath = resolveBrowserPath();
  if (!executablePath) {
    throw new Error('No system Chrome or Edge executable found for E2E verification.');
  }

  if (OUT_DIR) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist'
    ]
  });

  const consoleErrors = [];
  const pageErrors = [];

  const waitFrames = async (targetPage, count = 4) => {
    await targetPage.evaluate(
      (n) =>
        new Promise((resolve) => {
          let done = 0;
          const step = () => {
            done += 1;
            if (done >= n) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
      count
    );
  };

  const uniqueSuffix = Date.now().toString(36).slice(-5);
  const testId = `e2e_${uniqueSuffix}`;
  const testPw = '1234';
  const testNick = `테스트${uniqueSuffix}`;

  const registerViaOnboarding = async (targetPage) => {
    const onboardingHeading = targetPage.getByText('MellowTown 에 오신 걸 환영해요');
    await onboardingHeading.waitFor({ state: 'visible', timeout: 15000 });
    await targetPage.getByPlaceholder('예: 시연, 딸기라떼').fill(testNick);
    await targetPage.getByPlaceholder('영문·숫자·한글 4자+').fill(testId);
    await targetPage.getByPlaceholder('4자리 이상 숫자 또는 비밀번호').fill(testPw);
    await targetPage.getByPlaceholder('힌트 답변 입력 (예: 바닐라라떼)').fill('라떼');
    await targetPage.getByRole('button', { name: /내 아바타 만들고 입장하기/ }).click({ force: true });
    await onboardingHeading.waitFor({ state: 'hidden', timeout: 15000 });
  };

  try {
    // 1. Desktop (1280x720) Walkthrough
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await registerViaOnboarding(page);
    await waitFrames(page, 3);

    const shot = async (name) => {
      console.log(`[E2E] step: ${name}`);
      if (!OUT_DIR) return;
      await waitFrames(page, 1);
      await page.screenshot({ path: path.join(OUT_DIR, name) });
    };

    await shot('01_plaza_desktop.png');

    // Verify auto-reconnect on reload
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.getByRole('button', { name: new RegExp(testNick) }).waitFor({ state: 'visible', timeout: 15000 });

    // Test walking with WASD in Plaza
    await page.keyboard.down('KeyW');
    await waitFrames(page, 4);
    await page.keyboard.up('KeyW');
    await shot('02_plaza_walking.png');

    // Test Avatar Studio
    await page.getByRole('button', { name: new RegExp(testNick) }).click({ force: true });
    await waitFrames(page, 2);
    await page.getByRole('button', { name: /오늘의 랜덤 코디/ }).click({ force: true });
    await page.getByRole('button', { name: /소품/ }).click({ force: true });
    await page.getByRole('button', { name: /플라워 핀/ }).click({ force: true });
    await waitFrames(page, 2);
    await shot('03_avatar_studio.png');
    await page.getByRole('button', { name: '코디 저장하기' }).click({ force: true });
    await waitFrames(page, 2);

    const enterSpace = async (dockLabel, shotName, frames = 3) => {
      await page
        .getByRole('navigation', { name: '공간 이동 및 소셜 독' })
        .getByRole('button', { name: new RegExp(dockLabel) })
        .click({ force: true });
      await page.getByRole('button', { name: '광장으로' }).waitFor({ state: 'visible', timeout: 16000 });
      await waitFrames(page, frames);
      await shot(shotName);
    };

    const exitToPlaza = async () => {
      await page.getByRole('button', { name: '광장으로' }).click({ force: true });
      await waitFrames(page, 2);
    };

    await enterSpace('스터디', '04_study_cafe.png', 3);
    await page.keyboard.down('KeyW');
    await waitFrames(page, 4);
    await page.keyboard.up('KeyW');
    await shot('05_study_cafe_walking.png');
    await exitToPlaza();

    await enterSpace('영화관', '06_cinema.png', 3);
    await exitToPlaza();

    await enterSpace('오락실', '07_arcade.png', 3);
    await exitToPlaza();

    await enterSpace('카페', '08_cafe.png', 3);
    await exitToPlaza();

    await enterSpace('노래방', '09_karaoke.png', 3);
    await exitToPlaza();

    await context.close();

    // 2. Mobile (390x844) Layout & Auto-Login / Space Switch Verification
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const mPage = await mobileCtx.newPage();
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
    });
    mPage.on('pageerror', (err) => {
      pageErrors.push(`[mobile] ${String(err)}`);
    });

    await mPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('canvas', { timeout: 15000 });
    await waitFrames(mPage, 2);
    if (OUT_DIR) {
      await mPage.screenshot({ path: path.join(OUT_DIR, '10_mobile_onboarding.png') });
    }

    // Login using the created account from mobile context
    await mPage.getByRole('button', { name: '로그인' }).click({ force: true });
    await mPage.getByPlaceholder('가입한 아이디 입력').fill(testId);
    await mPage.getByPlaceholder('비밀번호 입력').fill(testPw);
    await mPage.getByRole('button', { name: /내 아바타로 입장하기/ }).click({ force: true });
    await mPage.getByText('MellowTown 에 오신 걸 환영해요').waitFor({ state: 'hidden', timeout: 15000 });
    await waitFrames(mPage, 3);

    if (OUT_DIR) {
      await mPage.screenshot({ path: path.join(OUT_DIR, '11_mobile_plaza.png') });
    }

    const overflow = await mPage.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    if (overflow) {
      throw new Error('Mobile viewport has horizontal overflow!');
    }

    await mPage
      .getByRole('navigation', { name: '공간 이동 및 소셜 독' })
      .getByRole('button', { name: /스터디/ })
      .click({ force: true });
    await mPage.getByRole('button', { name: '광장으로' }).waitFor({ state: 'visible', timeout: 16000 });
    await waitFrames(mPage, 3);
    if (OUT_DIR) {
      await mPage.screenshot({ path: path.join(OUT_DIR, '12_mobile_study.png') });
    }

    await mobileCtx.close();

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Browser runtime errors detected:\nConsole: ${JSON.stringify(consoleErrors)}\nPage: ${JSON.stringify(pageErrors)}`
      );
    }

    console.log('E2E verification passed: 0 console errors, 0 page errors, mobile overflow=false');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
