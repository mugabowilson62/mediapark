import { useEffect, useState } from "react";
import { FolderOpen, RefreshCw, Video, AudioLines, Image as ImageIcon, ArrowUpRight } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./my-projects-dashboard.css";

type ProjectRow = { studio: string; project_data: unknown };
type ProjectCard = { studio: string; name: string; updatedLabel: string };

function readProject(row: ProjectRow): ProjectCard {
  const data = row.project_data && typeof row.project_data === "object"
    ? row.project_data as Record<string, unknown>
    : {};
  const name = typeof data.name === "string" && data.name.trim()
    ? data.name.trim()
    : row.studio === "video" ? "Video project" : row.studio === "audio" ? "Audio project" : "Creative project";
  const updated = typeof data.updatedAt === "string" ? new Date(data.updatedAt) : null;
  return {
    studio: row.studio,
    name,
    updatedLabel: updated && !Number.isNaN(updated.getTime())
      ? "Updated " + updated.toLocaleDateString()
      : "Saved to your account",
  };
}

export default function MyProjectsDashboard({
  userId,
  onOpenStudio,
}: {
  userId: string | null;
  onOpenStudio: (studio: string) => void;
}) {
  const [projects, setProjects] = useState<ProjectCard[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState("");

  async function loadProjects() {
    if (!userId) {
      setProjects([]);
      setLoading(false);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("studio_projects")
      .select("studio, project_data")
      .eq("user_id", userId);
    if (queryError) {
      setError("Your saved projects could not be loaded. Check your connection and try again.");
      setProjects([]);
    } else {
      setProjects(((data ?? []) as ProjectRow[]).map(readProject));
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (!userId) {
        if (active) { setProjects([]); setLoading(false); setError(""); }
        return;
      }
      setLoading(true);
      const { data, error: queryError } = await supabase
        .from("studio_projects")
        .select("studio, project_data")
        .eq("user_id", userId);
      if (!active) return;
      if (queryError) {
        setError("Your saved projects could not be loaded. Check your connection and try again.");
        setProjects([]);
      } else {
        setError("");
        setProjects(((data ?? []) as ProjectRow[]).map(readProject));
      }
      setLoading(false);
    }
    void refresh();
    return () => { active = false; };
  }, [userId]);

  return (
    <section className="my-projects-panel" aria-labelledby="my-projects-heading">
      <div className="my-projects-heading">
        <div>
          <span className="my-projects-eyebrow">YOUR CREATIVE WORKSPACE</span>
          <h2 id="my-projects-heading">My Projects</h2>
          <p>Your saved editing projects, linked to your MediaPark account.</p>
        </div>
        <button className="my-projects-refresh" onClick={() => void loadProjects()} disabled={loading || !userId} aria-label="Refresh projects">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      {!userId ? (
        <div className="my-projects-empty">
          <FolderOpen size={27} />
          <div><b>Your projects will appear here</b><span>Sign in when you open a creator workspace to save projects to your account.</span></div>
        </div>
      ) : loading ? (
        <div className="my-projects-empty" role="status"><RefreshCw size={20} className="my-projects-spin" /><span>Loading your saved projects…</span></div>
      ) : error ? (
        <div className="my-projects-error" role="alert">{error} <button onClick={() => void loadProjects()}>Try again</button></div>
      ) : projects.length === 0 ? (
        <div className="my-projects-empty">
          <FolderOpen size={27} />
          <div><b>No saved projects yet</b><span>Start in Video Studio or Audio Studio. Save a project and it will show up here.</span></div>
          <button onClick={() => onOpenStudio("Video studio")}>Create a project <ArrowUpRight size={15} /></button>
        </div>
      ) : (
        <div className="my-projects-grid">
          {projects.map((project) => {
            const Icon = project.studio === "audio" ? AudioLines : project.studio === "image" ? ImageIcon : Video;
            const destination = project.studio === "audio" ? "Audio studio" : project.studio === "image" ? "Image lab" : "Video studio";
            return (
              <button className="my-project-card" key={project.studio} onClick={() => onOpenStudio(destination)}>
                <span className="my-project-icon"><Icon size={21} /></span>
                <span className="my-project-copy"><b>{project.name}</b><small>{project.studio.toUpperCase()} · {project.updatedLabel}</small></span>
                <ArrowUpRight size={17} />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
