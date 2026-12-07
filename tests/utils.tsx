import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { ROLE_STORAGE_KEY } from '../src/mock/role';

export function setRole(role: 'finance' | 'sales'): void {
  localStorage.setItem(ROLE_STORAGE_KEY, role);
}

export function renderApp(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>,
  );
}
