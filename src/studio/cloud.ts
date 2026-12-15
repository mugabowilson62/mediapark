import { supabase } from "../lib/supabase";

export type CloudStudio = "video" | "audio";
export type CloudMedia = { id: string; name: string; blob: Blob; metadata?: Record<string, unknown> };

async function currentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Sign in to save your studio work to your account.");
  return data.user;
}

function mediaPath(userId: string, studio: CloudStudio, mediaId: string) {
  return userId + "/" + studio + "/" + encodeURIComponent(mediaId);
}

export async function saveCloudMedia(studio: CloudStudio, media: CloudMedia): Promise<void> {
  const user = await currentUser();
  const path = mediaPath(user.id, studio, media.id);
  const { error: uploadError } = await supabase.storage.from("studio-media").upload(path, media.blob, {
    upsert: true,
    contentType: media.blob.type || "application/octet-stream",
  });
  if (uploadError) throw uploadError;
  const { error } = await supabase.from("studio_media").upsert({
    user_id: user.id,
    studio,
    media_id: media.id,
    file_name: media.name,
    mime_type: media.blob.type || "application/octet-stream",
    metadata: media.metadata ?? {},
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,studio,media_id" });
  if (error) throw error;
}

export async function deleteCloudMedia(studio: CloudStudio, mediaId: string): Promise<void> {
  const user = await currentUser();
  const path = mediaPath(user.id, studio, mediaId);
  const { error: removeError } = await supabase.storage.from("studio-media").remove([path]);
  if (removeError) throw removeError;
  const { error } = await supabase.from("studio_media").delete()
    .eq("user_id", user.id).eq("studio", studio).eq("media_id", mediaId);
  if (error) throw error;
}

export async function saveCloudProject(studio: CloudStudio, projectData: unknown): Promise<void> {
  const user = await currentUser();
  const { error } = await supabase.from("studio_projects").upsert({
    user_id: user.id,
    studio,
    project_data: projectData,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,studio" });
  if (error) throw error;
}

export async function loadCloudStudio(studio: CloudStudio): Promise<{ project: unknown | null; media: CloudMedia[] }> {
  const user = await currentUser();
  const [{ data: projectRow, error: projectError }, { data: rows, error: mediaError }] = await Promise.all([
    supabase.from("studio_projects").select("project_data").eq("user_id", user.id).eq("studio", studio).maybeSingle(),
    supabase.from("studio_media").select("media_id,file_name,metadata").eq("user_id", user.id).eq("studio", studio),
  ]);
  if (projectError) throw projectError;
  if (mediaError) throw mediaError;
  const media: CloudMedia[] = [];
  for (const row of rows ?? []) {
    const path = mediaPath(user.id, studio, row.media_id);
    const { data, error } = await supabase.storage.from("studio-media").download(path);
    if (error) throw error;
    media.push({ id: row.media_id, name: row.file_name, blob: data, metadata: row.metadata ?? {} });
  }
  return { project: projectRow?.project_data ?? null, media };
}

export async function clearCloudStudio(studio: CloudStudio): Promise<void> {
  const user = await currentUser();
  const { data: rows, error: listError } = await supabase.from("studio_media")
    .select("media_id").eq("user_id", user.id).eq("studio", studio);
  if (listError) throw listError;
  const paths = (rows ?? []).map((row) => mediaPath(user.id, studio, row.media_id));
  if (paths.length) {
    const { error } = await supabase.storage.from("studio-media").remove(paths);
    if (error) throw error;
  }
  const [{ error: mediaError }, { error: projectError }] = await Promise.all([
    supabase.from("studio_media").delete().eq("user_id", user.id).eq("studio", studio),
    supabase.from("studio_projects").delete().eq("user_id", user.id).eq("studio", studio),
  ]);
  if (mediaError) throw mediaError;
  if (projectError) throw projectError;
}
