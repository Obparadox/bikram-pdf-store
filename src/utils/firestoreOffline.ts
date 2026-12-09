export function isFirestoreOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();

  return (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    code === 'deadline-exceeded' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond") ||
    msg.includes('network error') ||
    msg.includes('transport errored')
  );
}

export interface OfflineDocFetchResult<TSnap> {
  snapshot: TSnap | null;
  fromCache: boolean;
  offline: boolean;
}

export async function fetchDocWithOfflineFallback<TSnap>(
  fetchServer: () => Promise<TSnap>,
  fetchCache?: () => Promise<TSnap>
): Promise<OfflineDocFetchResult<TSnap>> {
  try {
    const snapshot = await fetchServer();
    return { snapshot, fromCache: false, offline: false };
  } catch (err) {
    if (!isFirestoreOfflineError(err)) {
      throw err;
    }
    if (fetchCache) {
      try {
        const cached = await fetchCache();
        return { snapshot: cached, fromCache: true, offline: true };
      } catch {
        // Document not yet stored in local cache while offline
      }
    }
    return { snapshot: null, fromCache: false, offline: true };
  }
}

export async function resolveDocExistenceOfflineSafe<TSnap extends { exists(): boolean }>(params: {
  knownExists: boolean;
  fetchServer: () => Promise<TSnap>;
  fetchCache?: () => Promise<TSnap>;
}): Promise<{ exists: boolean; offlineFallback: boolean }> {
  if (params.knownExists) {
    return { exists: true, offlineFallback: false };
  }

  const res = await fetchDocWithOfflineFallback(params.fetchServer, params.fetchCache);
  if (!res.snapshot) {
    return { exists: false, offlineFallback: res.offline };
  }
  return {
    exists: res.snapshot.exists(),
    offlineFallback: res.offline,
  };
}
