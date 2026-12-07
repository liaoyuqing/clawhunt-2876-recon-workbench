import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'tdesign-react/es/style/index.css';
import './styles.css';
import App from './App';
import { ROLE_STORAGE_KEY } from './mock/role';

async function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  const role = params.get('role');
  if (role === 'sales' || role === 'finance') {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  }
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false') {
    const { worker } = await import('./mock/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
  }
  const container = document.getElementById('root');
  if (!container) throw new Error('缺少 #root 容器');
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
}

void bootstrap();
