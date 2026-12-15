import type { SavedAudio } from "./types";
import { supabase } from "../lib/supabase";

const DB_NAME = "mediapark-audio";
const FILES = "files";
const PROJECT = "project";
const BUCKET = "studio-media";
const MAX_FILE_BYTES = 50 * 1024 * 1024;
export type StoredFile = { id: string; name: string; blob: Blob };
type AudioRow = { media_id: string; file_name: string; mime_type: string; metadata: Record<string, unknown> };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB is not available"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES, { keyPath: "id" });
      if (!db.objectStoreNames.contains(PROJECT)) db.createObjectStore(PROJECT);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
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
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "audio";
  return userId + "/audio/" + id + "-" + safeName;
}
export async function saveFile(file: StoredFile): Promise<void> {
  await run(FILES, "readwrite", (s) => s.put(file));
  if (file.blob.size > MAX_FILE_BYTES) throw new Error(file.name + " exceeds the 50 MB cloud file limit.");
  const user = await currentUser();
  if (!user) return;
  const path = objectPath(user.id, file.id, file.name);
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file.blob, { upsert: true, contentType: file.blob.type || "application/octet-stream" });
  if (uploadError) throw uploadError;
  const { error } = await supabase.from("studio_media").upsert({
    user_id: user.id, studio: "audio", media_id: file.id, file_name: file.name,
    mime_type: file.blob.type || "application/octet-stream", metadata: { storage_path: path },
  }, { onConflict: "user_id,studio,media_id" });
  if (error) throw error;
}
export async function deleteFile(id: string): Promise<void> {
  await run(FILES, "readwrite", (s) => s.delete(id));
  const user = await currentUser();
  if (!user) return;
  const { data: row, error: readError } = await supabase.from("studio_media").select("metadata").eq("user_id", user.id).eq("studio", "audio").eq("media_id", id).maybeSingle();
  if (readError) throw readError;
  const path = row?.metadata?.storage_path;
  if (typeof path === "string") {
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) throw error;
  }
  const { error } = await supabase.from("studio_media").delete().eq("user_id", user.id).eq("studio", "audio").eq("media_id", id);
  if (error) throw error;
}
export async function saveAudioProject(saved: SavedAudio): Promise<void> {
  await run(PROJECT, "readwrite", (s) => s.put(saved, "current"));
  const user = await currentUser();
  if (!user) return;
  const { error } = await supabase.from("studio_projects").upsert({ user_id: user.id, studio: "audio", project_data: saved }, { onConflict: "user_id,studio" });
  if (error) throw error;
}
export async function loadAudio(): Promise<{ files: StoredFile[]; project: SavedAudio | null } | null> {
  const user = await currentUser();
  if (user) {
    const [{ data: rows, error: filesError }, { data: projectRow, error: projectError }] = await Promise.all([
      supabase.from("studio_media").select("media_id,file_name,mime_type,metadata").eq("user_id", user.id).eq("studio", "audio"),
      supabase.from("studio_projects").select("project_data").eq("user_id", user.id).eq("studio", "audio").maybeSingle(),
    ]);
    if (filesError) throw filesError;
    if (projectError) throw projectError;
    const files: StoredFile[] = [];
    for (const row of (rows ?? []) as AudioRow[]) {
      const path = row.metadata?.storage_path;
      if (typeof path !== "string") continue;
      const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
      if (error) throw error;
      files.push({ id: row.media_id, name: row.file_name, blob });
    }
    const project = (projectRow?.project_data as SavedAudio | undefined) ?? null;
    await Promise.all(files.map((file) => run(FILES, "readwrite", (s) => s.put(file))));
    if (project) await run(PROJECT, "readwrite", (s) => s.put(project, "current"));
    return { files, project };
  }
  try {
    const files = (await run<StoredFile[]>(FILES, "readonly", (s) => s.getAll())) ?? [];
    const project = (await run<SavedAudio>(PROJECT, "readonly", (s) => s.get("current"))) ?? null;
    return { files, project };
  } catch { return null; }
}
export async function clearAudio(): Promise<void> {
  await run(FILES, "readwrite", (s) => s.clear());
  await run(PROJECT, "readwrite", (s) => s.clear());
}
