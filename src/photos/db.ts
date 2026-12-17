import type { PhotoStore } from "./port";

const DB_NAME = "weiyang";
const STORE = "photos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("打不开照片库"));
  });
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = run(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("照片读写失败"));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("照片读写失败"));
        };
      }),
  );
}

export function savePhoto(id: string, blob: Blob): Promise<void> {
  return withStore("readwrite", (store) => store.put(blob, id)).then(() => undefined);
}

export function loadPhoto(id: string): Promise<Blob | null> {
  return withStore<Blob | undefined>("readonly", (store) => store.get(id)).then((value) => value ?? null);
}

export function deletePhoto(id: string): Promise<void> {
  return withStore("readwrite", (store) => store.delete(id)).then(() => undefined);
}

export function deleteAllPhotos(): Promise<void> {
  return withStore("readwrite", (store) => store.clear()).then(() => undefined);
}

export const browserPhotoStore: PhotoStore = {
  savePhoto,
  loadPhoto,
  deletePhoto,
  deleteAllPhotos,
};

// Import all missing files in one transaction. add() rejects ID collisions.
export async function addPhotos(photos: ReadonlyMap<string, Blob>) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(new Error("照片写入失败，请检查设备剩余空间"));
      const store = tx.objectStore(STORE);
      try {
        for (const [id, blob] of photos) store.add(blob, id);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}
