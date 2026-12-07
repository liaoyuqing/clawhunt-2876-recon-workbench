import { useEffect, useState, type ReactNode } from 'react';
import { Button, Loading } from 'tdesign-react';
import { fetchMe } from '../services/reconciliation';
import { NoPermission } from './NoPermission';

type GateState = 'loading' | 'ready' | 'denied' | 'error';

/**
 * 路由级角色守卫：非财务角色不挂载页面主体，
 * 因此不会发出流水列表请求，也不会渲染筛选与表格节点。
 */
export function RoleGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>('loading');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let alive = true;
    setState('loading');
    fetchMe()
      .then((me) => {
        if (!alive) return;
        setState(me.roles.includes('finance') ? 'ready' : 'denied');
      })
      .catch(() => {
        if (alive) setState('error');
      });
    return () => {
      alive = false;
    };
  }, [reloadToken]);

  if (state === 'loading') {
    return (
      <div className="gate-loading" data-testid="role-loading">
        <Loading loading text="正在校验权限" />
      </div>
    );
  }
  if (state === 'denied') {
    return <NoPermission />;
  }
  if (state === 'error') {
    return (
      <div className="gate-error" data-testid="role-error">
        <p>权限校验失败，请稍后重试。</p>
        <Button variant="outline" onClick={() => setReloadToken((value) => value + 1)}>
          重新校验
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
