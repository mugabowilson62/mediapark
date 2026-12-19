import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  AudioLines, Bell, ChevronDown, ChevronRight, Compass, Gamepad2, UserCircle,
  Headphones, Image, Menu, MessageCircle, Mic2, MonitorPlay, Music2,
  Newspaper, Plus, Search, Settings2, Sparkles, TrendingUp,
  Video, WandSparkles, X, Play, Radio, Heart, Bookmark, Send, LogOut, Download,
} from "lucide-react";
const VideoStudio = lazy(() => import("./VideoStudio"));
const AudioStudio = lazy(() => import("./AudioStudio"));
const ProfilePage = lazy(() => import("./ProfilePage"));
import AuthScreen from "./AuthScreen";
import { useAuth } from "./AuthContext";
import { supabase } from "./lib/supabase";
const ImageLab = lazy(() => import("./ImageLab"));

type Feature = {
  title: string;
  description: string;
  icon: typeof Music2;
  label: string;
  tone: string;
};

const features: Feature[] = [
  { title: "AI Music Studio", description: "Turn a simple idea into your next sound.", icon: WandSparkles, label: "CREATE", tone: "violet" },
  { title: "Audio workshop", description: "Record vocals, layer tracks and polish audio.", icon: AudioLines, label: "RECORD", tone: "pink" },
  { title: "Video editor", description: "Build stories from clips, scenes and moments.", icon: Video, label: "EDIT", tone: "blue" },
  { title: "Image lab", description: "Design covers, posters and standout visuals.", icon: Image, label: "DESIGN", tone: "orange" },
  { title: "Game zone", description: "Take a break and discover something fun.", icon: Gamepad2, label: "PLAY", tone: "green" },
  { title: "Live & news", description: "Catch headlines, streams and what's happening.", icon: Radio, label: "WATCH", tone: "cyan" },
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
  const [activeNav, setActiveNav] = useState("Home");
  const [expandedGroups, setExpandedGroups] = useState<string[]>(["EXPLORE"]);
  const [search, setSearch] = useState("");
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
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [selectedTheme, setSelectedTheme] = useState(() => window.localStorage.getItem("mediapark:theme") || "auto");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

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

  if (authLoading) return <div className="auth-loading">Preparing your MediaPark workspace…</div>;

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
    const protectedFeatures = ["Video studio", "Audio studio", "AI music", "Image lab", "Games", "Messages", "Saved", "Settings", "Discover", "Profile"];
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

  const studioMode = activeNav === "Video studio" || activeNav === "Audio studio";

  const openStudio = (name: "Video studio" | "Audio studio") => {
    setActiveNav(name);
    setExpandedGroups((current) => (current.includes("CREATE") ? current : [...current, "CREATE"]));
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  };

  const navGroups = [
    { label: "EXPLORE", items: [
      { name: "Home", icon: Compass }, { name: "Discover", icon: TrendingUp }, { name: "Videos", icon: MonitorPlay }, { name: "Music", icon: Headphones }, { name: "Live news", icon: Newspaper },
    ]},
    { label: "CREATE", items: [
      { name: "AI music", icon: Sparkles }, { name: "Audio studio", icon: Mic2 }, { name: "Video studio", icon: Video }, { name: "Image lab", icon: Image },
    ]},
    { label: "YOUR SPACE", items: [
      { name: "Profile", icon: UserCircle }, { name: "Messages", icon: MessageCircle }, { name: "Saved", icon: Bookmark }, { name: "Games", icon: Gamepad2 }, { name: "Settings", icon: Settings2 },
    ]},
  ];

  const visibleFeedItems = feedItems.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || (item.title + " " + item.name + " " + item.handle + " " + item.kind).toLowerCase().includes(query);
    const matchesSection =
      activeNav === "Videos" ? item.kind === "VIDEO" :
      activeNav === "Music" ? item.kind === "AUDIO" :
      activeNav === "Live news" ? item.kind === "NEWS" :
      activeNav === "Saved" ? saved.includes(item.name) :
      true;
    return matchesSearch && matchesSection;
  });

  const visibleFeatures = features.filter(({ title, description }) => {
    const query = search.trim().toLowerCase();
    return !query || (title + " " + description).toLowerCase().includes(query);
  });

  const sidebar = (
    <aside className="sidebar">
      <a className="brand" href="#top" onClick={() => setActiveNav("Home")}>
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
                <button className={"nav-item " + (activeNav === name ? "active" : "")} aria-current={activeNav === name ? "page" : undefined} key={name} onClick={() => { handleNavigation(name); if (!["Home", "Discover", "Videos", "Music", "Live news", "Saved", "Video studio", "Audio studio"].includes(name)) showNotice(name); }}>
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
    <div className={"app-shell" + (studioMode ? " studio-active" : "")} id="top">
      {!isOnline && <div className="offline-status" role="status"><span className="offline-status-dot" /> You’re offline. MediaPark is showing its cached app; sign-in, cloud projects and online media need a connection.</div>}
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      {!studioMode && sidebar}
      <main className={"main-area" + (studioMode ? " studio-mode" : "")}>
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20} /> : <Menu size={20} />}</button>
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



          {activeNav === "Profile" ? (
            <Suspense fallback={<div className="auth-loading">Opening your profile…</div>}><ProfilePage /></Suspense>
          ) : activeNav === "Video studio" ? (
            <Suspense fallback={<div className="auth-loading">Opening Video Studio…</div>}><VideoStudio /></Suspense>
          ) : activeNav === "Audio studio" ? (
            <Suspense fallback={<div className="auth-loading">Opening Audio Studio…</div>}><AudioStudio /></Suspense>
          ) : activeNav === "Image lab" ? (
            <Suspense fallback={<div className="auth-loading">Opening Image Lab…</div>}><ImageLab /></Suspense>
          ) : (<>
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


          <section className="welcome-row">
            <div><div className="date-label"><span className="live-dot" /> YOUR WORLD, ALL IN ONE PLACE</div><h1>Make room for <span>your next big thing.</span></h1><p>Create something new, find your next favorite, or catch up with your world.</p></div>
            <div className="welcome-side"><span className="welcome-wildlife" aria-label="Park wildlife">🦁 <span>🐘</span> 🦒</span><button className="secondary-button welcome-action" onClick={() => requestFeature("Video studio")}><Plus size={17} /> Quick create</button></div>
          </section>

          <section className="hero-panel">
            <div className="hero-copy">
              <div className="hero-pill"><Sparkles size={14} /> INTRODUCING YOUR CREATIVE SPACE</div>
              <h2>Your imagination.<br /><span>No limits.</span></h2>
              <p>From the first beat to the final frame, bring your ideas to life with tools made for curious minds.</p>
              <div className="hero-actions"><button className="primary-button" onClick={() => requestFeature("AI music")}><WandSparkles size={17} /> Start creating <ChevronRight size={17} /></button><button className="text-button" onClick={() => showNotice("Studio tour")}>Take a tour <Play size={14} fill="currentColor" /></button></div>
              <div className="hero-foot"><span><span className="mini-avatar mini-one">N</span><span className="mini-avatar mini-two">K</span><span className="mini-avatar mini-three">A</span></span><small>Made for makers, listeners & storytellers</small></div>
            </div>
            <div className="hero-art" aria-label="Forest-inspired creative artwork with wildlife">
              <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-glow" />
              <div className="art-label"><span className="equalizer"><i /><i /><i /><i /></span> FOREST CREATIVE STUDIO <span className="art-live">● READY</span></div>
              <div className="art-disc"><div className="disc-core"><AudioLines size={42} /></div></div>
              <div className="sound-wave">{Array.from({ length: 37 }, (_, i) => <i key={i} style={{ "--bar-height": (18 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.17)) * 76) + "px", "--bar-delay": (i * 0.035) + "s" } as CSSProperties & { "--bar-height": string; "--bar-delay": string }} />)}</div>
              <div className="animal-strip" aria-label="Park wildlife: lion, elephant, giraffe, zebra, gorilla, rhino, hippo, buffalo, antelope, crocodile, monkey, parrot, flamingo, butterfly and birds">🌿 🦁 🐘 🦒 🦓 🦍 🦏 🦛 🐃 🦌 🐊 🐒 🦜 🦩 🦋 🐦</div>
              <div className="floating-card floating-top"><span className="float-icon purple"><Music2 size={17} /></span><span><b>Find your sound</b><small>AI Music Studio</small></span><ChevronRight size={15} /></div>
              <div className="floating-card floating-bottom"><span className="float-icon peach"><Video size={17} /></span><span><b>Tell your story</b><small>Creator tools</small></span><span className="float-play"><Play size={12} fill="currentColor" /></span></div>
            </div>
          </section>

          <section className="section-block">
            <div className="section-heading"><div><div className="overline">YOUR TOOLKIT</div><h2>What are we making today?</h2><p>A whole creative universe, one place to start.</p></div><button className="subtle-link" onClick={() => showNotice("All tools")}>Explore all tools <ChevronRight size={16} /></button></div>
            <div className="feature-grid">{visibleFeatures.map(({ title, description, icon: Icon, label, tone }) => <button className="feature-card" key={title} onClick={() => title === "AI Music Studio" ? (session ? setMusicStudioOpen(true) : requestFeature("AI music")) : title === "Video editor" ? (session ? openStudio("Video studio") : requestFeature("Video studio")) : title === "Audio workshop" ? (session ? openStudio("Audio studio") : requestFeature("Audio studio")) : title === "Image lab" || title === "Game zone" ? requestFeature(title === "Image lab" ? "Image lab" : "Games") : showNotice(title)}><div className="feature-card-top"><span className="feature-wildlife" aria-hidden="true">{title === "AI Music Studio" ? "🦜" : title === "Audio workshop" ? "🐒" : title === "Video editor" ? "🦓" : title === "Image lab" ? "🦋" : title === "Game zone" ? "🐸" : "🦩"}</span><span className={"feature-icon " + tone}><Icon size={21} /></span><span className={"feature-label " + tone}>{label}</span></div><h3>{title}</h3><p>{description}</p><span className="feature-link">Open workspace <ChevronRight size={15} /></span></button>)}{visibleFeatures.length === 0 && <div className="empty-state">No tools match “{search}”. Try another search.</div>}</div>
          </section>

          <section className="section-block discover-section">
            <div className="section-heading"><div><div className="overline">THE COMMUNITY</div><h2>There's a world to discover.</h2><p>Fresh videos, new sounds and stories worth your time.</p></div><button className="subtle-link" onClick={() => setActiveNav("Discover")}>Open discover feed <ChevronRight size={16} /></button></div>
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
      </main>
    </div>
  );
}

export default App;
