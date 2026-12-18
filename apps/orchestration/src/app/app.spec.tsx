import { render, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { vi } from 'vitest';

import { BrowserRouter } from 'react-router-dom';

import App from './app';

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: () => ({
    matches: false,
    media: '',
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false
  })
});

describe('App', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'fetch', {
      writable: true,
      value: vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ body: [] })
      } as Response)
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('should render successfully', async () => {
    const { baseElement } = render(
      <MantineProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </MantineProvider>
    );

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalled();
    });

    expect(baseElement).toBeTruthy();
  });

  it('should render the home route content', async () => {
    const { getByText } = render(
      <MantineProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </MantineProvider>
    );

    await waitFor(() => {
      expect(getByText(/With this application, you can:/i)).toBeTruthy();
    });
  });

  it('should restore the current user from an authenticated backend session', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.endsWith('/api/session/isAuthenticated')
        ? { body: { authenticatedSession: true } }
        : url.endsWith('/api/catalogueUsers/currentUser')
          ? {
              body: {
                id: 'user-1',
                emailAddress: 'user@example.com',
                firstName: 'Test',
                lastName: 'User',
                groups: [{ name: 'DataManager' }]
              }
            }
          : { body: [] };

      return Promise.resolve({
        ok: true,
        json: async () => body
      } as Response);
    });
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: fetchMock
    });

    render(
      <MantineProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </MantineProvider>
    );

    await waitFor(() => {
      expect(localStorage.getItem('userId')).toBe('user-1');
      expect(localStorage.getItem('userName')).toBe('user@example.com');
      expect(localStorage.getItem('role')).toBe('datamanager');
    });
  });
});
