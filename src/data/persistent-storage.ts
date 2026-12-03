type Answer = 'persistent' | 'best-effort' | 'unsupported';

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
