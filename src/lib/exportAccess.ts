import { supabase } from "./supabase";

export type ExportStudio = "video" | "audio" | "image" | "other";

export async function checkExportAccess(): Promise<{ allowed: boolean; pro: boolean; exports_used: number; exports_remaining: number | null }> {
  const { data, error } = await supabase.functions.invoke("mediapark-admin", { body: { action: "export-check" } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function recordSuccessfulExport(studio: ExportStudio): Promise<{ allowed: boolean; exports_used: number; pro: boolean }> {
  const { data, error } = await supabase.functions.invoke("mediapark-admin", {
    body: { action: "record-export", studio, export_id: crypto.randomUUID() },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}
