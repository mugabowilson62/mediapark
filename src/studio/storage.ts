import type { Media, SavedProject } from "./types";
import { clearCloudStudio, deleteCloudMedia, loadCloudStudio, saveCloudMedia, saveCloudProject } from "./cloud";

const DB_NAME = "mediapark-studio";
const MEDIA = "media";
const PROJECT = "project";
type StoredMedia = Omit<Media, "url">;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB is not available"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA, { keyPath: "id" });
      if (!db.objectStoreNames.contains(PROJECT)) db.createObjectStore(PROJECT);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(request?.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Storage was blocked")); };
  });
}

export async function saveMedia(media: Media): Promise<void> {
  const { url: _url, ...stored } = media;
  void _url;
  await saveCloudMedia("video", { id: media.id, name: media.name, blob: media.blob, metadata: { kind: media.kind, duration: media.duration, width: media.width, height: media.height, strip: media.strip, frames: media.frames, peaks: media.peaks } });
  await run(MEDIA, "readwrite", (s) => s.put(stored));
}

export async function deleteMedia(id: string): Promise<void> {
  await deleteCloudMedia("video", id);
  await run(MEDIA, "readwrite", (s) => s.delete(id));
}

export async function saveProject(saved: SavedProject): Promise<void> {
  await saveCloudProject("video", saved);
  await run(PROJECT, "readwrite", (s) => s.put(saved, "current"));
}

export async function loadAll(): Promise<{ media: StoredMedia[]; project: SavedProject | null } | null> {
  const cloud = await loadCloudStudio("video");
  const media: StoredMedia[] = cloud.media.map((item) => ({ id: item.id, name: item.name, kind: (item.metadata?.kind as Media["kind"]) ?? (item.blob.type.startsWith("video/") ? "video" : item.blob.type.startsWith("image/") ? "image" : "audio"), duration: Number(item.metadata?.duration ?? 0), width: item.metadata?.width as number | undefined, height: item.metadata?.height as number | undefined, strip: item.metadata?.strip as string | undefined, frames: item.metadata?.frames as number | undefined, peaks: item.metadata?.peaks as number[] | undefined, blob: item.blob }));
  return { media, project: cloud.project as SavedProject | null };
}

export async function clearAll(): Promise<void> {
  await clearCloudStudio("video");
  await run(MEDIA, "readwrite", (s) => s.clear());
  await run(PROJECT, "readwrite", (s) => s.clear());
}
