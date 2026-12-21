import { useEffect, useMemo, useState } from "react";
import { Search, UserRound, Users, UserPlus, UserCheck, Sparkles } from "lucide-react";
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

export default function CreatorCommunity() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [creators, setCreators] = useState<Creator[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadFollowing() {
      if (!userId) { setFollowing([]); return; }
      const { data, error: followError } = await supabase
        .from("creator_follows")
        .select("followed_id")
        .eq("follower_id", userId);
      if (!active) return;
      if (followError) {
        setError("Your following list could not be loaded. Please refresh and try again.");
        setFollowing([]);
      } else {
        setFollowing((data ?? []).map((row) => row.followed_id as string));
      }
    }
    void loadFollowing();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    let active = true;
    async function loadCreators() {
      setLoading(true);
      setError("");
      const { data, error: queryError } = await supabase
        .from("profiles")
        .select("id, username, full_name, bio, avatar_url")
        .neq("id", userId)
        .order("updated_at", { ascending: false })
        .limit(48);
      if (!active) return;
      if (queryError) setError("Creator profiles could not be loaded. Check that profile reading is enabled in Supabase.");
      else setCreators((data ?? []) as Creator[]);
      setLoading(false);
    }
    if (userId) void loadCreators();
    return () => { active = false; };
  }, [userId]);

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
    const result = isFollowing
      ? await supabase.from("creator_follows").delete().eq("follower_id", userId).eq("followed_id", creatorId)
      : await supabase.from("creator_follows").insert({ follower_id: userId, followed_id: creatorId });
    setFollowBusy(null);
    if (result.error) {
      setError("That follow change could not be saved. Please try again.");
      return;
    }
    setFollowing((current) => isFollowing
      ? current.filter((id) => id !== creatorId)
      : [...current, creatorId]);
  };

  return (
    <section className="community-page">
      <div className="community-hero">
        <div className="community-hero-copy">
          <div className="overline">PHASE 4 · CREATOR COMMUNITY</div>
          <h1>Find your creative people.</h1>
          <p>Meet MediaPark creators, explore what they make and build a circle around the things you enjoy.</p>
          <div className="community-stats"><span><Users size={16} /> {creators.length} creator profiles found</span><span><UserCheck size={16} /> {following.length} following</span></div>
        </div>
        <div className="community-hero-art" aria-hidden="true"><span>🌿</span><b>✦</b><span>🦋</span></div>
      </div>

      <div className="community-toolbar">
        <div><div className="overline">DISCOVER PEOPLE</div><h2>Creators to explore</h2></div>
        <label className="community-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search creators" aria-label="Search creators" /></label>
      </div>

      {loading ? <div className="community-empty"><span className="community-loader" /> Finding creators…</div> : error ? <div className="community-empty community-error">{error}</div> : visibleCreators.length === 0 ? (
        <div className="community-empty"><Sparkles size={25} /><b>{creators.length ? "No creators match that search." : "The creator community is getting started."}</b><span>{creators.length ? "Try another name or keyword." : "When members complete their profiles, they can appear here."}</span></div>
      ) : (
        <div className="creator-grid">
          {visibleCreators.map((creator) => {
            const name = creator.full_name?.trim() || creator.username || "MediaPark creator";
            const isFollowing = following.includes(creator.id);
            return <article className="creator-card" key={creator.id}>
              <div className="creator-card-cover"><span>🌱</span><span>✦</span></div>
              <div className="creator-card-avatar">{creator.avatar_url ? <img src={creator.avatar_url} alt="" loading="lazy" /> : <UserRound size={27} />}</div>
              <div className="creator-card-body"><h3>{name}</h3><p className="creator-username">{creator.username ? "@" + creator.username : "MediaPark member"}</p><p className="creator-bio">{creator.bio?.trim() || "Exploring ideas and creating in MediaPark."}</p>
                <button className={"creator-follow " + (isFollowing ? "is-following" : "")} onClick={() => { void toggleFollow(creator.id); }} disabled={followBusy === creator.id} aria-pressed={isFollowing}>{isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}{isFollowing ? "Following" : "Follow creator"}</button>
              </div>
            </article>;
          })}
        </div>
      )}
      <p className="community-footnote">Following is synced to your MediaPark account. Creator profiles are read from the profiles database; private account details are not displayed.</p>
    </section>
  );
}
