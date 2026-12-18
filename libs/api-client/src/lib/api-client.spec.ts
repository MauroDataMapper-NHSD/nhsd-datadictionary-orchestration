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
import { vi } from 'vitest';
import { createOrchestrationApiClient } from './api-client';

describe('apiClient', () => {
  it('should work', () => {
    const client = createOrchestrationApiClient('http://localhost:8080');
    expect(client).toBeTruthy();
  });

  it('should check whether the current session is authenticated', async () => {
    const response = {
      ok: true,
      json: vi.fn().mockResolvedValue({ body: { authenticatedSession: true } })
    } as unknown as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').isAuthenticated()
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/session/isAuthenticated',
      { credentials: 'include' }
    );
    fetchMock.mockRestore();
  });

  it('should return false when the current session is unauthenticated', async () => {
    const response = { status: 401 } as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').isAuthenticated()
    ).resolves.toBe(false);

    fetchMock.mockRestore();
  });

  it('should load the current user from an authenticated session', async () => {
    const response = {
      ok: true,
      json: vi.fn().mockResolvedValue({
        body: {
          id: 'user-1',
          emailAddress: 'user@example.com',
          firstName: 'Test',
          lastName: 'User',
          needsToResetPassword: false,
          groups: [{ name: 'DataManager' }]
        }
      })
    } as unknown as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').getCurrentUser()
    ).resolves.toEqual({
      id: 'user-1',
      emailAddress: 'user@example.com',
      firstName: 'Test',
      lastName: 'User',
      userRole: 'DataManager',
      needsToResetPassword: false
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/catalogueUsers/currentUser',
      { credentials: 'include' }
    );
    fetchMock.mockRestore();
  });

  it('should download CodeSystems from the publish endpoint', async () => {
    const blob = new Blob(['codesystems']);
    const response = {
      ok: true,
      headers: new Headers({ 'content-disposition': 'attachment; filename="codesystems.zip"' }),
      blob: vi.fn().mockResolvedValue(blob)
    } as unknown as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').generateCodeSystems('branch-a')
    ).resolves.toEqual({ blob, filename: 'codesystems.zip' });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/nhsdd/branch-a/publish/codeSystems',
      { credentials: 'include' }
    );
    fetchMock.mockRestore();
  });

  it('should return preview paths and stereotypes for multiple input paths', async () => {
    const response = {
      ok: true,
      json: vi.fn().mockResolvedValue({
        body: [
          {
            originalPath: 'te:NHS Business Definitions|tm:Care Personnel',
            path: '/preview/branch-a/businessDefinition/item-123',
            stereotype: 'businessDefinition'
          },
          {
            originalPath: 'tm:Information Standards|tm:Example',
            path: '/preview/branch-a/informationStandard/item-456',
            stereotype: 'informationStandard'
          }
        ]
      })
    } as unknown as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').getPreviewPaths(
        'branch-a',
        [
          'te:NHS Business Definitions|tm:Care Personnel',
          'tm:Information Standards|tm:Example'
        ]
      )
    ).resolves.toEqual([
      {
        originalPath: 'te:NHS Business Definitions|tm:Care Personnel',
        path: '/preview/branch-a/businessDefinition/item-123',
        stereotype: 'businessDefinition'
      },
      {
        originalPath: 'tm:Information Standards|tm:Example',
        path: '/preview/branch-a/informationStandard/item-456',
        stereotype: 'informationStandard'
      }
    ]);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/nhsdd/branch-a/previewPath?path=te%3ANHS+Business+Definitions%7Ctm%3ACare+Personnel&path=tm%3AInformation+Standards%7Ctm%3AExample',
      { credentials: 'include' }
    );
    fetchMock.mockRestore();
  });

  it('should submit a TOS import as multipart form data', async () => {
    const response = { ok: true } as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
    const file = new File(['<tos/>'], 'dataset.xml', { type: 'text/xml' });

    await expect(
      createOrchestrationApiClient('http://localhost:8080').importDataSetFromTos({
        modelName: 'CDS V6-2-3',
        importFile: file,
        folderId: 'folder-123',
        description: '<p>Dataset description</p>'
      })
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/dataModels/import/uk.nhs.datadictionary.importer/DataSetTOSImporter/1.0.0',
      expect.objectContaining({
        credentials: 'include',
        method: 'POST'
      })
    );

    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    const formData = requestInit.body as FormData;
    expect(formData.get('modelName')).toBe('CDS V6-2-3');
    expect(formData.get('folderId')).toBe('folder-123');
    expect(formData.get('description')).toBe('<p>Dataset description</p>');
    const uploadedFile = formData.get('importFile') as File;
    expect(uploadedFile.name).toBe('dataset.xml');
    expect(await uploadedFile.text()).toBe('<tos/>');
    expect(requestInit.headers).toBeUndefined();

    fetchMock.mockRestore();
  });
});
