import { useState, type FormEvent } from "react";
import { AudioLines, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles, ShieldCheck, CirclePlay, Music2, Leaf, KeyRound, UserRound } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./auth.css";

const MEDIAPARK_SITE_URL = "https://mediapark.onrender.com";
const GAHI_CHANNEL_URL = "https://www.youtube.com/@muzikirwanda1";
const featuredVideos = [
  { id: "FPMZTJ8KJwk", title: "GAHI Family Music · Featured" },
  { id: "ImfKncq5MdQ", title: "GAHI Family Music · Music video" },
  { id: "MgA9JKlC9-k", title: "GAHI Family Music · Watch more" },
];

export default function AuthScreen({ onCancel }: { onCancel: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetMode, setResetMode] = useState(false);
  const clearFeedback = () => { setMessage(""); setError(""); };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    clearFeedback();
    try {
      if (resetMode) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: MEDIAPARK_SITE_URL });
        if (resetError) throw resetError;
        setMessage("If an account exists for this email, a password reset link is on its way.");
      } else if (mode === "signup") {
        const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");
        if (password !== confirmPassword) throw new Error("Your passwords do not match. Please enter them again.");
        if (!/^[a-z0-9_.-]{3,24}$/.test(cleanUsername)) {
          throw new Error("Choose a username with 3–24 letters, numbers, dots, underscores or hyphens.");
        }
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: cleanUsername, full_name: cleanUsername },
            emailRedirectTo: MEDIAPARK_SITE_URL,
          },
        });
        if (authError) throw authError;
        if (data.session && data.user) {
          const { error: profileError } = await supabase.from("profiles").upsert({
            id: data.user.id,
            username: cleanUsername,
            full_name: cleanUsername,
            bio: "",
            updated_at: new Date().toISOString(),
          });
          if (profileError) {
            console.error("MediaPark account created; profile setup needs completion:", profileError.message);
            setMessage("Your account is ready. You can enter MediaPark and finish setting up your profile.");
          } else {
            setMessage("Your account is ready. Welcome to MediaPark!");
          }
        } else {
          setMessage("Your account request was received, but email confirmation is still enabled in the MediaPark Supabase project. The project setting must be switched off before users can enter immediately.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause ? String((cause as { code?: unknown }).code ?? "") : "";
      if (code === "23505") {
        setError("That username is already taken. Please choose another username and try again.");
      } else {
        setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return <main className="auth-page">
    <section className="auth-showcase">
      <a className="auth-brand" href="/" onClick={(event) => { event.preventDefault(); onCancel(); }} aria-label="MediaPark public home">
        <span className="auth-brand-mark"><AudioLines size={23}/><i>🦋</i></span><span>media<span>park</span></span>
      </a>
      <div className="auth-showcase-copy">
        <div className="auth-eyebrow"><Sparkles size={14}/> YOUR CREATIVE UNIVERSE</div>
        <h1>Your next big thing <span>starts here.</span></h1>
        <p>One beautiful space for your videos, music, ideas and creative projects.</p>
        <div className="auth-value-points"><span><CirclePlay size={16}/> Create with pro-level tools</span><span><Music2 size={16}/> Make music and tell your story</span><span><ShieldCheck size={16}/> Keep your creative space yours</span></div>
        <div className="auth-animal-line" aria-hidden="true">🌿 🦁 🐘 🦒 🦓 🦋</div>
      </div>
      <section className="auth-gahi" aria-label="GAHI Family Music on YouTube">
        <div className="auth-gahi-heading"><div><span className="auth-gahi-kicker"><Music2 size={13}/> FEATURED CREATOR</span><h2>GAHI Family Music</h2><p>Feel the sound. Discover the family.</p></div><a href={GAHI_CHANNEL_URL} target="_blank" rel="noreferrer" aria-label="Open GAHI Family Music on YouTube"><CirclePlay size={25}/></a></div>
        <div className="auth-gahi-thumbs">{featuredVideos.map(video => <a className="auth-gahi-thumb" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer" key={video.id}><img src={`https://img.youtube.com/vi/${video.id}/hqdefault.jpg`} alt={video.title} loading="lazy"/><span><CirclePlay size={19}/></span></a>)}</div>
        <a className="auth-gahi-link" href={GAHI_CHANNEL_URL} target="_blank" rel="noreferrer">Visit the YouTube channel <ArrowRight size={14}/></a>
      </section>
      <div className="auth-showcase-foot"><Leaf size={14}/> Create. Explore. Share your world.</div>
    </section>
    <section className="auth-form-side"><div className="auth-form-card">
      <div className="auth-form-kicker"><span className="auth-kicker-dot"/> WELCOME TO MEDIAPARK</div>
      <h2>{resetMode ? "Reset your password" : mode === "signin" ? "Welcome back." : "Create your account."}</h2>
      <p className="auth-subtitle">{resetMode ? "We’ll send a secure reset link to your email address." : mode === "signin" ? "Your creative workspace is ready when you are." : "Choose your username and create your account in a few simple steps."}</p>
      {!resetMode && <div className="auth-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "selected" : ""} onClick={() => { setMode("signin"); clearFeedback(); }}>Sign in</button><button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); clearFeedback(); }}>Create account</button></div>}
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && !resetMode && <>
          <label htmlFor="auth-username">Choose a username</label>
          <div className="auth-input-wrap"><UserRound size={18}/><input id="auth-username" type="text" autoComplete="username" placeholder="yourname" value={username} onChange={event => setUsername(event.target.value)} minLength={3} maxLength={24} pattern="[A-Za-z0-9_.-]{3,24}" title="Use 3–24 letters, numbers, dots, underscores or hyphens." required/></div>
          <p className="auth-password-hint"><KeyRound size={13}/> 3–24 characters: letters, numbers, dots, underscores or hyphens.</p>
        </>}
        <label htmlFor="auth-email">Email address</label><div className="auth-input-wrap"><Mail size={18}/><input id="auth-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} required/></div>
        {!resetMode && <><div className="auth-label-row"><label htmlFor="auth-password">Password</label>{mode === "signin" && <button type="button" onClick={() => { setResetMode(true); clearFeedback(); }}>Forgot password?</button>}</div><div className="auth-input-wrap"><LockKeyhole size={18}/><input id="auth-password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder={mode === "signup" ? "Create a secure password" : "Enter your password"} minLength={mode === "signup" ? 8 : undefined} value={password} onChange={event => setPassword(event.target.value)} required/><button type="button" className="auth-show-password" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{mode === "signup" && <><p className="auth-password-hint"><KeyRound size={13}/> Use at least 8 characters. Avoid reusing passwords from other sites.</p><label htmlFor="auth-confirm-password">Confirm password</label><div className="auth-input-wrap"><LockKeyhole size={18}/><input id="auth-confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Enter your password again" minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required/></div></>}</>}
        {error && <div className="auth-feedback error" role="alert">{error}</div>}{message && <div className="auth-feedback success" role="status">{message}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : resetMode ? "Send reset link" : mode === "signin" ? "Enter MediaPark" : "Create my account"} <ArrowRight size={18}/></button>
      </form>
      {resetMode && <button className="auth-back-link" type="button" onClick={() => { setResetMode(false); clearFeedback(); }}>← Back to sign in</button>}
      <button type="button" className="auth-back-home" onClick={onCancel}>← Explore public MediaPark</button>
      <div className="auth-security-note"><ShieldCheck size={15}/> Secure sign-in · Your projects stay connected to your account</div>
      <p className="auth-public-note">By continuing, you agree to use MediaPark respectfully and keep your account details private.</p>
    </div></section>
  </main>;
}
