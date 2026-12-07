import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { RoleGate } from './components/RoleGate';
import ReconciliationPage from './pages/ReconciliationPage';

function Shell() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/finance/reconciliation" replace />} />
        <Route
          path="/finance/reconciliation"
          element={
            <RoleGate>
              <ReconciliationPage />
            </RoleGate>
          }
        />
        <Route path="*" element={<Navigate to="/finance/reconciliation" replace />} />
      </Route>
    </Routes>
  );
}
