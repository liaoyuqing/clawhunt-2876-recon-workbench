import { Button, Card } from 'tdesign-react';
import { useNavigate } from 'react-router-dom';

export function NoPermission() {
  const navigate = useNavigate();
  return (
    <div className="permission-wrap" data-testid="no-permission">
      <Card bordered className="permission-card">
        <div className="permission-code">403</div>
        <h2 className="permission-title">无权访问</h2>
        <p className="permission-desc">该页面仅财务角色可用</p>
        <p className="permission-hint">如需处理回款核销，请联系财务负责人开通权限。</p>
        <Button theme="primary" onClick={() => navigate('/')} data-testid="back-workbench">
          返回工作台
        </Button>
      </Card>
    </div>
  );
}
