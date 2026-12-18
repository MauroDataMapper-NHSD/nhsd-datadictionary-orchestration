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
