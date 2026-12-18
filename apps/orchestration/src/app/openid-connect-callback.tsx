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
import { Alert, Loader, Stack, Text, Title } from '@mantine/core';
import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createOrchestrationApiClient } from 'api-client';
import { getOpenIdConnectRedirectUri, persistUserSession, restoreUserSession } from './auth';
import { STORAGE_KEYS, ROUTES, ERROR_MESSAGES } from './constants';

const api = createOrchestrationApiClient(import.meta.env.VITE_MAURO_BASE_URL ?? 'http://localhost:8080');

function getCallbackParams() {
  const searchParams = new URLSearchParams(window.location.search);
  return {
    code: searchParams.get('code') ?? '',
    state: searchParams.get('state') ?? '',
    sessionState: searchParams.get('session_state') ?? searchParams.get('sessionState') ?? '',
    providerId: localStorage.getItem(STORAGE_KEYS.OPENID_CONNECT_PROVIDER_ID) ?? ''
  };
}

export function OpenIdConnectCallbackPage(): ReactElement {
  const navigate = useNavigate();
  const [message, setMessage] = useState('Completing OpenID Connect sign in...');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleCallback = async () => {
      try {
        if (await restoreUserSession(api)) {
          navigate(ROUTES.PREVIEW, { replace: true, state: { showInitialBranchPicker: true } });
          return;
        }

        const { code, state, sessionState, providerId } = getCallbackParams();
        if (!providerId || !code || !state) {
          setError(ERROR_MESSAGES.OPENID_MISSING_PARAMS);
          return;
        }

        setMessage('Signing you in...');
        const user = await api.signIn({
          openidConnectProviderId: providerId,
          state,
          sessionState,
          code,
          redirectUrl: getOpenIdConnectRedirectUri()
        });
        persistUserSession(user);
        navigate(ROUTES.PREVIEW, { replace: true, state: { showInitialBranchPicker: true } });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete sign in.');
      }
    };

    void handleCallback();
  }, [navigate]);

  return (
    <Stack align="center" justify="center" py="xl">
      <Title order={2}>Sign in</Title>
      {error ? <Alert color="red">{error}</Alert> : <Loader />}
      <Text c="dimmed" ta="center">
        {error || message}
      </Text>
    </Stack>
  );
}

export default OpenIdConnectCallbackPage;




