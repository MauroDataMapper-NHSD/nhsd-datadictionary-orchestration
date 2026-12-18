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
import {
  Modal,
  Button,
  TextInput,
  PasswordInput,
  Stack,
  Box,
  Group,
  Grid,
  Paper,
  Text,
  Alert,
  Loader,
  Image
} from '@mantine/core';
import type { ReactElement } from 'react';
import { useState, useEffect } from 'react';

export interface OpenIdConnectProvider {
  id: string;
  label: string;
  imageUrl?: string;
  authorizationEndpoint?: string;
}

export interface SignInDialogProps {
  opened: boolean;
  onClose: () => void;
  onSignIn: (username: string, password: string) => Promise<void>;
  onOpenIdConnect?: (provider: OpenIdConnectProvider) => Promise<void>;
  providers?: OpenIdConnectProvider[];
  isLoading?: boolean;
  error?: string;
}

export function SignInDialog({
  opened,
  onClose,
  onSignIn,
  onOpenIdConnect,
  providers = [],
  isLoading = false,
  error: initialError = ''
}: SignInDialogProps): ReactElement {
  const [error, setError] = useState<string>(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setError(initialError);
  }, [initialError]);

  const validateForm = () => {
    const nextEmailError = !email
      ? 'Email is required'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? 'Invalid email address'
        : null;
    const nextPasswordError = !password ? 'Password is required' : null;

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    return !nextEmailError && !nextPasswordError;
  };

  const handleSignIn = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await onSignIn(email, password);
      setEmail('');
      setPassword('');
      setEmailError(null);
      setPasswordError(null);
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unable to sign in. Please try again later.';
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenIdConnect = async (provider: OpenIdConnectProvider) => {
    try {
      setIsSubmitting(true);
      setError('');
      if (onOpenIdConnect) {
        await onOpenIdConnect(provider);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : `Unable to authenticate with ${provider.label}`;
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Sign in"
      centered
      size="xl"
      closeButtonProps={{ 'aria-label': 'Close modal' }}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed" ta="center">
          Please sign in to continue using Mauro
        </Text>

        <Grid gutter="lg" align="stretch">
          <Grid.Col span={{ base: 12, sm: providers.length > 0 ? 6 : 12 }}>
            <Box
              component="form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSignIn();
              }}
            >
              <Stack gap="sm">
                <TextInput
                  label="Email"
                  placeholder="Enter your email"
                  type="email"
                  disabled={isSubmitting}
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  onBlur={() => setEmailError(!email ? 'Email is required' : null)}
                  error={emailError}
                />
                <PasswordInput
                  label="Password"
                  placeholder="Enter your password"
                  disabled={isSubmitting}
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                  onBlur={() => setPasswordError(!password ? 'Password is required' : null)}
                  error={passwordError}
                />

                {error && (
                  <Alert color="red" title="Sign in failed">
                    {error}
                  </Alert>
                )}

                <Button type="submit" fullWidth disabled={isSubmitting || isLoading}>
                  {isSubmitting || isLoading ? <Loader size="xs" /> : 'Sign in'}
                </Button>
              </Stack>
            </Box>
          </Grid.Col>
          {providers.length > 0 && (
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <Paper component="section" aria-labelledby="openid-connect-title" withBorder p="lg" h="100%">
                <Stack gap="md">
                  <Text id="openid-connect-title" fw={600}>
                    OpenID Connect
                  </Text>
                  {providers.map((provider) => (
                    <Group key={provider.id} gap="md" wrap="nowrap">
                      {provider.imageUrl && (
                        <Paper
                          withBorder
                          p="xs"
                          w={72}
                          h={72}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flex: '0 0 auto'
                          }}
                        >
                          <Image
                            src={provider.imageUrl}
                            alt={provider.label}
                            w={56}
                            h={56}
                            fit="contain"
                          />
                        </Paper>
                      )}
                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        onClick={() => handleOpenIdConnect(provider)}
                        disabled={isSubmitting || isLoading}
                        style={{ flex: 1 }}
                      >
                        Sign in with {provider.label}
                      </Button>
                    </Group>
                  ))}
                </Stack>
              </Paper>
            </Grid.Col>
          )}
        </Grid>
      </Stack>
    </Modal>
  );
}

export default SignInDialog;

