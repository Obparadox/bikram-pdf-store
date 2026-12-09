import { describe, expect, it, vi } from 'vitest';
import {
  fetchDocWithOfflineFallback,
  isFirestoreOfflineError,
  resolveDocExistenceOfflineSafe,
} from '../utils/firestoreOffline';

describe('Firestore offline resilience helpers', () => {
  it('identifies offline Firebase errors and ignores security/permission errors', () => {
    expect(
      isFirestoreOfflineError(
        Object.assign(new Error('Failed to get document because the client is offline.'), {
          code: 'unavailable',
        })
      )
    ).toBe(true);

    expect(
      isFirestoreOfflineError(new Error('Failed to get document because the client is offline.'))
    ).toBe(true);

    expect(
      isFirestoreOfflineError(
        new Error(
          "Could not reach Cloud Firestore backend. Backend didn't respond within 10 seconds."
        )
      )
    ).toBe(true);

    expect(
      isFirestoreOfflineError(
        Object.assign(new Error('Missing or insufficient permissions.'), {
          code: 'permission-denied',
        })
      )
    ).toBe(false);
  });

  it('falls back to cached snapshot when getDoc fails offline', async () => {
    const serverErr = Object.assign(
      new Error('Failed to get document because the client is offline.'),
      { code: 'unavailable' }
    );
    const cacheSnap = { exists: () => true, id: 'studio-123' };

    const res = await fetchDocWithOfflineFallback(
      async () => {
        throw serverErr;
      },
      async () => cacheSnap
    );

    expect(res.offline).toBe(true);
    expect(res.fromCache).toBe(true);
    expect(res.snapshot).toBe(cacheSnap);
  });

  it('rethrows permission errors instead of masking security failures', async () => {
    const permErr = Object.assign(new Error('Missing or insufficient permissions.'), {
      code: 'permission-denied',
    });

    await expect(
      fetchDocWithOfflineFallback(
        async () => {
          throw permErr;
        },
        async () => ({ exists: () => false })
      )
    ).rejects.toThrow('Missing or insufficient permissions.');
  });

  it('skips server getDoc when draft already exists in synced state', async () => {
    const fetchServer = vi.fn(async () => ({ exists: () => true }));
    const res = await resolveDocExistenceOfflineSafe({
      knownExists: true,
      fetchServer,
    });

    expect(res).toEqual({ exists: true, offlineFallback: false });
    expect(fetchServer).not.toHaveBeenCalled();
  });

  it('allows new draft creation cleanly when getDoc fails offline with empty cache', async () => {
    const offlineErr = new Error('Failed to get document because the client is offline.');
    const res = await resolveDocExistenceOfflineSafe({
      knownExists: false,
      fetchServer: async () => {
        throw offlineErr;
      },
      fetchCache: async () => {
        throw offlineErr;
      },
    });

    expect(res).toEqual({ exists: false, offlineFallback: true });
  });
});
