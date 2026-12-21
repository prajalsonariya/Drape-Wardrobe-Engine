import { AppError, Result, err, isQuotaError, logger, ok } from "@/core/domain/result";

/**
 * Low-level Key-Value persistence driver.
 * Primary: IndexedDB (large quota, async, non-blocking).
 * Fallback: localStorage (if IndexedDB is blocked/private mode).
 * Test / SSR: pluggable MemoryKvDriver.
 */
export interface KvDriver {
  readonly kind: "indexeddb" | "localstorage" | "memory";
  get(key: string): Promise<Result<string | null>>;
  set(key: string, value: string): Promise<Result<void>>;
  remove(key: string): Promise<Result<void>>;
}

export class MemoryKvDriver implements KvDriver {
  readonly kind = "memory" as const;
  private store = new Map<string, string>();

  async get(key: string): Promise<Result<string | null>> {
    return ok(this.store.get(key) ?? null);
  }

  async set(key: string, value: string): Promise<Result<void>> {
    this.store.set(key, value);
    return ok(undefined);
  }

  async remove(key: string): Promise<Result<void>> {
    this.store.delete(key);
    return ok(undefined);
  }
}

export class LocalStorageKvDriver implements KvDriver {
  readonly kind = "localstorage" as const;

  async get(key: string): Promise<Result<string | null>> {
    if (typeof window === "undefined") return ok(null);
    try {
      return ok(window.localStorage.getItem(key));
    } catch (e) {
      return err("STORAGE_UNAVAILABLE", "localStorage read failed", e);
    }
  }

  async set(key: string, value: string): Promise<Result<void>> {
    if (typeof window === "undefined") {
      return err("STORAGE_UNAVAILABLE", "localStorage unavailable on server");
    }
    try {
      window.localStorage.setItem(key, value);
      return ok(undefined);
    } catch (e) {
      if (isQuotaError(e)) {
        return err("STORAGE_QUOTA_EXCEEDED", "Local storage quota exceeded", e);
      }
      return err("STORAGE_UNAVAILABLE", "localStorage write failed", e);
    }
  }

  async remove(key: string): Promise<Result<void>> {
    if (typeof window === "undefined") return ok(undefined);
    try {
      window.localStorage.removeItem(key);
      return ok(undefined);
    } catch (e) {
      return err("STORAGE_UNAVAILABLE", "localStorage remove failed", e);
    }
  }
}

const IDB_NAME = "wardrobe_saas_local_db";
const IDB_STORE = "kv";
const IDB_VERSION = 1;

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function idbOp<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openIdb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, mode);
        const store = tx.objectStore(IDB_STORE);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error ?? new Error("IndexedDB request failed"));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed"));
        };
      })
  );
}

/**
 * Browser IndexedDB driver with automatic localStorage fallback if IndexedDB
 * throws (e.g., restricted private browsing or sandboxed iframes).
 */
export class IndexedDbKvDriver implements KvDriver {
  readonly kind = "indexeddb" as const;
  private fallback = new LocalStorageKvDriver();
  private idbDisabled = false;

  private canUseIdb(): boolean {
    return (
      !this.idbDisabled &&
      typeof window !== "undefined" &&
      typeof window.indexedDB !== "undefined"
    );
  }

  async get(key: string): Promise<Result<string | null>> {
    if (!this.canUseIdb()) return this.fallback.get(key);
    try {
      const res = await idbOp<string | undefined>("readonly", (s) => s.get(key));
      return ok(res ?? null);
    } catch (e) {
      logger.warn("kvDriver", "IndexedDB read failed, falling back", e);
      this.idbDisabled = true;
      return this.fallback.get(key);
    }
  }

  async set(key: string, value: string): Promise<Result<void>> {
    if (!this.canUseIdb()) return this.fallback.set(key, value);
    try {
      await idbOp<IDBValidKey>("readwrite", (s) => s.put(value, key));
      return ok(undefined);
    } catch (e) {
      if (isQuotaError(e)) {
        return err(
          "STORAGE_QUOTA_EXCEEDED",
          "Browser IndexedDB quota exceeded",
          e
        ) as Result<void, AppError>;
      }
      logger.warn("kvDriver", "IndexedDB write failed, falling back", e);
      this.idbDisabled = true;
      return this.fallback.set(key, value);
    }
  }

  async remove(key: string): Promise<Result<void>> {
    if (!this.canUseIdb()) return this.fallback.remove(key);
    try {
      await idbOp<undefined>("readwrite", (s) => s.delete(key));
      return ok(undefined);
    } catch (e) {
      logger.warn("kvDriver", "IndexedDB remove failed, falling back", e);
      this.idbDisabled = true;
      return this.fallback.remove(key);
    }
  }
}

export function createDefaultBrowserKvDriver(): KvDriver {
  if (typeof window === "undefined") return new MemoryKvDriver();
  if (typeof window.indexedDB !== "undefined") return new IndexedDbKvDriver();
  return new LocalStorageKvDriver();
}
