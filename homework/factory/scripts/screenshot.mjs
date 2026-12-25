// Saves a screenshot of the running app, using the installed Edge or Chrome. No packages needed. From homework/:
//   node factory/scripts/screenshot.mjs US-001 <name> http://localhost:4200/<path> [--size 1440x900]
// Saved as factory/reviews/screenshots/US-001_<name>_<change hash>.png, so the gate can match it to the change.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FACTORY, change, short } from './gate-lib.mjs';

const stop = (text, code = 64) => {
  process.stderr.write(`${text}\n`);
  process.exit(code);
};
const [us, name, address, flag, size = '1440x900'] = process.argv.slice(2);
if (!/^US-\d+$/.test(us ?? '') || !/^[a-z0-9-]+$/.test(name ?? '') || (flag && flag !== '--size') || !/^\d{3,4}x\d{3,4}$/.test(size))
  stop('Usage: screenshot.mjs US-<number> <name: a-z, 0-9, -> http://localhost:<port>/<path> [--size <width>x<height>]');
const url = URL.canParse(address ?? '') ? new URL(address) : null;
if (url?.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) stop('Only the local app can be captured: use an http://localhost address.');

const status = await fetch(url, { headers: { accept: 'text/html' } }).then((r) => r.status, () => null);
if (status !== 200) stop(`${url} did not answer with a page (${status ?? 'no connection'}). Start the app first.`, 1);

const folders = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
const browsers = [
  ...folders.map((f) => join(f, 'Microsoft/Edge/Application/msedge.exe')),
  ...folders.map((f) => join(f, 'Google/Chrome/Application/chrome.exe')),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
];
const browser = browsers.find(existsSync);
if (!browser) stop('Neither Edge nor Chrome was found.', 1);

const folder = join(FACTORY, 'reviews', 'screenshots');
mkdirSync(folder, { recursive: true });
const file = join(folder, `${us}_${name}_${short(change().sha256)}.png`);
rmSync(file, { force: true });
const profile = mkdtempSync(join(tmpdir(), 'factory-screenshot-'));
const result = spawnSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, `--window-size=${size.replace('x', ',')}`, '--virtual-time-budget=10000', `--screenshot=${file}`, url.href], { encoding: 'utf8', timeout: 60_000 });
rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
if (!existsSync(file) || !statSync(file).size) stop(`The browser saved no screenshot. ${result.error?.message ?? result.stderr?.slice(-500)}`, 1);
process.stdout.write(`${file}\n`);
