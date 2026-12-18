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
import { MantineProvider } from '@mantine/core';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import SignInDialog from './sign-in-dialog';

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

describe('SignInDialog', () => {
  it('should place OpenID Connect sign-in beside password sign-in', () => {
    const { getByRole } = render(
      <MantineProvider>
        <SignInDialog
          opened
          onClose={vi.fn()}
          onSignIn={vi.fn().mockResolvedValue(undefined)}
          onOpenIdConnect={vi.fn().mockResolvedValue(undefined)}
          providers={[{ id: 'provider-1', label: 'Example', imageUrl: '/example-logo.svg' }]}
        />
      </MantineProvider>
    );

    const passwordSignIn = getByRole('button', { name: 'Sign in' });
    const openIdSignIn = getByRole('button', { name: 'Sign in with Example' });
    const openIdPanel = getByRole('region', { name: 'OpenID Connect' });
    const providerLogo = getByRole('img', { name: 'Example' });

    expect(openIdPanel.contains(openIdSignIn)).toBe(true);
    expect(openIdPanel.contains(passwordSignIn)).toBe(false);
    expect(openIdPanel.contains(providerLogo)).toBe(true);
    expect(providerLogo.closest('button')).toBeNull();
    expect(openIdSignIn.getAttribute('type')).toBe('button');
  });
});
