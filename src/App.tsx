import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  AudioLines, Bell, ChevronDown, ChevronRight, Compass, Gamepad2, UserCircle,
  Headphones, Image, Menu, MessageCircle, Mic2, MonitorPlay, Music2,
  Newspaper, Plus, Search, Settings2, Sparkles, TrendingUp, Users,
  Video, X, Play, Radio, Heart, Bookmark, Send, LogOut, Download,
} from "lucide-react";
const VideoStudio = lazy(() => import("./VideoStudio"));
const WriteMessage = lazy(() => import("./WriteMessage"));
const AudioStudio = lazy(() => import("./AudioStudio"));
const AIMusicStudio = lazy(() => import("./AIMusicStudio"));
const ProfilePage = lazy(() => import("./ProfilePage"));
const CreatorCommunity = lazy(() => import("./CreatorCommunity"));
const DirectMessages = lazy(() => import("./DirectMessages"));
const CreatorVideos = lazy(() => import("./CreatorVideos"));
const CreatorMedia = lazy(() => import("./CreatorMedia"));
import AuthScreen from "./AuthScreen";
import AdminGate from "./AdminGate";
import MyProjectsDashboard from "./MyProjectsDashboard";
import CreatorDashboard from "./CreatorDashboard";
import { useAuth } from "./AuthContext";
import { supabase } from "./lib/supabase";
import "./home-hero.css";
import "./write-message.css";
import "./creative-universe.css";
import "./phase3-discovery.css";
import "./phase4-community.css";
import "./phase5-assistant.css";
import "./phase1-professional.css";
import "./phase2-workspaces.css";
import "./mobile-compact.css";
const ImageLab = lazy(() => import("./ImageLab"));
const MediaParkGuide = lazy(() => import("./MediaParkGuide"));
const AdminDashboard = lazy(() => import("./AdminDashboard"));

type Feature = {
  title: string;
  description: string;
  icon: typeof Music2;
  label: string;
  tone: string;
  destination: "Video studio" | "Audio studio" | "Image lab" | "Videos" | "Music" | "Live news";
};

const features: Feature[] = [
  { title: "Video Studio", description: "Edit clips, shape scenes and turn footage into a story.", icon: Video, label: "EDIT VIDEO", tone: "blue", destination: "Video studio" },
  { title: "Audio Studio", description: "Record, arrange and polish your own audio projects.", icon: AudioLines, label: "MAKE AUDIO", tone: "pink", destination: "Audio studio" },
  { title: "Image Lab", description: "Crop, refine and create striking visual designs.", icon: Image, label: "EDIT IMAGES", tone: "orange", destination: "Image lab" },
  { title: "Video Hub", description: "Explore video highlights and watch creator content.", icon: MonitorPlay, label: "WATCH", tone: "green", destination: "Videos" },
  { title: "Music", description: "Discover sounds, playlists and Muziki Rwanda videos.", icon: Music2, label: "LISTEN", tone: "violet", destination: "Music" },
  { title: "Live News", description: "Open the latest live and news discovery space.", icon: Radio, label: "DISCOVER", tone: "cyan", destination: "Live news" },
];

const youtubeVideos = [
  { id: "FPMZTJ8KJwk", title: "Muziki Rwanda · Video 1" },
  { id: "ImfKncq5MdQ", title: "Muziki Rwanda · Video 2" },
  { id: "MgA9JKlC9-k", title: "Muziki Rwanda · Video 3" },
];



const feedItems = [
  { name: "Nia Creates", handle: "@niacreates", time: "12 min ago", title: "A little sunset, a little sound 🌅", kind: "VIDEO", icon: Video, tone: "feed-art-one", likes: "2.4k" },
  { name: "Kivu Sound", handle: "@kivusound", time: "38 min ago", title: "New beat idea — late night in Kigali", kind: "AUDIO", icon: Headphones, tone: "feed-art-two", likes: "986" },
  { name: "World Brief", handle: "@worldbrief", time: "1 hr ago", title: "The stories people are talking about today", kind: "NEWS", icon: Newspaper, tone: "feed-art-three", likes: "1.2k" },
  { name: "Amahoro Frames", handle: "@amahoroframes", time: "2 hrs ago", title: "Kigali in the golden hour — a photo story", kind: "PHOTO", icon: Image, tone: "feed-art-four", likes: "754" },
  { name: "Imena Studio", handle: "@imenastudio", time: "3 hrs ago", title: "Meet a creator turning everyday moments into art", kind: "CREATOR", icon: UserCircle, tone: "feed-art-five", likes: "1.8k" },
  { name: "East Africa Motion", handle: "@eamotion", time: "4 hrs ago", title: "A new short film from the hills", kind: "VIDEO", icon: Video, tone: "feed-art-six", likes: "3.1k" },
];

function readStoredList(key: string): string[] {
  try {
    const stored = window.localStorage.getItem(key);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : [];
  } catch {
    return [];
  }
}

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };

function App() {
  const { session, loading: authLoading, signOut } = useAuth();
  const [startupComplete, setStartupComplete] = useState(false);
  const [adminRoute, setAdminRoute] = useState(() => window.location.hash === "#admin");
  const [activeNav, setActiveNav] = useState("Discover");
  const [expandedGroups, setExpandedGroups] = useState<string[]>(["EXPLORE"]);
  const [search, setSearch] = useState("");
  const [pendingShareFile, setPendingShareFile] = useState<File | null>(null);
  const [discoverCategory, setDiscoverCategory] = useState("VIDEO");
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [liked, setLiked] = useState<string[]>(() => readStoredList("mediapark:liked"));
  const [saved, setSaved] = useState<string[]>(() => readStoredList("mediapark:saved"));
  const [musicStudioOpen, setMusicStudioOpen] = useState(false);
  const [tracks, setTracks] = useState<Array<{ name: string; url: string }>>([]);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [pendingFeature, setPendingFeature] = useState<string | null>(null);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [chatRecipient, setChatRecipient] = useState<{ id: string; name: string } | null>(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [selectedTheme, setSelectedTheme] = useState(() => window.localStorage.getItem("mediapark:theme") || "auto");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  useEffect(() => {
    const startupTimer = window.setTimeout(() => setStartupComplete(true), 2400);
    return () => window.clearTimeout(startupTimer);
  }, []);

  useEffect(() => {
    const dayThemes = ["sunday-spectrum", "monday-green", "tuesday-pink", "wednesday-blue", "thursday-yellow", "friday-violet", "saturday-brown"];
    const theme = selectedTheme === "auto" ? dayThemes[new Date().getDay()] : selectedTheme;
    document.documentElement.dataset.dayTheme = theme;
    try { window.localStorage.setItem("mediapark:theme", selectedTheme); } catch { /* Theme still works for this session. */ }
    const colors: Record<string, string> = { "sunday-spectrum":"#8b5cf6", "monday-green":"#16834a", "tuesday-pink":"#db6a9f", "wednesday-blue":"#347bd4", "thursday-yellow":"#c49a22", "friday-violet":"#7952c7", "saturday-brown":"#815536" };
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors[theme] || "#16834a");
  }, [selectedTheme]);

  useEffect(() => {
    const handleInstallAvailable = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    const handleInstalled = () => { setInstallPrompt(null); setInstallHelpOpen(false); setNotice("MediaPark is installed on this device."); };
    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    window.addEventListener("appinstalled", handleInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", handleInstallAvailable); window.removeEventListener("appinstalled", handleInstalled); };
  }, []);

  useEffect(() => {
    const receiveExport = (event: Event) => {
      const detail = (event as CustomEvent<{ file?: File; kind?: "audio" | "photo" }>).detail;
      if (!detail?.file || (detail.kind !== "audio" && detail.kind !== "photo")) return;
      setPendingShareFile(detail.file);
      setDiscoverCategory(detail.kind === "audio" ? "AUDIO" : "PHOTO");
      setActiveNav("Discover");
    };
    window.addEventListener("mediapark:publish-export", receiveExport);
    return () => window.removeEventListener("mediapark:publish-export", receiveExport);
  }, []);

  useEffect(() => {
    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAvatar = async () => {
      if (!session?.user.id) { setProfileAvatarUrl(null); return; }
      const { data } = await supabase.from("profiles").select("avatar_url").eq("id", session.user.id).maybeSingle();
      if (active) setProfileAvatarUrl(data?.avatar_url ?? null);
    };
    void loadAvatar();
    const handleAvatarUpdate = (event: Event) => {
      const detail = (event as CustomEvent<string | null>).detail;
      setProfileAvatarUrl(detail ?? null);
    };
    window.addEventListener("mediapark:avatar-updated", handleAvatarUpdate);
    return () => { active = false; window.removeEventListener("mediapark:avatar-updated", handleAvatarUpdate); };
  }, [session?.user.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem("mediapark:liked", JSON.stringify(liked));
    } catch {
      // Keep the interface usable when browser storage is unavailable.
    }
  }, [liked]);

  useEffect(() => {
    try {
      window.localStorage.setItem("mediapark:saved", JSON.stringify(saved));
    } catch {
      // Keep the interface usable when browser storage is unavailable.
    }
  }, [saved]);

  useEffect(() => {
    if (!notice) return;
    const timeoutId = window.setTimeout(() => setNotice(""), 4800);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  useEffect(() => {
    const handleKeyboardShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape") {
        setMobileOpen(false);
        setNotice("");
      }
    };
    window.addEventListener("keydown", handleKeyboardShortcut);
    return () => window.removeEventListener("keydown", handleKeyboardShortcut);
  }, []);

  useEffect(() => {
    if (session && pendingFeature) {
      setActiveNav(pendingFeature);
      setPendingFeature(null);
    }
  }, [session, pendingFeature]);

  // Admin access is a separate route, never a public navigation destination.
  useEffect(() => {
    const syncAdminRoute = () => setAdminRoute(window.location.hash === "#admin");
    window.addEventListener("hashchange", syncAdminRoute);
    return () => window.removeEventListener("hashchange", syncAdminRoute);
  }, []);

  if (!startupComplete) return (
    <main className="mediapark-startup" aria-label="MediaPark starting" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "grid", placeItems: "center", overflow: "hidden", background: "#071b13", color: "#fff", fontFamily: "inherit" }}>
      <img src="https://i.ytimg.com/vi/FPMZTJ8KJwk/maxresdefault.jpg" alt="" onError={(event) => { event.currentTarget.src = "https://i.ytimg.com/vi/FPMZTJ8KJwk/hqdefault.jpg"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.62 }} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, rgba(2,18,12,.88), rgba(3,32,20,.55) 55%, rgba(1,12,9,.86))" }} />
      <section style={{ position: "relative", zIndex: 1, width: "min(88vw, 620px)", textAlign: "center", padding: "28px 18px" }}>
        <div style={{ margin: "0 auto 20px", width: 76, height: 76, display: "grid", placeItems: "center", borderRadius: 24, border: "1px solid rgba(255,255,255,.38)", background: "rgba(255,255,255,.13)", boxShadow: "0 14px 50px rgba(0,0,0,.25)", fontSize: 34 }}>♫</div>
        <div style={{ letterSpacing: ".32em", fontSize: "clamp(11px, 2vw, 14px)", fontWeight: 800, color: "#c5f4d3" }}>GAHI FAMILY MUSIC PRESENTS</div>
        <h1 style={{ margin: "12px 0 8px", fontSize: "clamp(42px, 10vw, 76px)", lineHeight: .98, letterSpacing: "-.06em", fontWeight: 900 }}>MEDIA<span style={{ color: "#8ee6a7" }}>PARK</span></h1>
        <p style={{ margin: "0", fontSize: "clamp(13px, 3vw, 17px)", letterSpacing: ".16em", fontWeight: 700 }}>YOUR CREATIVE UNIVERSE</p>
        <div style={{ margin: "30px auto 0", width: 116, height: 3, borderRadius: 8, background: "rgba(255,255,255,.22)", overflow: "hidden" }}><div style={{ height: "100%", width: "55%", background: "#8ee6a7", borderRadius: 8, animation: "mediapark-startup-progress 1.3s ease-in-out infinite alternate" }} /></div>
        <p style={{ marginTop: 13, fontSize: 11, letterSpacing: ".18em", color: "rgba(255,255,255,.78)" }}>GETTING YOUR WORKSPACE READY</p>
      </section>
      <style>{`@keyframes mediapark-startup-progress { from { transform: translateX(-65%); } to { transform: translateX(145%); } } @media (prefers-reduced-motion: reduce) { .mediapark-startup * { animation: none !important; } }`}</style>
    </main>
  );

  if (authLoading) return <div className="auth-loading">Preparing your MediaPark workspace…</div>;

  if (adminRoute) return <AdminGate />;

  if (!session && pendingFeature) return <AuthScreen onCancel={() => setPendingFeature(null)} />;

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setNotice("MediaPark is being installed.");
      setInstallPrompt(null);
      return;
    }
    setInstallHelpOpen(true);
  };

  const requestFeature = (name: string) => {
    if (!session) {
      setPendingFeature(name);
      return;
    }
    setActiveNav(name);
  };

  const handleNavigation = (name: string) => {
    const protectedFeatures = ["My Space", "Video studio", "Audio studio", "AI music", "Image lab", "Games", "Messages", "Write Message", "Community", "Find friends", "Saved", "Settings", "Profile"];
    if (protectedFeatures.includes(name)) {
      requestFeature(name);
      setMobileOpen(false);
      return;
    }
    setActiveNav(name);
    setMobileOpen(false);
  };

  const showNotice = (name: string) => {
    setNotice(name + " is part of the Mediapark plan. This is the first frontend preview; its service will be connected in a later step.");
  };

  const studioMode = activeNav === "Video studio" || activeNav === "Audio studio" || activeNav === "AI music" || activeNav === "Image lab";

  const navGroups = [
    { label: "EXPLORE", items: [
      { name: "Discover", icon: TrendingUp }, { name: "Videos", icon: MonitorPlay }, { name: "Music", icon: Headphones }, { name: "Live news", icon: Newspaper },
    ]},
    { label: "CREATE", items: [
      { name: "AI music", icon: Sparkles }, { name: "Write Message", icon: MessageCircle }, { name: "Audio studio", icon: Mic2 }, { name: "Video studio", icon: Video }, { name: "Image lab", icon: Image },
    ]},
    { label: "YOUR SPACE", items: [
      { name: "My Space", icon: Compass }, { name: "Profile", icon: UserCircle }, { name: "Find friends", icon: Users }, { name: "Messages", icon: MessageCircle }, { name: "Saved", icon: Bookmark }, { name: "Games", icon: Gamepad2 }, { name: "Settings", icon: Settings2 },
    ]},
  ];

  const visibleFeedItems = [...feedItems].filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || (item.title + " " + item.name + " " + item.handle + " " + item.kind).toLowerCase().includes(query);
    const matchesSection =
      activeNav === "Videos" ? item.kind === "VIDEO" :
      activeNav === "Music" ? item.kind === "AUDIO" :
      activeNav === "Live news" ? item.kind === "NEWS" :
      activeNav === "Saved" ? saved.includes(item.name) :
      true;
    const matchesCategory = discoverCategory === "All" || item.kind === discoverCategory;
    return matchesSearch && matchesSection && matchesCategory;
  }).sort((a, b) => {
    if (discoverCategory !== "All") return 0;
    const aEngaged = liked.includes(a.name) || saved.includes(a.name) ? 1 : 0;
    const bEngaged = liked.includes(b.name) || saved.includes(b.name) ? 1 : 0;
    return bEngaged - aEngaged;
  });

  const visibleFeatures = features.filter(({ title, description }) => {
    const query = search.trim().toLowerCase();
    return !query || (title + " " + description).toLowerCase().includes(query);
  });

  const sidebar = (
    <aside className="sidebar">
      <a className="brand" href="#top" onClick={() => setActiveNav("Discover")}>
        <span className="brand-mark"><AudioLines size={22} strokeWidth={2.5} /><i aria-hidden="true">🦋</i></span>
        <span>media<span className="brand-light">park</span><small>YOUR CREATIVE UNIVERSE</small></span>
      </a>
      <button className="create-button" onClick={() => requestFeature("Video studio")}><Plus size={18} /> Create something <span>↗</span></button>
      {navGroups.map((group) => {
        const isExpanded = expandedGroups.includes(group.label);
        return (
          <div className="nav-group" key={group.label}>
            <button className="nav-label nav-group-toggle" aria-expanded={isExpanded} onClick={() => setExpandedGroups((current) => isExpanded ? current.filter((label) => label !== group.label) : [...current, group.label])}>
              <span>{group.label}</span><span className={"nav-chevron " + (isExpanded ? "expanded" : "")}>⌄</span>
            </button>
            {isExpanded && <div className="nav-subitems">
              {group.items.map(({ name, icon: Icon }) => (
                <button className={"nav-item " + (activeNav === name ? "active" : "")} aria-current={activeNav === name ? "page" : undefined} key={name} onClick={() => { handleNavigation(name); if (!["Home", "My Space", "Discover", "Videos", "Music", "Live news", "Community", "Find friends", "Messages", "Saved", "Write Message", "Video studio", "Audio studio"].includes(name)) showNotice(name); }}>
                  <Icon size={18} strokeWidth={1.8} /><span>{name}</span>{name === "Messages" && <i className="unread-dot" />}
                </button>
              ))}
            </div>}
          </div>
        );
      })}
      <div className="sidebar-bottom">
        <div className="upgrade-card"><span className="wildlife-decoration upgrade-wildlife" aria-hidden="true">🦒 🦓</span><div className="upgrade-icon"><Sparkles size={17} /></div><strong>Your ideas, amplified.</strong><p>Your creative space is just getting started.</p><button onClick={() => requestFeature("AI music")}>Explore creator tools <ChevronRight size={15} /></button></div>
        {session && <button className="profile-row" onClick={() => { void signOut().catch((error) => setNotice(error instanceof Error ? error.message : "Could not sign out.")); }} title="Sign out of MediaPark"><div className="avatar avatar-me">{(session.user.email?.[0] ?? "U").toUpperCase()}</div><span><b>{session.user.email ?? "Your account"}</b><small>Sign out</small></span><ChevronDown size={16} /></button>}
      </div>
    </aside>
  );

  return (
    <div className={"app-shell" + (studioMode ? " studio-active" : "")} data-active-nav={activeNav} id="top">
      {!isOnline && <div className="offline-status" role="status"><span className="offline-status-dot" /> You’re offline. MediaPark is showing its cached app; sign-in, cloud projects and online media need a connection.</div>}
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      {!studioMode && sidebar}
      <main className={"main-area" + (studioMode ? " studio-mode" : "")}>
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label={studioMode ? "Return to home" : mobileOpen ? "Close menu" : "Open menu"} onClick={() => studioMode ? setActiveNav("Home") : setMobileOpen(!mobileOpen)}>{studioMode ? <ChevronRight size={20} /> : mobileOpen ? <X size={20} /> : <Menu size={20} />}</button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><b>{activeNav}</b></div>
          <div className="top-actions">
            <button className="secondary-button install-button" onClick={() => { void handleInstallClick(); }} title="Install MediaPark on this device"><Download size={15} /><span>Install app</span></button>
            <label className="theme-picker" title="Choose your MediaPark color theme"><span aria-hidden="true">🎨</span><select aria-label="Color theme" value={selectedTheme} onChange={(event) => setSelectedTheme(event.target.value)}><option value="auto">Auto · day</option><option value="monday-green">Green</option><option value="tuesday-pink">Pink</option><option value="wednesday-blue">Blue</option><option value="thursday-yellow">Yellow</option><option value="friday-violet">Violet</option><option value="saturday-brown">Brown</option><option value="sunday-spectrum">Rainbow</option></select></label>
            <label className="search-box"><Search size={17} /><input ref={searchInputRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Mediapark" aria-label="Search Mediapark" /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => showNotice("Notifications")}><Bell size={18} /><i /></button>
            {session && <button className="secondary-button signout-button" onClick={() => { void signOut().catch((error) => setNotice(error instanceof Error ? error.message : "Could not sign out.")); }} title="Sign out of MediaPark"><LogOut size={16} /> <span>Sign out</span></button>}<button className="avatar avatar-top" aria-label="Open profile" onClick={() => handleNavigation("Profile")}>{profileAvatarUrl ? <img src={profileAvatarUrl} alt="" /> : (session?.user.email?.[0] ?? "U").toUpperCase()}</button>
          </div>
        </header>

        <div className={"page-content" + (studioMode ? " studio-page" : "")}>
          {musicStudioOpen && !studioMode && <section className="music-studio" aria-labelledby="music-studio-title">
            <div className="music-studio-heading">
              <div><div className="overline">PHASE 2 · FIRST WORKING MEDIA TOOL</div><h2 id="music-studio-title">Your Music Studio</h2><p>Play audio files from your device in this browser. Your files stay on your device.</p></div>
              <button className="icon-button" onClick={() => setMusicStudioOpen(false)} aria-label="Close music studio"><X size={18} /></button>
            </div>
            <label className="music-upload">
              <Plus size={18} /> Add audio files
              <input type="file" accept="audio/*" multiple onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                const additions = files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
                setTracks((previous) => {
                  const next = [...previous, ...additions];
                  if (previous.length === 0 && additions.length > 0) setCurrentTrack(0);
                  return next;
                });
                event.currentTarget.value = "";
              }} />
            </label>
            {tracks.length === 0 ? <div className="music-empty"><Headphones size={30} /><b>Your playlist starts here</b><span>Choose MP3, WAV, M4A, or another audio file supported by your browser.</span></div> : <>
              <div className="music-now-playing"><span className="music-playing-icon"><AudioLines size={22} /></span><div><small>NOW PLAYING</small><b>{tracks[currentTrack]?.name ?? "Select a track"}</b></div></div>
              {tracks[currentTrack] && <audio className="music-audio" controls preload="metadata" src={tracks[currentTrack].url} />}
              <div className="music-playlist"><h3>Playlist <span>{tracks.length} {tracks.length === 1 ? "track" : "tracks"}</span></h3>
                {tracks.map((track, index) => <div className={"music-track " + (index === currentTrack ? "selected" : "")} key={track.url}>
                  <button onClick={() => setCurrentTrack(index)} aria-current={index === currentTrack ? "true" : undefined}><span className="track-number">{index === currentTrack ? <AudioLines size={15} /> : String(index + 1).padStart(2, "0")}</span><span className="track-name">{track.name}</span><span className="track-select">{index === currentTrack ? "Selected" : "Play"}</span></button>
                  <button className="track-remove" aria-label={"Remove " + track.name} onClick={() => { URL.revokeObjectURL(track.url); setTracks((previous) => previous.filter((_, i) => i !== index)); setCurrentTrack((current) => current > index ? current - 1 : current >= tracks.length - 1 && index === current ? Math.max(0, current - 1) : current); }}>×</button>
                </div>)}
              </div>
            </>}
            <p className="music-note">This is a local audio player, not AI music generation yet. Sign-in and cloud uploads will come in later phases.</p>
          </section>}
          {notice && <div className="notice-banner" role="status"><Sparkles size={17} /><span>{notice}</span><button aria-label="Dismiss notice" onClick={() => setNotice("")}><X size={16} /></button></div>}
          {search.trim() && <div className="search-result-note">Search preview for <b>“{search}”</b> — full search will be connected later.</div>}



          {activeNav === "Discover" ? (
            <section className="section-block discover-section" aria-label="Discover MediaPark">
              <div className="section-heading"><div><div className="overline">MEDIA PARK · DISCOVER</div><h1>Discover</h1><p>Videos first. Switch to audio or other creator posts whenever you like.</p></div></div>
              <div className="discover-filter-bar" role="group" aria-label="More discovery categories">
                {[["VIDEO","Videos"],["AUDIO","Audio"],["PHOTO","Photos"],["CREATOR","Creators"],["NEWS","News"],["All","All"]].map(([category,label]) => <button key={category} className={"discover-filter " + (discoverCategory === category ? "active" : "")} aria-pressed={discoverCategory === category} onClick={() => setDiscoverCategory(category)}>{label}</button>)}
              </div>
              {discoverCategory === "VIDEO" ? (
                <Suspense fallback={<div className="auth-loading">Loading creator videos…</div>}><CreatorVideos onRequestSignIn={() => setPendingFeature("Videos")} searchQuery={search} /></Suspense>
              ) : discoverCategory === "AUDIO" || discoverCategory === "PHOTO" || discoverCategory === "NEWS" ? (
                <Suspense fallback={<div className="auth-loading">Loading public posts…</div>}>
                  <CreatorMedia kind={discoverCategory === "AUDIO" ? "audio" : discoverCategory === "PHOTO" ? "photo" : "news"}
                    searchQuery={search} onRequestSignIn={() => setPendingFeature("Discover")}
                    initialFile={pendingShareFile}
                    onInitialFileConsumed={() => setPendingShareFile(null)} />
                </Suspense>
              ) : (
                <div className="discover-layout"><div className="feed-list"><div className="empty-state"><b>Creator profiles</b><span>Explore creator profiles through public video posts for now.</span><button className="discover-filter active" onClick={() => setDiscoverCategory("VIDEO")}>Watch public videos</button></div></div></div>
              )}
              <div className="discover-quick-links" role="group" aria-label="Explore MediaPark content">
                <button className={"discover-quick-link discover-quick-video " + (discoverCategory === "VIDEO" ? "active" : "")} aria-pressed={discoverCategory === "VIDEO"} onClick={() => setDiscoverCategory("VIDEO")}>
                  <span className="discover-quick-icon"><MonitorPlay size={25} /></span><span><b>Explore videos</b><small>Watch creator videos</small></span><ChevronRight size={19} />
                </button>
                <button className={"discover-quick-link discover-quick-audio " + (discoverCategory === "AUDIO" ? "active" : "")} aria-pressed={discoverCategory === "AUDIO"} onClick={() => setDiscoverCategory("AUDIO")}>
                  <span className="discover-quick-icon"><Headphones size={24} /></span><span><b>Explore audio</b><small>Posted sounds and music</small></span><ChevronRight size={19} />
                </button>
                <button className={"discover-quick-link discover-quick-photo " + (discoverCategory === "PHOTO" ? "active" : "")} aria-pressed={discoverCategory === "PHOTO"} onClick={() => setDiscoverCategory("PHOTO")}>
                  <span className="discover-quick-icon"><Image size={24} /></span><span><b>Explore photos</b><small>Posted images and artwork</small></span><ChevronRight size={19} />
                </button>
                <button className={"discover-quick-link discover-quick-news " + (discoverCategory === "NEWS" ? "active" : "")} aria-pressed={discoverCategory === "NEWS"} onClick={() => setDiscoverCategory("NEWS")}>
                  <span className="discover-quick-icon"><Newspaper size={24} /></span><span><b>Explore news</b><small>Stories and updates</small></span><ChevronRight size={19} />
                </button>
              </div>
            </section>
          ) : activeNav === "Videos" ? (
            <Suspense fallback={<div className="auth-loading">Opening Explore Videos…</div>}><CreatorVideos onRequestSignIn={() => setPendingFeature("Videos")} searchQuery={search} /></Suspense>
          ) : activeNav === "Admin" ? (
            session?.user.app_metadata?.role === "admin" ? <Suspense fallback={<div className="auth-loading">Opening private admin dashboard…</div>}><AdminDashboard /></Suspense> : <div className="auth-loading">Admin access required.</div>
          ) : activeNav === "Write Message" ? (
            <Suspense fallback={<div className="auth-loading">Opening MPark AI Writer…</div>}><WriteMessage /></Suspense>
          ) : activeNav === "Profile" ? (
            <Suspense fallback={<div className="auth-loading">Opening your profile…</div>}><ProfilePage /></Suspense>
          ) : activeNav === "Community" || activeNav === "Find friends" ? (
            <Suspense fallback={<div className="auth-loading">Opening Find Friends…</div>}><CreatorCommunity onMessage={(creator) => { setChatRecipient(creator); setActiveNav("Messages"); }} /></Suspense>
          ) : activeNav === "Messages" ? (
            <Suspense fallback={<div className="auth-loading">Opening your messages…</div>}><DirectMessages initialRecipient={chatRecipient} onClearRecipient={() => setChatRecipient(null)} /></Suspense>
          ) : activeNav === "Video studio" ? (
            <Suspense fallback={<div className="auth-loading">Opening Video Studio…</div>}><VideoStudio onNavigateToExplore={() => setActiveNav("Videos")} /></Suspense>
          ) : activeNav === "Audio studio" ? (
            <Suspense fallback={<div className="auth-loading">Opening Audio Studio…</div>}><AudioStudio /></Suspense>
          ) : activeNav === "AI music" ? (
            <Suspense fallback={<div className="auth-loading">Opening AI Music Studio…</div>}><AIMusicStudio /></Suspense>
          ) : activeNav === "Image lab" ? (
            <Suspense fallback={<div className="auth-loading">Opening Image Lab…</div>}><ImageLab /></Suspense>
          ) : activeNav === "My Space" ? (<>
            <CreatorDashboard userId={session?.user.id ?? null} onOpenVideos={() => setActiveNav("Videos")} />
            <MyProjectsDashboard userId={session?.user.id ?? null} onOpenStudio={requestFeature} />
          </>) : (<>
          <CreatorDashboard userId={session?.user.id ?? null} onOpenVideos={() => setActiveNav("Videos")} />
          <MyProjectsDashboard userId={session?.user.id ?? null} onOpenStudio={requestFeature} />
          <section className="mobile-dashboard" aria-label="Mediapark mobile home">
            <div className="mobile-welcome"><div><span className="mobile-eyebrow">YOUR CREATIVE UNIVERSE</span><h1>Welcome to <span>MPARK</span></h1><p>Create. Listen. Share.</p></div><span className="mobile-mark"><AudioLines size={25}/></span></div>
            <button className="mobile-featured" onClick={() => requestFeature("AI music")}><span className="mobile-featured-icon"><Sparkles size={25}/></span><span><small>CREATE SOMETHING NEW</small><b>AI Music Studio</b><em>Make your next beat</em></span><ChevronRight size={20}/></button>
            <div className="mobile-section-title"><h2>Quick access</h2><span>YOUR TOOLS</span></div>
            <div className="mobile-tool-grid">
              <button onClick={() => requestFeature("Audio studio")}><span className="mobile-tool-icon violet"><AudioLines size={21}/></span><b>Audio studio</b><small>Record & mix</small></button>
              <button onClick={() => requestFeature("Video studio")}><span className="mobile-tool-icon blue"><Video size={21}/></span><b>Video studio</b><small>Edit videos</small></button>
              <button onClick={() => requestFeature("Image lab")}><span className="mobile-tool-icon pink"><Image size={21}/></span><b>Image lab</b><small>Create visuals</small></button>
              <button onClick={() => handleNavigation("Music")}><span className="mobile-tool-icon green"><Music2 size={21}/></span><b>Music</b><small>Listen & explore</small></button>
            </div>
            <div className="mobile-section-title mobile-recent-title"><h2>Your space</h2><span>PERSONAL</span></div>
            <div className="mobile-space-row"><button onClick={() => handleNavigation("Saved")}><Bookmark size={17}/> Saved items <ChevronRight size={16}/></button><button onClick={() => handleNavigation("Profile")}><UserCircle size={17}/> My profile <ChevronRight size={16}/></button></div>
            <div className="mobile-tool-groups">
              <section className="mobile-tool-group" aria-label="Explore MediaPark">
                <div className="mobile-tool-group-heading"><span>01 · EXPLORE</span><small>Discover what’s happening</small></div>
                <div className="mobile-tool-group-grid">
                  <button onClick={() => handleNavigation("Discover")}><TrendingUp/><b>Discover</b><small>Creator feed</small></button>
                  <button onClick={() => handleNavigation("Videos")}><MonitorPlay/><b>Videos</b><small>Watch content</small></button>
                  <button onClick={() => handleNavigation("Music")}><Headphones/><b>Music</b><small>Listen & playlists</small></button>
                  <button onClick={() => handleNavigation("Live news")}><Radio/><b>Live news</b><small>News & broadcasts</small></button>
                </div>
              </section>
              <section className="mobile-tool-group" aria-label="Create with MediaPark">
                <div className="mobile-tool-group-heading"><span>02 · CREATE</span><small>Your creative workspaces</small></div>
                <div className="mobile-tool-group-grid">
                  <button onClick={() => requestFeature("AI music")}><Sparkles/><b>AI Music</b><small>Music workspace</small></button>
                  <button onClick={() => requestFeature("Write Message")}><MessageCircle/><b>AI Writer</b><small>Write & edit</small></button>
                  <button onClick={() => requestFeature("Video studio")}><Video/><b>Video Studio</b><small>Edit video</small></button>
                  <button onClick={() => requestFeature("Audio studio")}><AudioLines/><b>Audio Studio</b><small>Record & mix</small></button>
                  <button onClick={() => requestFeature("Image lab")}><Image/><b>Image Lab</b><small>Edit images</small></button>
                </div>
              </section>
              <section className="mobile-tool-group" aria-label="Your MediaPark account and community">
                <div className="mobile-tool-group-heading"><span>03 · YOUR SPACE</span><small>Your account and connections</small></div>
                <div className="mobile-tool-group-grid">
                  <button onClick={() => handleNavigation("Profile")}><UserCircle/><b>Profile</b><small>Your account</small></button>
                  <button onClick={() => handleNavigation("Find friends")}><Users/><b>Find friends</b><small>Meet creators</small></button>
                  <button onClick={() => handleNavigation("Messages")}><MessageCircle/><b>Messages</b><small>Inbox preview</small></button>
                  <button onClick={() => handleNavigation("Saved")}><Bookmark/><b>Saved</b><small>Saved items</small></button>
                  <button onClick={() => handleNavigation("Games")}><Gamepad2/><b>Games</b><small>Play space</small></button>
                  <button onClick={() => handleNavigation("Settings")}><Settings2/><b>Settings</b><small>Preferences</small></button>
                </div>
              </section>
            </div>
            <div className="mobile-bottom-nav" role="navigation" aria-label="Main navigation">
              <button onClick={() => handleNavigation("My Space")}><Compass size={19}/><span>My Space</span></button>
              <button className="active" onClick={() => handleNavigation("Discover")}><TrendingUp size={19}/><span>Discover</span></button>
              <button onClick={() => requestFeature("AI music")}><Sparkles size={20}/><span>Create</span></button>
              <button onClick={() => handleNavigation("Music")}><Headphones size={19}/><span>Music</span></button>
              <button onClick={() => handleNavigation("Profile")}><UserCircle size={19}/><span>Profile</span></button>
            </div>
          </section>
          <section className="gahi-promo" aria-labelledby="gahi-promo-title">
            <div className="gahi-promo-copy">
              <div className="gahi-kicker"><span className="gahi-sound-dot" /> THE SOUND OF A NEW GENERATION</div>
              <h1 id="gahi-promo-title">GAHI <span>FAMILY MUSIC</span></h1>
              <p className="gahi-tagline">MODERN. YOUNG. UNITED BY BLOOD.</p>
              <p className="gahi-motto">Music is your passion. Make it heard.</p>
              <a className="gahi-channel-button" href="https://www.youtube.com/@muzikirwanda1" target="_blank" rel="noreferrer"><Play size={16} fill="currentColor" /> EXPLORE OUR MUSIC <ChevronRight size={17} /></a>
            </div>
            <div className="gahi-promo-art" aria-hidden="true"><span className="gahi-note">♫</span><span className="gahi-orbit" /><span className="gahi-eq">▂ ▅ ▃ ▇ ▄ ▆ ▂</span><span className="gahi-butterfly">🦋</span></div>
          </section>

          <section className="section-block youtube-section" aria-labelledby="youtube-heading">
              <div className="section-heading">
                <div><div className="overline">FROM YOUR CHANNEL</div><h2 id="youtube-heading">Muziki Rwanda videos</h2><p>Watch videos from <a href="https://www.youtube.com/@muzikirwanda1" target="_blank" rel="noreferrer">@muzikirwanda1</a> right here in Mediapark.</p></div>
                <a className="subtle-link youtube-channel-link" href="https://www.youtube.com/@muzikirwanda1" target="_blank" rel="noreferrer">Visit YouTube channel <ChevronRight size={16} /></a>
              </div>
              <div className="youtube-grid">
                {youtubeVideos.map((video) => (
                  <article className="youtube-card" key={video.id}>
                    <div className="youtube-player">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${video.id}`}
                        title={video.title}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    </div>
                    <div className="youtube-card-caption"><b>{video.title}</b><a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">Open on YouTube <ChevronRight size={14} /></a></div>
                  </article>
                ))}
              </div>
              <p className="youtube-note">If a video cannot play here, its YouTube owner may have disabled embedding. You can still open it on YouTube.</p>
            </section>


          <section className="homepage-hero" aria-labelledby="homepage-hero-title">
            <div className="homepage-hero-copy">
              <div className="homepage-eyebrow"><span className="homepage-live-dot" /> YOUR CREATIVE UNIVERSE</div>
              <h1 id="homepage-hero-title">YOUR WORLD.<br /><span>YOUR CREATIVITY.</span><br />YOUR MEDIAPARK.</h1>
              <p>Discover inspiration, shape your ideas and bring your next creation to life — all in one place.</p>
              <div className="homepage-hero-actions">
                <button className="homepage-primary" onClick={() => setActiveNav("Discover")}><Compass size={17} /> Explore MediaPark <ChevronRight size={17} /></button>
                <button className="homepage-secondary" onClick={() => requestFeature("Video studio")}><Plus size={17} /> Start creating</button>
              </div>
              <div className="homepage-hero-proof"><span>DISCOVER</span><i /> <span>CREATE</span><i /> <span>CONNECT</span></div>
            </div>
            <div className="homepage-hero-visual" aria-label="Abstract forest-inspired creative universe">
              <div className="homepage-visual-glow" />
              <div className="homepage-visual-orbit orbit-a" />
              <div className="homepage-visual-orbit orbit-b" />
              <div className="homepage-visual-core"><AudioLines size={54} /><span>MP</span></div>
              <div className="homepage-float-card float-discover"><span>✦</span><div><b>Find inspiration</b><small>Explore your world</small></div></div>
              <div className="homepage-float-card float-create"><Video size={19} /><div><b>Make something</b><small>Your ideas, in motion</small></div></div>
              <div className="homepage-visual-wildlife" aria-hidden="true">🌿 🦋 🦜 🦒</div>
            </div>
            <div className="homepage-hero-scroll" aria-hidden="true"><span /> SCROLL TO EXPLORE</div>
          </section>


          <section className="section-block">
            <div className="section-heading"><div><div className="overline">PHASE 2 · CREATIVE UNIVERSE</div><h2>One creative universe. Six ways to make.</h2><p>Jump straight into a studio, explore videos, find music or catch up on live stories.</p></div><span className="creative-universe-count">06 CREATIVE SPACES</span></div>
            <div className="feature-grid creative-universe-grid">{visibleFeatures.map(({ title, description, icon: Icon, label, tone, destination }) => <button className="feature-card creative-space-card" key={title} onClick={() => destination === "Video studio" ? requestFeature("Video studio") : destination === "Audio studio" ? requestFeature("Audio studio") : destination === "Image lab" ? requestFeature("Image lab") : handleNavigation(destination)}><div className="feature-card-top"><span className="feature-wildlife" aria-hidden="true">{destination === "Video studio" ? "🦓" : destination === "Audio studio" ? "🦜" : destination === "Image lab" ? "🦋" : destination === "Videos" ? "🦒" : destination === "Music" ? "🎵" : "🦉"}</span><span className={"feature-icon " + tone}><Icon size={21} /></span><span className={"feature-label " + tone}>{label}</span></div><h3>{title}</h3><p>{description}</p><span className="feature-link">{destination.endsWith("studio") || destination === "Image lab" ? "Open workspace" : "Explore now"} <ChevronRight size={15} /></span></button>)}{visibleFeatures.length === 0 && <div className="empty-state">No creative spaces match “{search}”. Try another search.</div>}</div>
          </section>

          <section className="section-block discover-section">
            <div className="section-heading"><div><div className="overline">THE COMMUNITY</div><h2>There's a world to discover.</h2><p>Fresh videos, new sounds and stories worth your time.</p></div><button className="subtle-link" onClick={() => setActiveNav("Discover")}>Open discover feed <ChevronRight size={16} /></button></div>
            <div className="discover-filter-bar" role="group" aria-label="Filter discovery content">
              {["All", "VIDEO", "AUDIO", "PHOTO", "CREATOR", "NEWS"].map((category) => (
                <button key={category} className={"discover-filter " + (discoverCategory === category ? "active" : "")} aria-pressed={discoverCategory === category} onClick={() => setDiscoverCategory(category)}>
                  {category === "All" ? "For you" : category === "VIDEO" ? "Videos" : category === "AUDIO" ? "Music" : category === "PHOTO" ? "Photography" : category === "CREATOR" ? "Creators" : "News"}
                </button>
              ))}
            </div>
            <div className="discover-layout">
              <div className="feed-list">{visibleFeedItems.map((item) => { const Icon = item.icon; const isLiked = liked.includes(item.name); return <article className="feed-card" key={item.name}><div className={"feed-art " + item.tone}><span className="feed-kind"><Icon size={13} /> {item.kind}</span><span className="feed-wildlife" aria-hidden="true">{item.kind === "VIDEO" ? "🦓" : item.kind === "AUDIO" ? "🦜" : "🦉"}</span><span className="feed-art-symbol">{item.kind === "VIDEO" ? <Play size={34} fill="currentColor" /> : item.kind === "AUDIO" ? <AudioLines size={46} /> : <Newspaper size={43} />}</span><span className="feed-art-caption">{item.kind === "VIDEO" ? "MOMENTS IN MOTION" : item.kind === "AUDIO" ? "SOUND OF THE CITY" : "THE DAILY EDIT"}</span></div><div className="feed-body"><div className="feed-author"><div className={"avatar " + (item.kind === "AUDIO" ? "avatar-kivu" : item.kind === "NEWS" ? "avatar-news" : "avatar-nia")}>{item.name.charAt(0)}</div><div><b>{item.name}</b><small>{item.handle} · {item.time}</small></div><button className="more-button" onClick={() => showNotice("More options")} aria-label="More options">•••</button></div><h3>{item.title}</h3><div className="feed-actions"><button className={isLiked ? "liked" : ""} aria-label={isLiked ? `Unlike ${item.name} post` : `Like ${item.name} post`} aria-pressed={isLiked} onClick={() => setLiked((prev) => isLiked ? prev.filter((n) => n !== item.name) : [...prev, item.name])}><Heart size={16} fill={isLiked ? "currentColor" : "none"} /> {isLiked ? "Liked" : item.likes}</button><button onClick={() => showNotice("Comments")}><MessageCircle size={16} /> Comment</button><button className={saved.includes(item.name) ? "saved" : ""} aria-pressed={saved.includes(item.name)} onClick={() => setSaved((prev) => saved.includes(item.name) ? prev.filter((n) => n !== item.name) : [...prev, item.name])} aria-label={saved.includes(item.name) ? "Remove saved post" : "Save post"} title={saved.includes(item.name) ? "Saved" : "Save post"}><Bookmark size={16} fill={saved.includes(item.name) ? "currentColor" : "none"} /></button><button onClick={() => showNotice("Share post")} aria-label="Share post"><Send size={15} /></button></div></div></article>; })}{(search.trim() || activeNav === "Videos" || activeNav === "Music" || activeNav === "Live news" || activeNav === "Saved") && visibleFeedItems.length === 0 && <div className="empty-state">{activeNav === "Saved" ? "You have not saved any posts yet." : `No ${activeNav === "Home" || activeNav === "Discover" ? "preview posts" : activeNav.toLowerCase() + " posts"} match this view. Try another search.`}</div>}</div>
              <aside className="right-column">
                <div className="side-panel trending-panel"><div className="side-title"><h3><TrendingUp size={17} /> Trending now</h3><button onClick={() => showNotice("Trending topics")}>See all</button></div><button className="trend-row" onClick={() => showNotice("AI music trend")}><span className="trend-number">01</span><span className="trend-wildlife" aria-hidden="true">🦜</span><span><b>#AIMusic</b><small>Creativity meets technology</small></span><ChevronRight size={15} /></button><button className="trend-row" onClick={() => showNotice("Creator trend")}><span className="trend-number">02</span><span className="trend-wildlife" aria-hidden="true">🦁</span><span><b>#MadeInAfrica</b><small>Stories from the continent</small></span><ChevronRight size={15} /></button><button className="trend-row" onClick={() => showNotice("Short video trend")}><span className="trend-number">03</span><span className="trend-wildlife" aria-hidden="true">🦓</span><span><b>#ShortFilm</b><small>Big ideas in small frames</small></span><ChevronRight size={15} /></button></div>
                <div className="side-panel live-panel"><div className="live-visual"><span className="live-wildlife" aria-hidden="true">🦩 🦢</span><div className="live-rings"><Radio size={28} /></div><span className="live-badge"><i /> LIVE & NEWS</span></div><div className="live-copy"><h3>Stay in the know.</h3><p>Make space for live broadcasts, headlines and stories from around the world.</p><button className="primary-button small-button" onClick={() => showNotice("Live news")}>Explore live news <ChevronRight size={15} /></button></div></div>
                <div className="tip-panel"><span className="tip-wildlife" aria-hidden="true">🦔</span><span className="tip-icon"><Sparkles size={17} /></span><div><b>Your next idea starts here</b><p>Pick a tool, try a new format, and make something that's yours.</p></div></div>
              </aside>
            </div>
          </section>
          <footer className="page-footer"><span className="footer-wildlife" aria-label="Wildlife">🦋 🐢 🐦</span><span>© 2026 Mediapark</span><span>Built for your creative universe <Sparkles size={13} /></span><button onClick={() => showNotice("Feedback")}>Send feedback</button></footer>
          </>)}
          {studioMode && <nav className="studio-mobile-nav" aria-label="Studio navigation"><button onClick={() => setActiveNav("Home")}><Compass size={17}/><span>Home</span></button><button className={activeNav === "AI music" ? "active" : ""} onClick={() => setActiveNav("AI music")}><Sparkles size={17}/><span>AI Music</span></button><button className={activeNav === "Audio studio" ? "active" : ""} onClick={() => setActiveNav("Audio studio")}><AudioLines size={17}/><span>Audio</span></button><button className={activeNav === "Video studio" ? "active" : ""} onClick={() => setActiveNav("Video studio")}><Video size={17}/><span>Video</span></button><button className={activeNav === "Image lab" ? "active" : ""} onClick={() => setActiveNav("Image lab")}><Image size={17}/><span>Image</span></button></nav>}
          {installHelpOpen && <div className="install-help-backdrop" role="presentation" onClick={() => setInstallHelpOpen(false)}>
            <section className="install-help-card" role="dialog" aria-modal="true" aria-labelledby="install-help-title" onClick={(event) => event.stopPropagation()}>
              <button className="install-help-close" onClick={() => setInstallHelpOpen(false)} aria-label="Close install instructions"><X size={18} /></button>
              <div className="install-help-icon"><Download size={24} /></div>
              <div className="overline">MEDIA PARK · DEVICE INSTALL</div>
              <h2 id="install-help-title">Add MediaPark to your device</h2>
              <p>Install MediaPark for an app-like experience, a home-screen icon and quicker access.</p>
              <div className="install-help-steps">
                <b>Android (Chrome)</b><span>Open the browser menu ⋮ and choose “Install app” or “Add to Home screen”.</span>
                <b>iPhone or iPad (Safari)</b><span>Tap Share, then “Add to Home Screen”.</span>
                <b>Computer (Chrome or Edge)</b><span>Use the install icon in the address bar, or open the browser menu and choose “Install MediaPark”.</span>
              </div>
              <button className="primary-button install-help-done" onClick={() => setInstallHelpOpen(false)}>Got it</button>
            </section>
          </div>}
        </div>
        {!studioMode && <nav className="mobile-global-nav" aria-label="MediaPark shortcuts">
          <button className={activeNav === "My Space" ? "active" : ""} onClick={() => handleNavigation("My Space")}><Compass size={18}/><span>My Space</span></button>
          <button className={["Discover","Videos","Music","Live news"].includes(activeNav) ? "active" : ""} onClick={() => handleNavigation("Discover")}><TrendingUp size={18}/><span>Discover</span></button>
          <button className={["AI music","Write Message","Video studio","Audio studio","Image lab"].includes(activeNav) ? "active" : ""} onClick={() => requestFeature("Video studio")}><Sparkles size={18}/><span>Create</span></button>
          <button className={["Profile","Community","Find friends","Messages","Saved","Games","Settings"].includes(activeNav) ? "active" : ""} onClick={() => handleNavigation("Profile")}><UserCircle size={18}/><span>My space</span></button>
        </nav>}
        <Suspense fallback={null}><MediaParkGuide onOpenFeature={requestFeature} /></Suspense>
      </main>
    </div>
  );
}

export default App;
