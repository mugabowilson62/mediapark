import { useEffect, useState } from "react";
import { Video, Image as ImageIcon, AudioLines, Eye, Lock, Users, RefreshCw, ArrowUpRight } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./creator-dashboard.css";

type PostedVideo = {
  id: string;
  title: string;
  category: string;
  audience: "public" | "followers" | "private";
  created_at: string;
};

export default function CreatorDashboard({
  userId,
  onOpenVideos,
}: {
  userId: string | null;
  onOpenVideos: () => void;
}) {
  const [videos, setVideos] = useState<PostedVideo[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState("");

  async function loadVideos() {
    if (!userId) {
      setVideos([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("creator_videos")
      .select("id, title, category, audience, created_at")
      .eq("author_id", userId)
      .order("created_at", { ascending: false })
      .limit(8);
    if (queryError) {
      setError("Your posted videos could not be loaded. Please refresh and try again.");
      setVideos([]);
    } else {
      setVideos((data ?? []) as PostedVideo[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (!userId) {
        if (active) { setVideos([]); setLoading(false); }
        return;
      }
      setLoading(true);
      const { data, error: queryError } = await supabase
        .from("creator_videos")
        .select("id, title, category, audience, created_at")
        .eq("author_id", userId)
        .order("created_at", { ascending: false })
        .limit(8);
      if (!active) return;
      if (queryError) {
        setError("Your posted videos could not be loaded. Please refresh and try again.");
        setVideos([]);
      } else {
        setError("");
        setVideos((data ?? []) as PostedVideo[]);
      }
      setLoading(false);
    }
    void refresh();
    return () => { active = false; };
  }, [userId]);

  const publicCount = videos.filter((video) => video.audience === "public").length;
  const privateCount = videos.filter((video) => video.audience !== "public").length;

  return (
    <section className="creator-dashboard" aria-labelledby="creator-dashboard-title">
      <div className="creator-dashboard-heading">
        <div>
          <span className="creator-dashboard-eyebrow">YOUR MEDIAPARK ACCOUNT</span>
          <h1 id="creator-dashboard-title">Creator dashboard</h1>
          <p>Manage your posts, check your creative activity and return to your work.</p>
        </div>
        <button className="creator-dashboard-open" onClick={onOpenVideos}><Video size={17}/> Open videos <ArrowUpRight size={15}/></button>
      </div>

      <div className="creator-dashboard-stats">
        <article><span className="creator-dashboard-stat-icon"><Video size={19}/></span><div><b>{loading ? "—" : videos.length}</b><small>Recent videos</small></div></article>
        <article><span className="creator-dashboard-stat-icon"><Eye size={19}/></span><div><b>{loading ? "—" : publicCount}</b><small>Public posts</small></div></article>
        <article><span className="creator-dashboard-stat-icon"><Lock size={19}/></span><div><b>{loading ? "—" : privateCount}</b><small>Private / followers</small></div></article>
      </div>

      <div className="creator-dashboard-section-head">
        <div><h2>Videos you posted</h2><p>Your latest uploads from this MediaPark account.</p></div>
        <button onClick={() => void loadVideos()} disabled={loading || !userId} aria-label="Refresh posted videos"><RefreshCw size={15}/> Refresh</button>
      </div>

      {!userId ? (
        <div className="creator-dashboard-empty"><Video size={24}/><div><b>Your creator dashboard</b><span>Sign in to see your posted videos and saved projects.</span></div></div>
      ) : loading ? (
        <div className="creator-dashboard-empty" role="status">Loading your posts…</div>
      ) : error ? (
        <div className="creator-dashboard-error" role="alert">{error}</div>
      ) : videos.length === 0 ? (
        <div className="creator-dashboard-empty"><Video size={24}/><div><b>No videos posted yet</b><span>When you publish a video, it will appear here with its audience and posting date.</span></div><button onClick={onOpenVideos}>Go to videos <ArrowUpRight size={15}/></button></div>
      ) : (
        <div className="creator-dashboard-video-list">
          {videos.map((video) => (
            <button className="creator-dashboard-video" key={video.id} onClick={onOpenVideos}>
              <span className="creator-dashboard-video-icon"><Video size={19}/></span>
              <span className="creator-dashboard-video-copy"><b>{video.title || "Untitled video"}</b><small>{video.category} · {new Date(video.created_at).toLocaleDateString()}</small></span>
              <span className={"creator-dashboard-audience audience-" + video.audience}>{video.audience === "public" ? <><Users size={13}/> Public</> : video.audience === "followers" ? <><Users size={13}/> Followers</> : <><Lock size={13}/> Private</>}</span>
              <ArrowUpRight size={16}/>
            </button>
          ))}
        </div>
      )}
      <div className="creator-dashboard-shortcuts">
        <span><ImageIcon size={16}/> Image Lab</span><span><AudioLines size={16}/> Audio Studio</span><span><Video size={16}/> Video Studio</span>
      </div>
    </section>
  );
}
