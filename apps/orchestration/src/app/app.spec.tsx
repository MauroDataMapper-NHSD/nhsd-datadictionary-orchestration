/*
Copyright 2021-2024 NHS England

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.

SPDX-License-Identifier: Apache-2.0
*/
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
