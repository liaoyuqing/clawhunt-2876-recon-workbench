import { useEffect, useState, type ReactNode } from 'react';
import { Menu, Tag } from 'tdesign-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchMe } from '../services/reconciliation';
import type { Me } from '../services/types';

export function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    let alive = true;
    fetchMe()
      .then((data) => {
        if (alive) setMe(data);
      })
      .catch(() => {
        if (alive) setMe(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const isFinance = me?.roles.includes('finance') ?? false;
  const menuValue = location.pathname.startsWith('/finance/reconciliation') ? 'recon' : 'dashboard';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">会</span>
          <div>
            <div className="brand-name">会员空间平台</div>
            <div className="brand-sub">财务工作台 · 演示环境</div>
          </div>
        </div>
        <div className="header-right">
          <Tag variant="outline" theme="default" size="small">
            演示数据均为虚构
          </Tag>
          {me ? (
            <span className="user-chip" data-testid="current-user">
              {me.name} · {isFinance ? '财务' : '招商'}
            </span>
          ) : null}
        </div>
      </header>
      <div className="app-body">
        <aside className="app-sider">
          <Menu value={menuValue} onChange={(value) => {
            if (value === 'recon') navigate('/finance/reconciliation');
          }}>
            <Menu.MenuItem value="dashboard" disabled>
              经营驾驶舱
            </Menu.MenuItem>
            {isFinance ? <Menu.MenuItem value="recon">回款对账</Menu.MenuItem> : null}
          </Menu>
          <div className="sider-note">
            菜单入口按角色渲染，非财务角色看不到「回款对账」。
          </div>
        </aside>
        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}
