import { MantineProvider } from '@mantine/core';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import OpenIdConnectCallbackPage from './openid-connect-callback';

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

function CurrentPath() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

describe('OpenIdConnectCallbackPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('should restore an authenticated backend session without exchanging callback parameters', async () => {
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
                lastName: 'User'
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

    const { getByTestId } = render(
      <MantineProvider>
        <MemoryRouter initialEntries={['/auth/openid-connect/callback']}>
          <Routes>
            <Route path="/auth/openid-connect/callback" element={<OpenIdConnectCallbackPage />} />
            <Route path="*" element={<CurrentPath />} />
          </Routes>
        </MemoryRouter>
      </MantineProvider>
    );

    await waitFor(() => {
      expect(getByTestId('current-path').textContent).toBe('/preview');
    });
    expect(localStorage.getItem('userId')).toBe('user-1');
    expect(fetchMock).not.toHaveBeenCalledWith(
      'http://localhost:8080/api/authentication/login',
      expect.anything()
    );
  });
});
