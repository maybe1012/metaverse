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
    await page.waitForTimeout(2000);

    const shot = async (name) => {
      if (!OUT_DIR) return;
      await waitFrames(page, 1);
      await page.screenshot({ path: path.join(OUT_DIR, name) });
    };

    await shot('01_plaza_desktop.png');

    // Test walking with WASD in SF Space Station Plaza (pump real rAF frames under SwiftShader)
    await page.keyboard.down('KeyW');
    await waitFrames(page, 4);
    await page.keyboard.up('KeyW');
    await shot('02_plaza_walking.png');

    // Test Avatar Dress-Up Studio (use force: true under SwiftShader slow-paint WebGL)
    await page.getByRole('button', { name: '프로필' }).click({ force: true });
    await waitFrames(page, 2);
    await page.getByRole('button', { name: /랜덤 코디 뽑기/ }).click({ force: true });
    await page.getByRole('button', { name: /악세사리/ }).click({ force: true });
    await page.getByRole('button', { name: /베레모/ }).click({ force: true });
    await waitFrames(page, 2);
    await shot('03_avatar_studio.png');
    await page.getByRole('button', { name: '코디 적용하기' }).click({ force: true });
    await waitFrames(page, 2);

    // Helper to enter a space via top space bar or building portal sign
    const enterSpace = async (chipSuffix, buildingSignRegex, shotName, frames = 3) => {
      const signBtn = page.getByRole('button', { name: buildingSignRegex });
      const box = (await signBtn.count()) > 0 ? await signBtn.first().boundingBox() : null;
      if (box && box.y > 40 && box.y < 680 && box.x > 40 && box.x < 1240) {
        await signBtn.first().click({ force: true });
      } else {
        await page.getByRole('button', { name: new RegExp(chipSuffix) }).first().click({ force: true });
        const enterBtn = page.getByRole('button', { name: /입장$/ });
        await enterBtn.waitFor({ state: 'visible', timeout: 16000 });
        await enterBtn.click({ force: true });
      }
      await waitFrames(page, frames);
      await shot(shotName);
    };

    const exitToPlaza = async () => {
      await page.getByRole('button', { name: '광장으로 나가기' }).click({ force: true });
      await waitFrames(page, 2);
    };

    // Enter Study Cafe (360° Meadow HDRI + Polyhaven 1K Furniture + Co-Studiers)
    await enterSpace('스터디카페', /스터디 모듈/, '04_study_cafe.png', 3);
    // Test walking inside Study Cafe (standing up from seated pose)
    await page.keyboard.down('KeyW');
    await waitFrames(page, 4);
    await page.keyboard.up('KeyW');
    await shot('05_study_cafe_walking.png');
    await exitToPlaza();

    // Enter Cinema, Arcade, Cafe, Karaoke
    await enterSpace('영화관', /홀로 시네마/, '06_cinema.png', 3);
    await exitToPlaza();

    await enterSpace('오락실', /심 아케이드/, '07_arcade.png', 3);
    await exitToPlaza();

    await enterSpace('카페', /궤도 라운지/, '08_cafe.png', 3);
    await exitToPlaza();

    await enterSpace('노래방', /보컬 스테이지/, '09_karaoke.png', 3);
    await exitToPlaza();

    await context.close();

    // 2. Mobile (390x844) Layout & Space Switch Verification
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
    await waitFrames(mPage, 3);
    if (OUT_DIR) {
      await mPage.screenshot({ path: path.join(OUT_DIR, '10_mobile_plaza.png') });
    }

    const overflow = await mPage.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    if (overflow) {
      throw new Error('Mobile viewport has horizontal overflow!');
    }

    await mPage.getByRole('button', { name: /스터디카페/ }).first().click({ force: true });
    await mPage.getByRole('button', { name: '광장으로 나가기' }).waitFor({ state: 'visible', timeout: 16000 });
    await waitFrames(mPage, 3);
    if (OUT_DIR) {
      await mPage.screenshot({ path: path.join(OUT_DIR, '11_mobile_study.png') });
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
