import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "./AuthContext";
import { supabase } from "./lib/supabase";
import AdminDashboard from "./AdminDashboard";
import "./auth.css";

export default function AdminGate() {
  const { session, loading, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = session?.user.app_metadata?.role === "admin";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
      // The dashboard is rendered only when Supabase supplies the server-managed admin role.
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Admin sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="auth-page"><div className="auth-form-card">Checking secure admin session…</div></main>;

  if (isAdmin) return (
    <main style={{ minHeight: "100dvh", background: "#071b13", padding: "clamp(12px,3vw,32px)" }}>
      <header style={{ maxWidth: 1500, margin: "0 auto 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><ShieldCheck/><strong>MEDIAPARK · PRIVATE ADMIN</strong></div>
        <button onClick={() => void signOut()} style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #527363", borderRadius: 12, padding: "10px 14px", background: "#123326", color: "#fff", cursor: "pointer" }}><LogOut size={16}/> Sign out</button>
      </header>
      <div style={{ maxWidth: 1500, margin: "0 auto" }}><AdminDashboard/></div>
    </main>
  );

  if (session && !isAdmin) return (
    <main className="auth-page"><section className="auth-form-side"><div className="auth-form-card">
      <div className="auth-form-kicker"><ShieldCheck size={16}/> PRIVATE ADMIN AREA</div>
      <h2>Admin access denied</h2>
      <p className="auth-subtitle">This signed-in account does not have the server-assigned admin role. Ordinary MediaPark accounts cannot open the admin dashboard.</p>
      <button className="auth-submit" type="button" onClick={() => void signOut()}>Sign out <LogOut size={17}/></button>
    </div></section></main>
  );

  return <main className="auth-page">
    <section className="auth-showcase">
      <div className="auth-brand"><span className="auth-brand-mark"><ShieldCheck size={23}/></span><span>media<span>park</span></span></div>
      <div className="auth-showcase-copy"><div className="auth-eyebrow"><LockKeyhole size={14}/> RESTRICTED ACCESS</div><h1>Admin <span>control room.</span></h1><p>Sign in with the account that has been granted the MediaPark admin role.</p><div className="auth-value-points"><span><ShieldCheck size={16}/> Server-verified administrator access</span><span><LockKeyhole size={16}/> Private member and access controls</span></div></div>
    </section>
    <section className="auth-form-side"><div className="auth-form-card">
      <div className="auth-form-kicker"><span className="auth-kicker-dot"/> MEDIAPARK ADMINISTRATOR</div>
      <h2>Admin sign in.</h2><p className="auth-subtitle">This entrance opens only the private admin dashboard.</p>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="admin-email">Admin email</label><div className="auth-input-wrap"><Mail size={18}/><input id="admin-email" type="email" autoComplete="username" placeholder="Admin email address" value={email} onChange={event => setEmail(event.target.value)} required/></div>
        <label htmlFor="admin-password">Password</label><div className="auth-input-wrap"><LockKeyhole size={18}/><input id="admin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Admin password" value={password} onChange={event => setPassword(event.target.value)} required/><button type="button" className="auth-show-password" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>
        {error && <div className="auth-feedback error" role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Verifying admin…" : "Open admin dashboard"} <ArrowRight size={18}/></button>
      </form>
      <p className="auth-security-note"><ShieldCheck size={15}/> No public registration on this page. Admin role is checked from Supabase user metadata.</p>
    </div></section>
  </main>;
}
