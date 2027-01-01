import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, MessageCircle, Plus, Upload, X, Eye, Users, Lock, Hash, UserRound, Send, LoaderCircle, Video as VideoIcon, Share2, Volume2 } from "lucide-react";
import { supabase, supabasePublishableKey, supabaseUrl } from "./lib/supabase";
import { useAuth } from "./AuthContext";
import "./creator-videos.css";

type Category = "All" | "Comedy" | "Music" | "Education" | "Lifestyle" | "Gaming" | "Sports" | "Film" | "Other";
type Audience = "public" | "followers" | "private";
type VideoRow = { id: string; author_id: string; storage_path: string; title: string; description: string; hashtags: string[]; category: Exclude<Category, "All">; audience: Audience; duration_seconds: number; created_at: string };
type Profile = { id: string; username: string | null; full_name: string | null; avatar_url: string | null; bio?: string | null };
type Comment = { id: string; video_id: string; author_id: string; body: string; created_at: string };
type FeedVideo = VideoRow & { url: string; creator: Profile | null; likeCount: number; liked: boolean; commentCount: number };
const categories: Category[] = ["All", "Comedy", "Music", "Education", "Lifestyle", "Gaming", "Sports", "Film", "Other"];
const formatCount = (n: number) => n > 999 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K" : String(n);
const formatDuration = (seconds: number) => seconds ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "Video";
const nameOf = (p: Profile | null) => p?.full_name?.trim() || p?.username || "MediaPark creator";

export default function CreatorVideos({ onRequestSignIn, searchQuery = "" }: { onRequestSignIn?: () => void; searchQuery?: string }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [category, setCategory] = useState<Category>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [postCategory, setPostCategory] = useState<Exclude<Category, "All">>("Other");
  const [audience, setAudience] = useState<Audience>("public");
  const [duration, setDuration] = useState(0);
  const [activeComments, setActiveComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [profileOpen, setProfileOpen] = useState<Profile | null>(null);
  const [following, setFollowing] = useState<string[]>([]);
  const [busyLike, setBusyLike] = useState<string | null>(null);
  // One feed-wide sound preference: once enabled, it carries across every video.
  const [soundEnabled, setSoundEnabled] = useState(false);
  // Dismiss the onboarding overlay immediately on the first tap, independently
  // of media playback/browser state updates.
  const [audioPromptDismissed, setAudioPromptDismissed] = useState(false);
  const soundEnabledRef = useRef(false);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  const fileInput = useRef<HTMLInputElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const pauseOtherVideos = (activeId: string) => {
    Object.entries(videoRefs.current).forEach(([id, element]) => {
      if (id !== activeId && element && !element.paused) element.pause();
    });
  };
  const scrollToNextVideo = (videoId: string) => {
    const index = visibleVideos.findIndex(item => item.id === videoId);
    const next = index >= 0 ? visibleVideos[index + 1] : undefined;
    if (next) {
      window.setTimeout(() => {
        const card = document.getElementById("cv-video-" + next.id);
        card?.scrollIntoView({ behavior: "smooth", block: "start" });
        // IntersectionObserver starts playback once the next video enters view.
      }, 120);
    }
  };

  const loadFeed = useCallback(async () => {
    setLoading(true); setError("");
    const { data: rows, error: rowsError } = await supabase.from("creator_videos")
      .select("id, author_id, storage_path, title, description, hashtags, category, audience, duration_seconds, created_at")
      .eq("audience", "public").order("created_at", { ascending: false }).limit(12);
    if (rowsError) { setError("Videos could not load. Please refresh and try again."); setLoading(false); return; }
    const base = (rows ?? []) as VideoRow[];
    if (!base.length) { setVideos([]); setLoading(false); return; }
    const ids = base.map(v => v.id);
    const authorIds = [...new Set(base.map(v => v.author_id))];
    // Start media URL signing immediately so it runs alongside the metadata requests.
    const signedResultsPromise = Promise.all(base.map(row =>
      supabase.storage.from("creator-videos").createSignedUrl(row.storage_path, 3600)
    ));
    const [profilesResult, likesResult, commentsResult, followsResult] = await Promise.all([
      supabase.from("profiles").select("id, username, full_name, avatar_url, bio").in("id", authorIds),
      userId
        ? supabase.from("creator_video_likes").select("video_id, user_id").in("video_id", ids)
        : Promise.resolve({ data: [] as Array<{ video_id: string; user_id: string }>, error: null }),
      supabase.from("creator_video_comments").select("id, video_id").in("video_id", ids),
      userId
        ? supabase.from("creator_follows").select("followed_id").eq("follower_id", userId)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const profileRows = (profilesResult.data ?? []) as Profile[];
    const profileMap = new Map(profileRows.map(p => [p.id, p]));
    const likeRows = (likesResult.data ?? []) as Array<{ video_id: string; user_id: string }>;
    const commentRows = (commentsResult.data ?? []) as Array<{ id: string; video_id: string }>;
    setFollowing((followsResult.data ?? []).map((f: { followed_id: string }) => f.followed_id));
    const signedResults = await signedResultsPromise;
    const hydrated = base.map((row, index) => {
      const ownLikes = likeRows.filter(l => l.video_id === row.id);
      const signedUrl = signedResults[index].data?.signedUrl ?? "";
      return { ...row, url: signedUrl, creator: profileMap.get(row.author_id) ?? null,
        likeCount: ownLikes.length, liked: Boolean(userId) && ownLikes.some(l => l.user_id === userId),
        commentCount: commentRows.filter(c => c.video_id === row.id).length };
    });
    const playable = hydrated.filter(v => v.url);
    setVideos(playable);
    if (playable.length !== base.length) {
      const failedIndex = hydrated.findIndex(v => !v.url);
      const storageError = signedResults[failedIndex]?.error;
      setError(storageError?.message
        ? "Some public videos could not be opened: " + storageError.message
        : "Some public video files could not be opened. Please refresh and try again.");
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => { void loadFeed(); }, [loadFeed]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const visibleVideos = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return videos.filter(video => {
      const matchesCategory = category === "All" || video.category === category;
      const searchable = [
        video.title,
        video.description,
        video.category,
        video.creator?.full_name,
        video.creator?.username,
        ...(video.hashtags ?? []),
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }, [videos, category, searchQuery]);

  // Observe the actual video element (not the full card), so the play threshold
  // remains reachable on short Android screens where the card is taller than the viewport.
  useEffect(() => {
    if (!visibleVideos.length || typeof IntersectionObserver === "undefined") return;
    const ratios = new Map<string, number>();
    let activeId = "";
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLVideoElement).dataset.videoId || "";
        if (id) ratios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
      }
      const best = [...ratios.entries()].sort((a, b) => b[1] - a[1])[0];
      if (!best || best[1] < 0.55) {
        Object.values(videoRefs.current).forEach(element => { if (element && !element.paused) element.pause(); });
        activeId = "";
        return;
      }
      if (best[0] === activeId) return;
      const next = videoRefs.current[best[0]];
      if (!next) return;
      activeId = best[0];
      pauseOtherVideos(activeId);
      // Apply the single feed-wide sound preference to every newly active video.
      next.muted = !soundEnabledRef.current;
      const attempt = next.play();
      if (attempt && typeof attempt.catch === "function") attempt.catch(() => {
        // Native controls remain available if the browser blocks autoplay.
      });
    }, { threshold: [0, 0.2, 0.4, 0.55, 0.7, 0.85, 1] });
    visibleVideos.forEach(video => {
      const element = videoRefs.current[video.id];
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [visibleVideos, soundEnabled]);


  const chooseFile = (next: File | null) => {
    if (!next) return;
    if (!next.type.startsWith("video/")) { setError("Choose a video file from your gallery."); return; }
    if (next.size > 50 * 1024 * 1024) { setError("This video is larger than the 50 MB upload limit."); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(next); setPreview(URL.createObjectURL(next)); setDuration(0);
    if (!title) setTitle(next.name.replace(/\.[^.]+$/, ""));
    setError("");
  };

  const uploadVideoWithProgress = (path: string, videoFile: File, accessToken: string) => new Promise<void>((resolve, reject) => {
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const url = supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/creator-videos/" + encodedPath;
    let attempt = 0;
    const send = () => {
      const request = new XMLHttpRequest();
      request.open("POST", url);
      request.setRequestHeader("Authorization", "Bearer " + accessToken);
      request.setRequestHeader("apikey", supabasePublishableKey);
      request.setRequestHeader("Content-Type", videoFile.type || "application/octet-stream");
      request.setRequestHeader("Cache-Control", "3600");
      request.setRequestHeader("x-upsert", "false");
      request.upload.onprogress = event => {
        if (event.lengthComputable) setUploadProgress(Math.min(99, Math.round(event.loaded / event.total * 100)));
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) {
          setUploadProgress(100);
          resolve();
          return;
        }
        let message = "Storage returned HTTP " + request.status + ".";
        try {
          const body = JSON.parse(request.responseText) as { message?: string; error?: string };
          message = body.message || body.error || message;
        } catch { /* Keep the HTTP status message. */ }
        reject(new Error("Upload failed: " + message));
      };
      request.onerror = () => {
        if (attempt++ < 2) window.setTimeout(send, 900 * attempt);
        else reject(new Error("Connection interrupted during upload. Check your signal and try again; the post was not published."));
      };
      request.onabort = () => reject(new Error("Upload was cancelled."));
      request.send(videoFile);
    };
    send();
  });

  const publish = async () => {
    if (!userId || !file || posting) return;
    if (!title.trim()) { setError("Add a title before publishing your video."); return; }
    setPosting(true);
    setError("");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
    const path = userId + "/" + crypto.randomUUID() + "." + extension;
    let uploaded = false;
    try {
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError || !authData.session?.access_token) throw new Error("Your sign-in session expired. Sign in again before uploading.");
      await uploadVideoWithProgress(path, file, authData.session.access_token);
      uploaded = true;

      const tags = hashtags.split(/[\s,]+/)
        .map(tag => tag.trim().replace(/^#/, "").replace(/[^\p{L}\p{N}_]/gu, ""))
        .filter(Boolean).slice(0, 12);
      const { error: insertError } = await supabase.from("creator_videos").insert({
        author_id: userId,
        storage_path: path,
        title: title.trim().slice(0, 120),
        description: description.trim().slice(0, 2200),
        hashtags: tags,
        category: postCategory,
        audience,
        duration_seconds: duration,
        file_size_bytes: file.size,
      });
      if (insertError) throw new Error("The video uploaded, but its post could not be saved: " + insertError.message);

      setFile(null);
      if (preview) URL.revokeObjectURL(preview);
      setPreview("");
      setTitle("");
      setDescription("");
      setHashtags("");
      setDuration(0);
      setComposerOpen(false);
      await loadFeed();
    } catch (error) {
      if (uploaded) {
        await supabase.storage.from("creator-videos").remove([path]).catch(() => undefined);
      }
      setError(error instanceof Error
        ? error.message
        : "Publishing failed because the connection was interrupted. Check your internet connection and try again.");
    } finally {
      setPosting(false);
      setUploadProgress(0);
    }
  };

  const requireSignIn = () => {
    if (userId) return true;
    setError("Sign in to like, comment, follow creators or post a video. You can keep watching public videos without an account.");
    onRequestSignIn?.();
    return false;
  };

  const toggleLike = async (video: FeedVideo) => {
    if (!requireSignIn() || busyLike) return;
    setBusyLike(video.id);
    const result = video.liked
      ? await supabase.from("creator_video_likes").delete().eq("video_id", video.id).eq("user_id", userId)
      : await supabase.from("creator_video_likes").insert({ video_id: video.id, user_id: userId });
    if (result.error) setError("Your like could not be saved. Please try again.");
    else setVideos(current => current.map(v => v.id === video.id ? { ...v, liked: !video.liked, likeCount: v.likeCount + (video.liked ? -1 : 1) } : v));
    setBusyLike(null);
  };

  const openComments = async (videoId: string) => {
    setActiveComments(videoId === activeComments ? null : videoId);
    if (videoId === activeComments) return;
    const { data, error: queryError } = await supabase.from("creator_video_comments")
      .select("id, video_id, author_id, body, created_at").eq("video_id", videoId).order("created_at", { ascending: true }).limit(80);
    if (queryError) { setError("Comments could not load."); return; }
    setComments((data ?? []) as Comment[]);
  };

  const sendComment = async (videoId: string) => {
    if (!requireSignIn()) return;
    const body = commentDraft.trim();
    if (!body || commentBusy) return;
    setCommentBusy(true);
    const { data, error: insertError } = await supabase.from("creator_video_comments")
      .insert({ video_id: videoId, author_id: userId, body }).select("id, video_id, author_id, body, created_at").single();
    if (insertError) setError("Comment could not be posted.");
    else { setComments(current => [...current, data as Comment]); setCommentDraft(""); setVideos(current => current.map(v => v.id === videoId ? { ...v, commentCount: v.commentCount + 1 } : v)); }
    setCommentBusy(false);
  };

  const toggleFollow = async (creator: Profile) => {
    if (!requireSignIn() || !creator || creator.id === userId) return;
    const isFollowing = following.includes(creator.id);
    const result = isFollowing
      ? await supabase.from("creator_follows").delete().eq("follower_id", userId).eq("followed_id", creator.id)
      : await supabase.from("creator_follows").insert({ follower_id: userId, followed_id: creator.id });
    if (result.error) setError("Follow could not be updated.");
    else setFollowing(current => isFollowing ? current.filter(id => id !== creator.id) : [...current, creator.id]);
  };

  const enableFeedAudio = (videoId: string) => {
    // This handler runs directly from the viewer's tap, satisfying mobile
    // browsers' user-gesture requirement for audible media playback.
    setAudioPromptDismissed(true);
    soundEnabledRef.current = true;
    setSoundEnabled(true);
    const activeVideo = videoRefs.current[videoId];
    Object.values(videoRefs.current).forEach(element => {
      if (element) element.muted = false;
    });
    if (activeVideo) {
      activeVideo.muted = false;
      void activeVideo.play().catch(() => {
        setError("Audio playback was blocked by the browser. Tap Play Audio again to enable sound.");
      });
    }
  };

  return <section className="creator-videos-page">
    <header className="cv-heading">
      <div><span className="cv-eyebrow">MEDIAPARK CREATOR NETWORK</span><h1>Explore videos</h1><p>Fresh stories, music and moments from creators.</p></div>
      <button className="cv-post-trigger" onClick={() => { if (requireSignIn()) setComposerOpen(true); }}><Plus size={17}/> Post video</button>
    </header>
    <div className="cv-categories" role="tablist" aria-label="Video categories">
      {categories.map(c => <button key={c} role="tab" aria-selected={category === c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>{c}</button>)}
    </div>
    {error && <div className="cv-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15}/></button></div>}
    {loading ? <div className="cv-empty"><LoaderCircle className="cv-spin" size={26}/> Loading creator videos…</div> :
      visibleVideos.length === 0 ? <div className="cv-empty"><VideoIcon size={35}/><b>{category === "All" ? "Your Explore feed starts here" : "No videos in " + category + " yet"}</b><span>Post your first video or choose another category.</span><button onClick={() => { if (requireSignIn()) setComposerOpen(true); }}><Upload size={16}/> Post a video</button></div> :
      <div className="cv-feed">{visibleVideos.map((video, videoIndex) => <article className="cv-video-card" id={"cv-video-" + video.id} key={video.id}>
        <div className="cv-video-stage"><video ref={element => { videoRefs.current[video.id] = element; if (element) element.muted = !soundEnabledRef.current; }} data-video-id={video.id} src={video.url} playsInline muted={!soundEnabled} preload="metadata" poster="" onPlay={() => pauseOtherVideos(video.id)} onEnded={() => scrollToNextVideo(video.id)} onLoadedMetadata={e => { if (!video.duration_seconds && Number.isFinite(e.currentTarget.duration)) setVideos(current => current.map(v => v.id === video.id ? { ...v, duration_seconds: Math.floor(e.currentTarget.duration) } : v)); }} />{videoIndex === 0 && !audioPromptDismissed && <button type="button" className="cv-first-audio-button" aria-label="Enable audio for all Discover videos" onClick={() => enableFeedAudio(video.id)}><Volume2 size={18}/> Play Audio</button>}<span className="cv-duration">{formatDuration(video.duration_seconds)}</span><div className="cv-video-rail" aria-label="Video actions"><button className={video.liked ? "is-liked" : ""} aria-label={video.liked ? "Unlike video" : "Like video"} aria-pressed={video.liked} onClick={() => void toggleLike(video)}><Heart size={25} fill={video.liked ? "currentColor" : "none"}/><b>{formatCount(video.likeCount)}</b></button><button aria-label="Comments" onClick={() => void openComments(video.id)}><MessageCircle size={24}/><b>{formatCount(video.commentCount)}</b></button><button aria-label="Share video" onClick={() => { const shareData = { title: video.title || "MediaPark video", text: video.description || "Watch this video on MediaPark", url: video.url }; if (navigator.share) void navigator.share(shareData).catch(() => undefined); else if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(video.url).then(() => setError("Video link copied."), () => setError("Could not copy the video link.")); }}><Share2 size={22}/><b>Share</b></button></div><span className="cv-wildlife-mark" aria-hidden="true">🦋</span></div>
        <div className="cv-video-info">
          <div className="cv-creator-line"><button className="cv-avatar" onClick={() => setProfileOpen(video.creator)}>{video.creator?.avatar_url ? <img src={video.creator.avatar_url} alt=""/> : <UserRound size={18}/>}</button><button className="cv-creator-name" onClick={() => setProfileOpen(video.creator)}><b>{nameOf(video.creator)}</b><small>@{video.creator?.username || "creator"}</small></button><span className="cv-category-pill">{video.category}</span></div>
          {video.title && <h2>{video.title}</h2>}
          {video.description && <p className="cv-description">{video.description}</p>}
          {video.hashtags.length > 0 && <div className="cv-tags">{video.hashtags.map(tag => <span key={tag}>#{tag}</span>)}</div>}
          <div className="cv-actions"><button className={video.liked ? "is-liked" : ""} onClick={() => void toggleLike(video)}><Heart size={18} fill={video.liked ? "currentColor" : "none"}/><span>{formatCount(video.likeCount)}</span></button><button onClick={() => void openComments(video.id)}><MessageCircle size={18}/><span>{formatCount(video.commentCount)}</span></button><span className="cv-audience">{video.audience === "public" ? <><Eye size={14}/> Public</> : video.audience === "followers" ? <><Users size={14}/> Followers</> : <><Lock size={14}/> Only me</>}</span></div>
        </div>
        {activeComments === video.id && <div className="cv-comments"><div className="cv-comments-title">Comments <button onClick={() => setActiveComments(null)} aria-label="Close comments"><X size={16}/></button></div>{comments.length ? comments.map(c => <p key={c.id}><b>{c.author_id === userId ? "You" : "Creator"}</b> {c.body}</p>) : <span className="cv-muted">Be the first to comment.</span>}<form onSubmit={e => { e.preventDefault(); void sendComment(video.id); }}><input value={commentDraft} onChange={e => setCommentDraft(e.target.value)} maxLength={1000} placeholder="Add a comment…"/><button disabled={!commentDraft.trim() || commentBusy} aria-label="Send comment"><Send size={16}/></button></form></div>}
      </article>)}</div>}
    {composerOpen && <div className="cv-modal-backdrop" role="presentation" onClick={() => !posting && setComposerOpen(false)}><section className="cv-composer" role="dialog" aria-modal="true" aria-labelledby="cv-composer-title" onClick={e => e.stopPropagation()}>
      <header><div><span className="cv-eyebrow">SHARE YOUR WORK</span><h2 id="cv-composer-title">Create a video post</h2></div><button onClick={() => setComposerOpen(false)} disabled={posting} aria-label="Close"><X size={19}/></button></header>
      <div className="cv-file-pick" role="button" tabIndex={0} onClick={e => { if ((e.target as HTMLElement).closest("video,button")) return; fileInput.current?.click(); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.current?.click(); } }}><input ref={fileInput} type="file" accept="video/*,.mp4,.webm,.mov,.m4v,.3gp" onChange={e => { chooseFile(e.target.files?.[0] ?? null); e.currentTarget.value = ""; }}/>{preview ? <><video src={preview} controls playsInline onLoadedMetadata={e => setDuration(Math.floor(e.currentTarget.duration || 0))}/><span>{file?.name}</span><button type="button" onClick={e => { e.stopPropagation(); if (preview) URL.revokeObjectURL(preview); setPreview(""); setFile(null); }}>Remove video</button></> : <><Upload size={25}/><b>Select from gallery</b><span>Choose a video exported from MediaPark Video Studio or another video on your device.</span><small>MP4, WebM, MOV · Up to 50 MB</small></>}</div>
      <label>Video title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="Give your video a title"/></label>
      <label>Description<textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={2200} placeholder="Tell viewers what your video is about…"/></label>
      <label><span className="cv-label-icon"><Hash size={14}/> Hashtags</span><input value={hashtags} onChange={e => setHashtags(e.target.value)} placeholder="#comedy #music #madeinrwanda"/></label>
      <div className="cv-form-row"><label>Category<select value={postCategory} onChange={e => setPostCategory(e.target.value as Exclude<Category,"All">)}>{categories.filter(c => c !== "All").map(c => <option key={c}>{c}</option>)}</select></label><label>Audience<select value={audience} onChange={e => setAudience(e.target.value as Audience)}><option value="public">Public · everyone</option><option value="followers">Followers only</option><option value="private">Only me</option></select></label></div>
      <div className="cv-audience-note">{audience === "public" ? "Anyone, including visitors who are not signed in, can discover and watch this video." : audience === "followers" ? "Only people who follow your creator profile can watch." : "This video is visible only to you."}</div>
      <button className="cv-publish" disabled={!file || posting} onClick={() => void publish()}>{posting ? <><LoaderCircle className="cv-spin" size={17}/> Uploading {uploadProgress}% · publishing…</> : <><Upload size={17}/> Publish video</>}</button>
    </section></div>}
    {profileOpen && <div className="cv-modal-backdrop" role="presentation" onClick={() => setProfileOpen(null)}><section className="cv-profile-pop" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button className="cv-profile-close" onClick={() => setProfileOpen(null)}><X size={18}/></button><div className="cv-profile-avatar">{profileOpen.avatar_url ? <img src={profileOpen.avatar_url} alt=""/> : <UserRound size={27}/>}</div><h2>{nameOf(profileOpen)}</h2><p>@{profileOpen.username || "creator"}</p>{profileOpen.bio && <span>{profileOpen.bio}</span>}{profileOpen.id !== userId && <button className="cv-follow" onClick={() => void toggleFollow(profileOpen)}>{following.includes(profileOpen.id) ? "Following" : "Follow creator"}</button>}</section></div>}
  </section>;
}
