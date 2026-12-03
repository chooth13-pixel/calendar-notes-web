import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persistent-storage';

function stubStorage(storage: Partial<StorageManager> | undefined) {
  vi.stubGlobal('navigator', { ...navigator, storage });
}

describe('requestPersistentStorage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it(`GIVEN storage that is not persistent yet
    WHEN the app requests persistent storage
    AND the browser agrees
    THEN it asks the browser once
    AND answers persistent`, async () => {
    // Arrange
    const persist = vi.fn().mockResolvedValue(true);
    stubStorage({ persisted: vi.fn().mockResolvedValue(false), persist });

    // Act
    const answer = await requestPersistentStorage();

    // Assert
    expect(persist).toHaveBeenCalledOnce();
    expect(answer).toBe('persistent');
  });

  it(`GIVEN storage that is already persistent
    WHEN the app requests persistent storage
    THEN it doesn't ask the browser again
    AND answers persistent`, async () => {
    // Arrange
    const persist = vi.fn().mockResolvedValue(true);
    stubStorage({ persisted: vi.fn().mockResolvedValue(true), persist });

    // Act
    const answer = await requestPersistentStorage();

    // Assert
    expect(persist).not.toHaveBeenCalled();
    expect(answer).toBe('persistent');
  });

  it(`GIVEN storage that is not persistent yet
    WHEN the app requests persistent storage
    AND the browser says no
    THEN it answers best effort`, async () => {
    // Arrange
    stubStorage({
      persisted: vi.fn().mockResolvedValue(false),
      persist: vi.fn().mockResolvedValue(false),
    });

    // Act
    const answer = await requestPersistentStorage();

    // Assert
    expect(answer).toBe('best-effort');
  });

  it(`GIVEN storage that is not persistent yet
    WHEN the app requests persistent storage
    AND the browser fails with an error
    THEN it answers best effort`, async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubStorage({
      persisted: vi.fn().mockResolvedValue(false),
      persist: vi.fn().mockRejectedValue(new Error('Storage is unavailable')),
    });

    // Act
    const answer = await requestPersistentStorage();

    // Assert
    expect(answer).toBe('best-effort');
  });

  it.each([
    { setup: 'has no storage manager', storage: undefined },
    { setup: 'has a storage manager without persist', storage: {} },
  ])(
    `GIVEN a browser that $setup
    WHEN the app requests persistent storage
    THEN it answers unsupported`,
    async ({ storage }) => {
      // Arrange
      stubStorage(storage);

      // Act
      const answer = await requestPersistentStorage();

      // Assert
      expect(answer).toBe('unsupported');
    },
  );
});
