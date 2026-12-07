import type { Me } from '../services/types';

export type MockSession = Me;

const GUEST: MockSession = { user_id: 'U-GUEST', name: '未登录访客', roles: [] };

const FINANCE: MockSession = { user_id: 'U-9001', name: '陈晓（财务）', roles: ['finance'] };

declare global {
  interface Window {
    /** 仅 mock 场景使用：在页面脚本执行前注入会话，模拟服务端登录态。 */
    __MOCK_SESSION__?: Partial<MockSession>;
  }
}

function bootstrap(): MockSession {
  // mock 的「登录态」只有两个来源：构建期的开发角色开关，或 Playwright 在页面加载前注入的会话。
  // 两者都不可由地址栏参数改写；真实系统里这个对象来自服务端会话（HttpOnly Cookie）。
  // 生产构建里这段分支会被常量折叠，VITE_MOCK_ROLE 与 window 注入的读取都不会进入产物。
  if (!import.meta.env.DEV) return { ...GUEST, roles: [...GUEST.roles] };
  const envRole = import.meta.env.VITE_MOCK_ROLE;
  const base = envRole === 'finance' ? FINANCE : GUEST;
  if (typeof window === 'undefined') return { ...base, roles: [...base.roles] };
  const injected = window.__MOCK_SESSION__;
  if (!injected) return { ...base, roles: [...base.roles] };
  return {
    user_id: injected.user_id ?? base.user_id,
    name: injected.name ?? base.name,
    roles: Array.isArray(injected.roles) ? [...injected.roles] : [...base.roles],
  };
}

let current: MockSession = bootstrap();

export function getMockSession(): MockSession {
  return { ...current, roles: [...current.roles] };
}

/** 测试/截图脚本显式切换登录态；业务代码不调用，避免前端自行决定角色。 */
export function setMockSession(next: Partial<MockSession>): void {
  // 生产构建里没有 DEV 分支，这个导出会被 tree-shaking 丢弃；即便被保留也改不动会话。
  if (!import.meta.env.DEV) return;
  current = {
    user_id: next.user_id ?? current.user_id,
    name: next.name ?? current.name,
    roles: next.roles ? [...next.roles] : [...current.roles],
  };
}

export function resetMockSession(): void {
  current = { ...GUEST, roles: [] };
}

export function isFinance(): boolean {
  return current.roles.includes('finance');
}