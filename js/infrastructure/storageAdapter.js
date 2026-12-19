export class StorageWriteError extends Error {
  constructor(key, cause) {
    super(`Gagal menyimpan data (${key}) ke penyimpanan browser.`);
    this.name = 'StorageWriteError';
    this.key = key;
    this.cause = cause;
  }
}

/**
 * StorageAdapter contract (LSP):
 * - get(key, fallback) -> parsed JSON value, or fallback when absent/corrupt
 * - set(key, value) -> true on success, false on write error (also invokes onError if provided)
 */
export class LocalStorageAdapter {
  constructor(storage = globalThis.localStorage, onError = null) {
    this.storage = storage;
    this.onError = onError;
  }

  get(key, fallback) {
    try {
      const raw = this.storage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      console.error('Error reading localStorage:', key, error);
      return fallback;
    }
  }

  set(key, value) {
    try {
      this.storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error('Error writing localStorage:', key, error);
      if (this.onError) this.onError(error);
      return false;
    }
  }
}

export class InMemoryStorageAdapter {
  constructor(initialData = {}, { onError = null, failWrites = false } = {}) {
    this.store = new Map();
    this.onError = onError;
    this.failWrites = failWrites;

    for (const [key, value] of Object.entries(initialData)) {
      this.store.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  }

  get(key, fallback) {
    if (!this.store.has(key)) return fallback;
    try {
      return JSON.parse(this.store.get(key));
    } catch {
      return fallback;
    }
  }

  set(key, value) {
    if (this.failWrites) {
      const error = new Error('Simulated storage write failure');
      if (this.onError) this.onError(error);
      return false;
    }
    this.store.set(key, JSON.stringify(value));
    return true;
  }
}
