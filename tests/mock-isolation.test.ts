import { afterEach, describe, expect, it, vi } from 'vitest';

const GUEST = { user_id: 'U-GUEST', name: '未登录访客', roles: [] as string[] };
const FINANCE = { user_id: 'U-9001', name: '陈晓（财务）', roles: ['finance'] };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  delete (window as Window & { __MOCK_SESSION__?: unknown }).__MOCK_SESSION__;
});

describe('mock 层隔离', () => {
  it('非 DEV 构建下会话恒为访客，setMockSession 不生效', async () => {
    vi.stubEnv('DEV', false);
    window.__MOCK_SESSION__ = FINANCE;
    vi.resetModules();
    const session = await import('../src/mock/session');

    expect(session.getMockSession()).toEqual(GUEST);
    session.setMockSession(FINANCE);
    expect(session.getMockSession()).toEqual(GUEST);
    expect(session.isFinance()).toBe(false);
  });

  it('DEV 会话只存在于当前模块实例，重新加载后回到访客', async () => {
    vi.stubEnv('DEV', true);
    vi.resetModules();
    const first = await import('../src/mock/session');
    first.setMockSession(FINANCE);
    expect(first.getMockSession().roles).toEqual(['finance']);

    vi.resetModules();
    const second = await import('../src/mock/session');
    expect(second.getMockSession()).toEqual(GUEST);
  });

  it('流水 fixture 只在模块内存，重新加载后恢复 12 条初始数据', async () => {
    vi.stubEnv('DEV', true);
    vi.resetModules();
    const first = await import('../src/mock/db');
    expect(first.db.flows).toHaveLength(12);
    expect(first.db.flows[0].status).toBe('suggested');
    first.db.flows[0].status = 'ignored';

    vi.resetModules();
    const second = await import('../src/mock/db');
    expect(second.db.flows).toHaveLength(12);
    expect(second.db.flows[0].status).toBe('suggested');
  });
});
