import { useEffect, useState, type FormEvent } from "react";
import { Camera, Check, LoaderCircle, LogOut, Save, UserRound } from "lucide-react";
import { supabase } from "./lib/supabase";
import { useAuth } from "./AuthContext";
import "./profile-logout.css";

type Profile = {
  username: string;
  full_name: string;
  bio: string;
  avatar_url: string | null;
};

const emptyProfile: Profile = { username: "", full_name: "", bio: "", avatar_url: null };

export default function ProfilePage() {
  const { session, signOut } = useAuth();
  const user = session?.user;
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!user) return;
      setLoading(true);
      const { data, error: queryError } = await supabase
        .from("profiles")
        .select("username, full_name, bio, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (queryError) {
        setError(queryError.message);
      } else if (data) {
        setProfile({
          username: data.username ?? "",
          full_name: data.full_name ?? "",
          bio: data.bio ?? "",
          avatar_url: data.avatar_url ?? null,
        });
      } else {
        setProfile({
          ...emptyProfile,
          full_name: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? ""),
        });
      }
      setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, [user?.id]);

  const initials = (profile.full_name || user?.email || "MP")
    .split(/[\\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const uploadAvatar = async (file?: File) => {
    if (!file || !user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Your profile photo must be 2 MB or smaller.");
      return;
    }
    setUploadingAvatar(true);
    setError("");
    setMessage("");
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = user.id + "/" + Date.now() + "." + extension;
    const { error: uploadError } = await supabase.storage
      .from("profile-avatars")
      .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (uploadError) {
      setError(uploadError.message);
    } else {
      const { data } = supabase.storage.from("profile-avatars").getPublicUrl(path);
      setProfile((current) => ({ ...current, avatar_url: data.publicUrl }));
      window.dispatchEvent(new CustomEvent("mediapark:avatar-updated", { detail: data.publicUrl }));
      setMessage("Photo uploaded. Save your profile to keep the change.");
    }
    setUploadingAvatar(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setError("");
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Could not log out. Please try again.");
      setSigningOut(false);
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage("");
    setError("");
    const username = profile.username.trim().toLowerCase().replace(/^@/, "");
    const { error: saveError } = await supabase.from("profiles").upsert({
      id: user.id,
      username: username || null,
      full_name: profile.full_name.trim(),
      bio: profile.bio.trim(),
      avatar_url: profile.avatar_url,
      updated_at: new Date().toISOString(),
    });
    if (saveError) setError(saveError.message);
    else {
      setProfile((current) => ({ ...current, username }));
      window.dispatchEvent(new CustomEvent("mediapark:avatar-updated", { detail: profile.avatar_url }));
      setMessage("Your profile has been saved.");
    }
    setSaving(false);
  };

  if (loading) return <section className="profile-page"><div className="profile-loading"><LoaderCircle size={22} /> Loading your profile…</div></section>;

  return (
    <section className="profile-page">
      <div className="profile-page-heading">
        <div><div className="overline">YOUR MEDIAPARK IDENTITY</div><h1>Your profile</h1><p>Introduce yourself to the MediaPark community.</p></div>
      </div>
      <div className="profile-layout">
        <aside className="profile-preview-card">
          <div className="profile-cover-art"><span>🌿</span><span>🦋</span><span>🌱</span></div>
          <div className="profile-avatar-wrap">
            {profile.avatar_url ? <img className="profile-avatar-large" src={profile.avatar_url} alt="Your profile" /> : <div className="profile-avatar-large profile-avatar-initials">{initials || <UserRound size={38} />}</div>}
            <label className="profile-avatar-upload" title="Upload profile photo">
              <Camera size={14} />
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile photo" disabled={uploadingAvatar} onChange={(event) => { void uploadAvatar(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
            </label>
            <span className="profile-online-dot" />
          </div>
          <h2>{profile.full_name.trim() || "Your name"}</h2>
          <p className="profile-handle">{profile.username ? "@" + profile.username : "@yourusername"}</p>
          <p className="profile-bio-preview">{profile.bio || "Your bio will appear here. Tell people a little about yourself."}</p>
          <div className="profile-member-line"><span>✦</span> MediaPark member</div>
          <div className="profile-private-note">Your email and account details stay private.</div>
        </aside>
        <form className="profile-edit-card" onSubmit={saveProfile}>
          <div className="profile-card-heading"><div><h2>Edit profile</h2><p>These details help people recognize you.</p></div><span className="profile-edit-icon"><Camera size={19} /></span></div>
          <label className="profile-field-label" htmlFor="profile-name">Display name</label>
          <input id="profile-name" className="profile-input" value={profile.full_name} maxLength={60} placeholder="How should we call you?" onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))} />
          <label className="profile-field-label" htmlFor="profile-username">Username</label>
          <div className="profile-username-input"><span>@</span><input id="profile-username" value={profile.username} maxLength={24} minLength={profile.username ? 3 : undefined} pattern="[A-Za-z0-9_.-]*" placeholder="yourname" onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))} /></div>
          <p className="profile-field-help">3–24 characters. Letters, numbers, dots, underscores and hyphens.</p>
          <label className="profile-field-label" htmlFor="profile-bio">About you</label>
          <textarea id="profile-bio" className="profile-input profile-textarea" value={profile.bio} maxLength={160} rows={4} placeholder="What do you create, enjoy or want to share?" onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} />
          <div className="profile-bio-count">{profile.bio.length}/160</div>
          <div className="profile-account-email"><span>Account email</span><b>{user?.email ?? "Not available"}</b><small>Email is managed securely by your sign-in account.</small></div>
          {error && <p className="profile-feedback error" role="alert">{error}</p>}
          {message && <p className="profile-feedback success" role="status"><Check size={16} /> {message}</p>}
          <button className="profile-save-button" type="submit" disabled={saving}><Save size={17} /> {saving ? "Saving…" : "Save profile"}</button>
        </form>
      </div>
      <section className="profile-logout-section" aria-label="Account sign out">
        <div className="profile-logout-copy">
          <h2>Finished for now?</h2>
          <p>Log out of your MediaPark account on this device.</p>
        </div>
        <button className="profile-logout-button" type="button" onClick={() => void handleSignOut()} disabled={signingOut}>
          <LogOut size={17} /> {signingOut ? "Logging out…" : "Log out"}
        </button>
      </section>
    </section>
  );
}
