import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, UserRound, Users, UserPlus, UserCheck, Sparkles, Heart, MessageCircle, Send, Share2, Flag } from "lucide-react";
import { supabase } from "./lib/supabase";
import { useAuth } from "./AuthContext";
import "./phase4-community.css";

type Creator = {
  id: string;
  username: string | null;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
};
type MiniProfile = { id: string; username: string | null; full_name: string | null; avatar_url: string | null };
type CommunityComment = { id: string; post_id: string; author_id: string; body: string; created_at: string; author: MiniProfile | null };
type CommunityPost = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: MiniProfile | null;
  likeCount: number;
  likedByMe: boolean;
  comments: CommunityComment[];
};

function displayName(profile: MiniProfile | null) {
  return profile?.full_name?.trim() || profile?.username || "MediaPark creator";
}

export default function CreatorCommunity({ onMessage }: { onMessage: (creator: { id: string; name: string }) => void }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [creators, setCreators] = useState<Creator[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postDraft, setPostDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentBusy, setCommentBusy] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState<string | null>(null);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadFollowing() {
      if (!userId) { setFollowing([]); return; }
      const { data, error: followError } = await supabase
        .from("creator_follows").select("followed_id").eq("follower_id", userId);
      if (!active) return;
      if (followError) setError("Your following list could not be loaded. Please refresh and try again.");
      else setFollowing((data ?? []).map((row) => row.followed_id as string));
    }
    void loadFollowing();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    let active = true;
    async function loadCreators() {
      setLoading(true);
      const { data, error: queryError } = await supabase
        .from("profiles").select("id, username, full_name, bio, avatar_url")
        .neq("id", userId).order("updated_at", { ascending: false }).limit(48);
      if (!active) return;
      if (queryError) setError("Creator profiles could not be loaded. Please try again.");
      else setCreators((data ?? []) as Creator[]);
      setLoading(false);
    }
    if (userId) void loadCreators();
    else setLoading(false);
    return () => { active = false; };
  }, [userId]);

  const loadPosts = useCallback(async () => {
    if (!userId) { setPosts([]); setPostsLoading(false); return; }
    setPostsLoading(true);
    const { data: postRows, error: postsQueryError } = await supabase
      .from("community_posts").select("id, author_id, body, created_at")
      .order("created_at", { ascending: false }).limit(30);
    if (postsQueryError) {
      setPostError("The community feed could not be loaded. Please refresh.");
      setPostsLoading(false);
      return;
    }
    const basePosts = (postRows ?? []) as Array<{ id: string; author_id: string; body: string; created_at: string }>;
    if (!basePosts.length) { setPosts([]); setPostsLoading(false); return; }
    const ids = basePosts.map((post) => post.id);
    const [likesResult, commentsResult] = await Promise.all([
      supabase.from("community_post_likes").select("post_id, user_id").in("post_id", ids),
      supabase.from("community_comments").select("id, post_id, author_id, body, created_at").in("post_id", ids).order("created_at", { ascending: true }),
    ]);
    if (likesResult.error || commentsResult.error) {
      setPostError("Some community activity could not be loaded. Please refresh.");
      setPostsLoading(false);
      return;
    }
    const likeRows = (likesResult.data ?? []) as Array<{ post_id: string; user_id: string }>;
    const commentRows = (commentsResult.data ?? []) as Array<{ id: string; post_id: string; author_id: string; body: string; created_at: string }>;
    const profileIds = [...new Set([...basePosts.map((post) => post.author_id), ...commentRows.map((comment) => comment.author_id)])];
    const { data: profileRows } = await supabase.from("profiles")
      .select("id, username, full_name, avatar_url").in("id", profileIds);
    const profileMap = new Map<string, MiniProfile>(((profileRows ?? []) as MiniProfile[]).map((profile) => [profile.id, profile]));
    const nextPosts = basePosts.map((post) => {
      const postLikes = likeRows.filter((like) => like.post_id === post.id);
      const postComments = commentRows.filter((comment) => comment.post_id === post.id).map((comment) => ({
        ...comment, author: profileMap.get(comment.author_id) ?? null,
      }));
      return {
        ...post, author: profileMap.get(post.author_id) ?? null,
        likeCount: postLikes.length, likedByMe: postLikes.some((like) => like.user_id === userId),
        comments: postComments,
      };
    });
    setPosts(nextPosts);
    setPostError("");
    setPostsLoading(false);
  }, [userId]);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  const visibleCreators = useMemo(() => {
    const query = search.trim().toLowerCase();
    return creators.filter((creator) => {
      const name = creator.full_name || creator.username || "MediaPark creator";
      return !query || (name + " " + (creator.username ?? "") + " " + (creator.bio ?? "")).toLowerCase().includes(query);
    });
  }, [creators, search]);

  const toggleFollow = async (creatorId: string) => {
    if (!userId || followBusy) return;
    const isFollowing = following.includes(creatorId);
    setFollowBusy(creatorId);
    setError("");
    try {
      const result = isFollowing
        ? await supabase.from("creator_follows").delete().eq("follower_id", userId).eq("followed_id", creatorId)
        : await supabase.from("creator_follows").insert({ follower_id: userId, followed_id: creatorId });
      if (result.error) setError("That follow change could not be saved. Please try again.");
      else setFollowing((current) => isFollowing ? current.filter((id) => id !== creatorId) : [...current, creatorId]);
    } catch {
      setError("That follow change could not be saved. Please try again.");
    } finally { setFollowBusy(null); }
  };

  const publishPost = async () => {
    const body = postDraft.trim();
    if (!userId || !body || body.length > 1200 || posting) return;
    setPosting(true);
    setPostError("");
    const { error: insertError } = await supabase.from("community_posts").insert({ author_id: userId, body });
    if (insertError) setPostError("Your post could not be published. Please try again.");
    else { setPostDraft(""); await loadPosts(); }
    setPosting(false);
  };

  const sharePost = async (post: CommunityPost) => {
    const url = window.location.origin + window.location.pathname + "#community";
    const shareData = { title: "MediaPark creator post", text: post.body.slice(0, 180), url };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setPostError("Community link copied. You can share it with others.");
      } else setPostError("Sharing is not available in this browser.");
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name !== "AbortError") setPostError("This post could not be shared right now.");
    }
  };

  const reportPost = async (postId: string) => {
    if (!userId || reportBusy) return;
    const reason = window.prompt("Why are you reporting this post? Enter spam, harassment, inappropriate, privacy, or other.");
    if (!reason) return;
    const normalized = reason.trim().toLowerCase();
    if (!["spam", "harassment", "inappropriate", "privacy", "other"].includes(normalized)) {
      setPostError("Please choose spam, harassment, inappropriate, privacy, or other.");
      return;
    }
    setReportBusy(postId);
    const { error: reportError } = await supabase.from("community_reports").insert({
      reporter_id: userId, post_id: postId, reason: normalized,
    });
    setPostError(reportError ? "Your report could not be sent. Please try again." : "Thank you. Your report has been submitted for review.");
    setReportBusy(null);
  };

  const toggleLike = async (post: CommunityPost) => {
    if (!userId) return;
    const result = post.likedByMe
      ? await supabase.from("community_post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : await supabase.from("community_post_likes").insert({ post_id: post.id, user_id: userId });
    if (result.error) { setPostError("Your like could not be saved. Please try again."); return; }
    setPosts((current) => current.map((item) => item.id !== post.id ? item : {
      ...item, likedByMe: !post.likedByMe, likeCount: Math.max(0, item.likeCount + (post.likedByMe ? -1 : 1)),
    }));
  };

  const addComment = async (postId: string) => {
    const body = (commentDrafts[postId] ?? "").trim();
    if (!userId || !body || body.length > 500 || commentBusy) return;
    setCommentBusy(postId);
    const { error: insertError } = await supabase.from("community_comments").insert({ post_id: postId, author_id: userId, body });
    if (insertError) setPostError("Your comment could not be added. Please try again.");
    else {
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      await loadPosts();
    }
    setCommentBusy(null);
  };

  const selectedCreator = creators.find((creator) => creator.id === selectedCreatorId) ?? null;
  if (selectedCreator) {
    const creatorPosts = posts.filter((post) => post.author_id === selectedCreator.id);
    const isFollowingCreator = following.includes(selectedCreator.id);
    const creatorName = selectedCreator.full_name?.trim() || selectedCreator.username || "MediaPark creator";
    return (
      <section className="community-page">
        <button className="community-refresh" onClick={() => setSelectedCreatorId(null)}>← Back to community</button>
        <div className="community-hero creator-profile-hero">
          <div className="community-hero-copy">
            <div className="overline">CREATOR PROFILE</div>
            <div className="creator-profile-avatar">{selectedCreator.avatar_url ? <img src={selectedCreator.avatar_url} alt="" /> : <UserRound size={34} />}</div>
            <h1>{creatorName}</h1>
            <p>{selectedCreator.username ? "@" + selectedCreator.username : "MediaPark creator"}</p>
            <p>{selectedCreator.bio?.trim() || "Exploring ideas and creating in MediaPark."}</p>
            <div className="community-stats"><span>{creatorPosts.length} recent posts</span></div>
            {selectedCreator.id !== userId && <button className={"creator-follow " + (isFollowingCreator ? "is-following" : "")} onClick={() => { void toggleFollow(selectedCreator.id); }} disabled={followBusy === selectedCreator.id}>{isFollowingCreator ? "Following" : "Follow creator"}</button>}
            {selectedCreator.id !== userId && <button className="creator-follow" onClick={() => onMessage({ id: selectedCreator.id, name: creatorName })}><MessageCircle size={16} /> Message</button>}
            {selectedCreator.id !== userId && <button className="creator-follow" onClick={() => onMessage({ id: selectedCreator.id, name: creatorName })}><MessageCircle size={16} /> Message</button>}
          </div>
        </div>
        <section className="community-feed-section">
          <div className="community-section-heading"><div><div className="overline">CREATOR ACTIVITY</div><h2>Recent posts</h2></div></div>
          {creatorPosts.length ? <div className="community-post-list">{creatorPosts.map((post) => <article className="community-post" key={post.id}><p className="community-post-body">{post.body}</p><span>{new Date(post.created_at).toLocaleString()}</span></article>)}</div> : <div className="community-empty">No recent posts from this creator yet.</div>}
        </section>
      </section>
    );
  }

  return (
    <section className="community-page">
      <div className="community-hero" id="community">
        <div className="community-hero-copy">
          <div className="overline">PHASE 4 · CREATOR COMMUNITY</div>
          <h1>Find your creative people.</h1>
          <p>Share what you are making, meet creators and build a circle around the things you enjoy.</p>
          <div className="community-stats"><span><Users size={16} /> {creators.length} creator profiles found</span><span><UserCheck size={16} /> {following.length} following</span></div>
        </div>
        <div className="community-hero-art" aria-hidden="true"><span>🌿</span><b>✦</b><span>🦋</span></div>
      </div>

      <section className="community-composer">
        <div className="community-section-heading"><div><div className="overline">YOUR CREATIVE SPACE</div><h2>Share an update</h2></div><span>{postDraft.length}/1200</span></div>
        <textarea value={postDraft} maxLength={1200} onChange={(event) => setPostDraft(event.target.value)} placeholder="What are you creating today?" aria-label="Write a community post" />
        <div className="community-composer-footer"><span>Text posts are visible to signed-in MediaPark members.</span><button onClick={() => { void publishPost(); }} disabled={!postDraft.trim() || posting}>{posting ? "Publishing…" : <><Send size={15} /> Publish post</>}</button></div>
        {postError && <p className="community-inline-error" role="alert">{postError}</p>}
      </section>

      <section className="community-feed-section">
        <div className="community-section-heading"><div><div className="overline">COMMUNITY FEED</div><h2>Latest from creators</h2></div><button className="community-refresh" onClick={() => { void loadPosts(); }}>Refresh</button></div>
        {postsLoading ? <div className="community-empty">Loading community posts…</div> : posts.length === 0 ? (
          <div className="community-empty"><Sparkles size={25} /><b>The community feed is ready for its first post.</b><span>Share a project update to start the conversation.</span></div>
        ) : <div className="community-post-list">
          {posts.map((post) => <article className="community-post" key={post.id}>
            <div className="community-post-author">
              <div className="community-post-avatar">{post.author?.avatar_url ? <img src={post.author.avatar_url} alt="" /> : <UserRound size={20} />}</div>
              <div><strong>{displayName(post.author)}</strong><span>{post.author?.username ? "@" + post.author.username + " · " : ""}{new Date(post.created_at).toLocaleString()}</span></div>
            </div>
            <p className="community-post-body">{post.body}</p>
            <div className="community-post-actions"><button className={post.likedByMe ? "liked" : ""} onClick={() => { void toggleLike(post); }} aria-pressed={post.likedByMe}><Heart size={17} /> {post.likeCount} {post.likeCount === 1 ? "like" : "likes"}</button><span><MessageCircle size={17} /> {post.comments.length} comments</span><button onClick={() => { void sharePost(post); }}><Share2 size={16} /> Share</button><button onClick={() => { void reportPost(post.id); }} disabled={reportBusy === post.id}><Flag size={16} /> {reportBusy === post.id ? "Reporting…" : "Report"}</button></div>
            {post.comments.length > 0 && <div className="community-comments">{post.comments.map((comment) => <div className="community-comment" key={comment.id}><strong>{displayName(comment.author)}</strong><span>{comment.body}</span></div>)}</div>}
            <div className="community-comment-form"><input value={commentDrafts[post.id] ?? ""} maxLength={500} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Write a thoughtful comment…" aria-label="Write a comment" /><button onClick={() => { void addComment(post.id); }} disabled={!(commentDrafts[post.id] ?? "").trim() || commentBusy === post.id}>{commentBusy === post.id ? "Sending…" : "Comment"}</button></div>
          </article>)}
        </div>}
      </section>

      <div className="community-toolbar">
        <div><div className="overline">DISCOVER PEOPLE</div><h2>Creators to explore</h2></div>
        <label className="community-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search creators" aria-label="Search creators" /></label>
      </div>
      {loading ? <div className="community-empty"><span className="community-loader" /> Finding creators…</div> : error ? <div className="community-empty community-error">{error}</div> : visibleCreators.length === 0 ? (
        <div className="community-empty"><Sparkles size={25} /><b>{creators.length ? "No creators match that search." : "The creator community is getting started."}</b><span>{creators.length ? "Try another name or keyword." : "When members complete their profiles, they can appear here."}</span></div>
      ) : <div className="creator-grid">
        {visibleCreators.map((creator) => {
          const name = creator.full_name?.trim() || creator.username || "MediaPark creator";
          const isFollowing = following.includes(creator.id);
          return <article className="creator-card" key={creator.id}>
            <div className="creator-card-cover"><span>🌱</span><span>✦</span></div>
            <div className="creator-card-avatar">{creator.avatar_url ? <img src={creator.avatar_url} alt="" loading="lazy" /> : <UserRound size={27} />}</div>
            <div className="creator-card-body"><button className="creator-profile-link" onClick={() => setSelectedCreatorId(creator.id)}>{name} <span>View profile →</span></button><p className="creator-username">{creator.username ? "@" + creator.username : "MediaPark member"}</p><p className="creator-bio">{creator.bio?.trim() || "Exploring ideas and creating in MediaPark."}</p>
              <button className={"creator-follow " + (isFollowing ? "is-following" : "")} onClick={() => { void toggleFollow(creator.id); }} disabled={followBusy === creator.id} aria-pressed={isFollowing}>{isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}{isFollowing ? "Following" : "Follow creator"}</button>
              <button className="creator-follow" onClick={() => onMessage({ id: creator.id, name })}><MessageCircle size={16} /> Message</button>
              <button className="creator-follow" onClick={() => onMessage({ id: creator.id, name })}><MessageCircle size={16} /> Message</button>
            </div>
          </article>;
        })}
      </div>}
      <p className="community-footnote">Following, posts, likes and comments are synced to your MediaPark account. Creator profiles and community content are visible only to signed-in members.</p>
    </section>
  );
}
