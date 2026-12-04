import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { act, cleanup, configure } from '@testing-library/react';
import { server } from '@mocks/server';
import { resetMockServerData } from '@mocks/handlers';
import { useAuthStore } from '@store/authStore';

// Lazy-loaded pages and MUI interactions routinely exceed the 1s default under parallel test load.
configure({ asyncUtilTimeout: 4000 });

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  resetMockServerData();
  act(() => {
    useAuthStore.setState({ token: null, user: null });
  });
  cleanup();
});

afterAll(() => {
  server.close();
});
