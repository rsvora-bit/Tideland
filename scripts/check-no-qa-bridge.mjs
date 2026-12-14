/**
 * Verify an ordinary production build (VITE_TIDELAND_QA=0) does not expose
 * the mutable browser QA bridge (`window.__TIDELAND`).
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const url = process.env.TIDELAND_QA_URL || 'http://127.0.0.1:4173/';
const angle = process.env.TIDELAND_QA_ANGLE || (process.platform === 'darwin' ? 'metal' : 'swiftshader');
const executablePath = process.env.CHROME_BIN || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);

const launchArgs = ['--enable-webgl'];
if (angle === 'swiftshader') launchArgs.push('--enable-unsafe-swiftshader');
launchArgs.push('--use-gl=angle', `--use-angle=${angle}`);

const browser = await chromium.launch({ headless: true, executablePath, args: launchArgs });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('.menu-footer').waitFor({ timeout: 180000 });
  await page.locator('.loading-screen').waitFor({ state: 'hidden', timeout: 180000 });
  const bridgeType = await page.evaluate(() => typeof window.__TIDELAND);
  assert.equal(bridgeType, 'undefined', `Ordinary production build exposed window.__TIDELAND (typeof=${bridgeType})`);
  assert.deepEqual(errors, [], `Unexpected errors in production smoke: ${errors.join('\n')}`);
  console.log('PASS ordinary production build has no QA bridge and no console/page errors');
} finally {
  await browser.close();
}
