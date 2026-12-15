import type { Media, SavedProject } from "./types";
import { supabase } from "../lib/supabase";

const DB_NAME = "mediapark-studio";
const MEDIA = "media";
const PROJECT = "project";
const BUCKET = "studio-media";
const MAX_FILE_BYTES = 50 * 1024 * 1024;
type StoredMedia = Omit<Media, "url">;
type CloudMediaRow = { media_id: string; file_name: string; mime_type: string; metadata: Record<string, unknown> };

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
async function currentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}
function objectPath(userId: string, id: string, name: string) {
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "media";
  return userId + "/video/" + id + "-" + safeName;
}
async function uploadCloudMedia(userId: string, item: StoredMedia) {
  if (item.blob.size > MAX_FILE_BYTES) throw new Error(item.name + " exceeds the 50 MB cloud file limit.");
  const path = objectPath(userId, item.id, item.name);
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, item.blob, {
    upsert: true, contentType: item.blob.type || "application/octet-stream",
  });
  if (uploadError) throw uploadError;
  const { blob: _blob, ...metadata } = item;
  void _blob;
  const { error } = await supabase.from("studio_media").upsert({
    user_id: userId, studio: "video", media_id: item.id, file_name: item.name,
    mime_type: item.blob.type || "application/octet-stream", metadata: { ...metadata, storage_path: path },
  }, { onConflict: "user_id,studio,media_id" });
  if (error) throw error;
}
export async function saveMedia(media: Media): Promise<void> {
  const { url: _url, ...stored } = media;
  void _url;
  await run(MEDIA, "readwrite", (s) => s.put(stored));
  const user = await currentUser();
  if (user) await uploadCloudMedia(user.id, stored);
}
export async function deleteMedia(id: string): Promise<void> {
  await run(MEDIA, "readwrite", (s) => s.delete(id));
  const user = await currentUser();
  if (!user) return;
  const { data: row, error: readError } = await supabase.from("studio_media").select("metadata").eq("user_id", user.id).eq("studio", "video").eq("media_id", id).maybeSingle();
  if (readError) throw readError;
  const path = row?.metadata?.storage_path;
  if (typeof path === "string") {
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) throw error;
  }
  const { error } = await supabase.from("studio_media").delete().eq("user_id", user.id).eq("studio", "video").eq("media_id", id);
  if (error) throw error;
}
export async function saveProject(saved: SavedProject): Promise<void> {
  await run(PROJECT, "readwrite", (s) => s.put(saved, "current"));
  const user = await currentUser();
  if (!user) return;
  const { error } = await supabase.from("studio_projects").upsert({
    user_id: user.id, studio: "video", project_data: saved,
  }, { onConflict: "user_id,studio" });
  if (error) throw error;
}
export async function loadAll(): Promise<{ media: StoredMedia[]; project: SavedProject | null } | null> {
  const user = await currentUser();
  if (user) {
    const [{ data: rows, error: mediaError }, { data: projectRow, error: projectError }] = await Promise.all([
      supabase.from("studio_media").select("media_id,file_name,mime_type,metadata").eq("user_id", user.id).eq("studio", "video"),
      supabase.from("studio_projects").select("project_data").eq("user_id", user.id).eq("studio", "video").maybeSingle(),
    ]);
    if (mediaError) throw mediaError;
    if (projectError) throw projectError;
    const cloudMedia: StoredMedia[] = [];
    for (const row of (rows ?? []) as CloudMediaRow[]) {
      const path = row.metadata?.storage_path;
      if (typeof path !== "string") continue;
      const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
      if (error) throw error;
      const { storage_path: _path, ...metadata } = row.metadata;
      void _path;
      cloudMedia.push({ ...(metadata as Omit<StoredMedia, "blob">), id: row.media_id, name: row.file_name, blob } as StoredMedia);
    }
    const project = (projectRow?.project_data as SavedProject | undefined) ?? null;
    await Promise.all(cloudMedia.map((item) => run(MEDIA, "readwrite", (s) => s.put(item))));
    if (project) await run(PROJECT, "readwrite", (s) => s.put(project, "current"));
    return { media: cloudMedia, project };
  }
  try {
    const media = (await run<StoredMedia[]>(MEDIA, "readonly", (s) => s.getAll())) ?? [];
    const project = (await run<SavedProject>(PROJECT, "readonly", (s) => s.get("current"))) ?? null;
    return { media, project };
  } catch { return null; }
}
export async function clearAll(): Promise<void> {
  await run(MEDIA, "readwrite", (s) => s.clear());
  await run(PROJECT, "readwrite", (s) => s.clear());
}
