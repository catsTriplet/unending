import { PHOTOS, transaction } from "@/storage/indexed";
import type { PhotoStore } from "./port";

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return transaction([PHOTOS], mode, (tx, result) => {
    const request = run(tx.objectStore(PHOTOS));
    request.onsuccess = () => result(request.result);
  });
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
