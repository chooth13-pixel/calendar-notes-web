/**
 * The browser's answer to a persistent storage request: `persistent` (only the user can clear the data), `best-effort` (it may clear it when space runs low) or `unsupported`.
 */
export type Answer = 'persistent' | 'best-effort' | 'unsupported';

/**
 * Asks the browser to keep the app's data even when space runs low, and returns its answer; never rejects.
 * @example const answer = await requestPersistentStorage()
 */
export async function requestPersistentStorage(): Promise<Answer> {
  if (!navigator.storage?.persist) {
    return 'unsupported';
  }
  try {
    if (
      (await navigator.storage.persisted()) ||
      (await navigator.storage.persist())
    ) {
      return 'persistent';
    }
  } catch (error) {
    console.error(error);
  }
  return 'best-effort';
}
