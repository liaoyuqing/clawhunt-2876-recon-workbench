import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { setMockSession } from '../src/mock/session';

/** 测试里显式注入登录态，等价于服务端会话；不再通过 URL 参数指定角色。 */
export function signIn(role: 'finance' | 'sales'): void {
  if (role === 'finance') {
    setMockSession({ user_id: 'U-9001', name: '陈晓（财务）', roles: ['finance'] });
  } else {
    setMockSession({ user_id: 'U-9002', name: '周航（招商）', roles: ['sales'] });
  }
}

export function renderApp(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>,
  );
}
