import { setupServer } from 'msw/node';
import { handlers } from '../src/mock/handlers';

export const server = setupServer(...handlers);
