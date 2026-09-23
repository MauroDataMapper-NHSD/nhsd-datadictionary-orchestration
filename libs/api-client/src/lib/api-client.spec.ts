import { vi } from 'vitest';
import { createOrchestrationApiClient } from './api-client';

describe('apiClient', () => {
  it('should work', () => {
    const client = createOrchestrationApiClient('http://localhost:8080');
    expect(client).toBeTruthy();
  });

  it('should return a preview path and stereotype', async () => {
    const response = {
      ok: true,
      json: vi.fn().mockResolvedValue({
        path: '/preview/branch-a/businessDefinition/item-123',
        stereotype: 'businessDefinition'
      })
    } as unknown as Response;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(
      createOrchestrationApiClient('http://localhost:8080').getPreviewPath(
        'branch-a',
        'te:NHS Business Definitions|tm:Care Personnel'
      )
    ).resolves.toEqual({
      path: '/preview/branch-a/businessDefinition/item-123',
      stereotype: 'businessDefinition'
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/nhsdd/branch-a/previewPath?path=te%3ANHS+Business+Definitions%7Ctm%3ACare+Personnel',
      { credentials: 'include' }
    );
    fetchMock.mockRestore();
  });
});
