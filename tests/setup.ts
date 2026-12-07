import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';
import { resetDb } from '../src/mock/db';
import { resetMockSession } from '../src/mock/session';

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver = ResizeObserverStub;
}

if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

window.scrollTo = () => {};

// Node 26 自带一个未启用的 localStorage 全局，会遮蔽 jsdom 的实现，这里换成内存实现。
const memoryStore = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => (memoryStore.has(key) ? memoryStore.get(key)! : null),
  setItem: (key: string, value: string) => {
    memoryStore.set(key, String(value));
  },
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
  clear: () => {
    memoryStore.clear();
  },
  key: (index: number) => Array.from(memoryStore.keys())[index] ?? null,
  get length() {
    return memoryStore.size;
  },
};
Object.defineProperty(globalThis, 'localStorage', {
  value: memoryStorage as unknown as Storage,
  configurable: true,
  writable: false,
});

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  // jsdom 里的 fetch 不接受相对地址，补一个 origin 再交给 MSW 拦截。
  const patched = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/')) {
      return patched(new URL(input, 'http://recon.test').toString(), init);
    }
    return patched(input as RequestInfo, init);
  }) as typeof fetch;
});

afterEach(() => {
  server.resetHandlers();
  resetDb();
  resetMockSession();
  localStorage.clear();
});

afterAll(() => {
  server.close();
});
