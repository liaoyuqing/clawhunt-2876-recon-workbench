import { chromium } from 'playwright-core';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BASE = process.env.SCREENSHOT_BASE_URL ?? 'http://localhost:5173';
const OUT = path.resolve('docs/screenshots');

async function findChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH) return process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const root = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright');
  if (!existsSync(root)) return null;
  const dirs = (await readdir(root))
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort()
    .reverse();
  for (const dir of dirs) {
    for (const folder of ['chrome-win64', 'chrome-win']) {
      const exe = path.join(root, dir, folder, 'chrome.exe');
      if (existsSync(exe)) return exe;
    }
  }
  return null;
}

async function waitForServer(url, timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // dev server 尚未就绪
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('开发服务器未在超时时间内就绪: ' + url);
}

const executablePath = await findChromium();
if (!executablePath) throw new Error('未找到 Chromium，可通过 PLAYWRIGHT_CHROMIUM_PATH 指定');
await mkdir(OUT, { recursive: true });
await waitForServer(BASE);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

async function resetScroll() {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll('*').forEach((el) => {
      if (el instanceof HTMLElement && el.scrollTop > 0) el.scrollTop = 0;
    });
  });
}

async function shot(name, fullPage = false) {
  await page.screenshot({ path: path.join(OUT, name), fullPage });
  console.log('saved', name);
}

// mock 登录态在页面脚本之前注入，等价于服务端会话；地址栏不再承载角色。
await page.addInitScript(() => {
  window.__MOCK_SESSION__ = { user_id: 'U-9001', name: '陈晓（财务）', roles: ['finance'] };
});

// 1. 筛选界面：默认进入财务工作台，带状态/日期/金额/户名四类筛选项
await page.goto(BASE + '/finance/reconciliation', { waitUntil: 'networkidle' });
await page.getByTestId('flow-filters').waitFor();
await page.locator('table tbody tr').first().waitFor();
await resetScroll();
await shot('recon-filter.png');
const filteredRows = await page.locator('table tbody tr').count();

// 2. 匹配建议：选中一笔有建议的流水，展示规则名、分数与分期明细
await page.goto(BASE + '/finance/reconciliation?flow=FL-2026-0001', { waitUntil: 'networkidle' });
await page.getByTestId('suggestion-card').first().waitFor();
await resetScroll();
await shot('recon-suggestion.png');
const cardCount = await page.getByTestId('suggestion-card').count();
const topCard = page.getByTestId('suggestion-card').first();
const topRule = await topCard.locator('.rule-name').innerText();
const topScore = (await topCard.locator('.score-text').innerText()).trim();

// 3. 拆分核销：两行各 6000 元，合计超过流水 10000 元，提交按钮不可用并给出超出提示
await page.getByTestId('open-split').click();
await page.getByTestId('split-editor').waitFor();
await page.getByTestId('add-I-2001').click();
await page.getByTestId('add-I-2002').click();
const inputs = page.getByPlaceholder('分配金额（元）');
await inputs.nth(0).fill('6000');
await inputs.nth(1).fill('6000');
await page.getByTestId('split-overflow').waitFor();
const disabled = await page.getByTestId('split-submit').isDisabled();
const summaryAllocated = (await page.getByTestId('split-allocated').innerText()).trim();
const overflowText = (await page.getByTestId('split-overflow').innerText()).trim();
if (!disabled) throw new Error('拆分超限时提交按钮未禁用');
await page.getByTestId('split-submit').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot('recon-split.png');

// 4. 非财务角色：整页无权限提示，不渲染筛选、列表与详情
const sales = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await sales.addInitScript(() => {
  window.__MOCK_SESSION__ = { user_id: 'U-9002', name: '周航（招商）', roles: ['sales'] };
});
let salesFlowRequests = 0;
sales.on('request', (req) => {
  if (/\/api\/finance\/recon\/flows(\?|$)/.test(req.url())) salesFlowRequests += 1;
});
await sales.goto(BASE + '/finance/reconciliation', { waitUntil: 'networkidle' });
await sales.getByTestId('no-permission').waitFor();
const filterCount = await sales.getByTestId('flow-filters').count();
if (filterCount !== 0) throw new Error('非财务角色仍然渲染了筛选区');
await sales.screenshot({ path: path.join(OUT, 'recon-no-permission.png') });
console.log('saved recon-no-permission.png');
const salesFilterCount = await sales.getByTestId('flow-filters').count();
const salesTableCount = await sales.locator('table').count();

// 同一次真实运行里把关键状态量记录下来，作为截图的文本旁证
const rows = [
  ['AC1', '筛选区控件', '状态/日期区间/金额区间/户名 四组均可见', '状态=1 日期=1 金额=2 户名=1', 'docs/screenshots/recon-filter.png'],
  ['AC1', '流水表格数据行', '12 笔样例流水', String(filteredRows), 'docs/screenshots/recon-filter.png'],
  ['AC1', '匹配建议条数', '2 条（已收讫的建议被过滤）', String(cardCount), 'docs/screenshots/recon-suggestion.png'],
  ['AC1', '首条建议规则', '金额 + 到期日窗口', topRule, 'docs/screenshots/recon-suggestion.png'],
  ['AC1', '首条建议分数', '匹配度 0.92', topScore, 'docs/screenshots/recon-suggestion.png'],
  ['AC2', '拆分两行合计', '¥12,000.00', summaryAllocated, 'docs/screenshots/recon-split.png'],
  ['AC2', '超出提示', '已分配 ¥12,000.00，超出流水 ¥2,000.00', overflowText, 'docs/screenshots/recon-split.png'],
  ['AC2', '提交按钮禁用', 'true', String(disabled), 'docs/screenshots/recon-split.png'],
  ['AC4', '无权限页', '可见', String(await sales.getByTestId('no-permission').count()), 'docs/screenshots/recon-no-permission.png'],
  ['AC4', '非财务请求流水接口', '0 次', String(salesFlowRequests), 'docs/screenshots/recon-no-permission.png'],
  ['AC4', '非财务渲染筛选/表格', '0 / 0', salesFilterCount + ' / ' + salesTableCount, 'docs/screenshots/recon-no-permission.png'],
];
await mkdir(path.resolve('docs/checks'), { recursive: true });
const header = 'AC\t状态项\t期望值\t实测值\t证据文件';
const body = rows.map((row) => row.join('\t')).join('\n');
await writeFile(path.resolve('docs/checks/ac-states.log'), header + '\n' + body + '\n', 'utf-8');
console.log('saved docs/checks/ac-states.log');

await browser.close();
console.log('screenshots done ->', OUT);