import { useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { loadPhoto } from "@/photos/db";
import { getSnapshot, subscribe } from "@/storage/db";
import { getSettings, subscribeSettings } from "@/storage/settings";

export function useDb() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useSettings() {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings);
}

export function usePhotoUrl(photoId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photoId) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void loadPhoto(photoId)
      .then((blob) => {
        if (cancelled || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId]);
  return url;
}
