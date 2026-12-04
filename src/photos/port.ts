/**
 * Photo bytes stay behind this store.
 * The browser implementation keeps blobs in IndexedDB.
 * Item records only keep ids and names, so a later port can swap the store.
 */
export interface PhotoStore {
  savePhoto(id: string, blob: Blob): Promise<void>;
  loadPhoto(id: string): Promise<Blob | null>;
  deletePhoto(id: string): Promise<void>;
  deleteAllPhotos(): Promise<void>;
}
