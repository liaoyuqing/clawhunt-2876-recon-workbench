#!/usr/bin/env node
// 生产包扫描：mock 会话、MSW 与 fixture 标识不得进入 dist。
// 只读取构建产物，不修改源码；若 public 把 dev-only 的 worker 复制进 dist，一并删除。
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = join(process.cwd(), 'dist');
const assets = join(dist, 'assets');
const FORBIDDEN = ['__MOCK_SESSION__', 'VITE_MOCK_ROLE', 'mockServiceWorker', 'U-GUEST', 'msw'];

if (!existsSync(assets)) {
  console.error('[prod-bundle] dist/assets 不存在，请先运行 npm run build');
  process.exit(1);
}

function jsFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return jsFiles(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

const files = jsFiles(assets);
const hits = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const token of FORBIDDEN) {
    if (text.includes(token)) hits.push({ file: relative(dist, file), token });
  }
}

const worker = join(dist, 'mockServiceWorker.js');
if (existsSync(worker)) {
  rmSync(worker);
  console.log('removed dist/mockServiceWorker.js (dev-only MSW worker)');
}

if (hits.length > 0) {
  for (const hit of hits) console.error(`[prod-bundle] ${hit.file}: ${hit.token}`);
  console.error(`prod-bundle FAILED: ${hits.length} forbidden hits in ${files.length} files`);
  process.exit(1);
}

console.log(`prod-bundle clean: ${files.length} files scanned`);
