import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, FileText, Image as ImageIcon, MessageCircle, Paperclip, Search, Send, Video, X } from "lucide-react";
import { supabase } from "./lib/supabase";
import { useAuth } from "./AuthContext";
import "./direct-messages.css";

type Profile = { id: string; username: string | null; full_name: string | null; avatar_url: string | null };
type Conversation = { id: string; other: Profile; lastMessage: string; updatedAt: string };
type Message = {
  id: string; conversation_id: string; sender_id: string; body: string; created_at: string;
  attachment_path: string | null; attachment_name: string | null; attachment_mime: string | null;
  attachment_size: number | null; attachmentUrl?: string;
};
type InitialRecipient = { id: string; name: string } | null;

const BUCKET = "direct-message-attachments";
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const prettySize = (bytes: number) => bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
const profileName = (profile: Profile) => profile.full_name?.trim() || profile.username || "MediaPark member";

export default function DirectMessages({ initialRecipient, onClearRecipient }: { initialRecipient: InitialRecipient; onClearRecipient: () => void }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileThread, setMobileThread] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const { data: mine, error: mineError } = await supabase.from("direct_conversation_members").select("conversation_id").eq("user_id", userId);
    if (mineError) { setError("Your inbox could not be loaded. Please refresh."); setLoading(false); return; }
    const ids = (mine ?? []).map((row) => row.conversation_id as string);
    if (!ids.length) { setConversations([]); setLoading(false); return; }
    const [{ data: members }, { data: messageRows }] = await Promise.all([
      supabase.from("direct_conversation_members").select("conversation_id,user_id").in("conversation_id", ids).neq("user_id", userId),
      supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(150),
    ]);
    const otherIds = [...new Set((members ?? []).map((row) => row.user_id as string))];
    if (!otherIds.length) { setConversations([]); setLoading(false); return; }
    const { data: people } = await supabase.from("profiles").select("id,username,full_name,avatar_url").in("id", otherIds);
    const peopleMap = new Map(((people ?? []) as Profile[]).map((person) => [person.id, person]));
    setProfiles((people ?? []) as Profile[]);
    const latestByConversation = new Map<string, { body: string; created_at: string }>();
    for (const message of messageRows ?? []) if (!latestByConversation.has(message.conversation_id)) latestByConversation.set(message.conversation_id, message);
    const next = (members ?? []).flatMap((member) => {
      const other = peopleMap.get(member.user_id as string);
      if (!other) return [];
      const latest = latestByConversation.get(member.conversation_id as string);
      return [{ id: member.conversation_id as string, other, lastMessage: latest?.body || "Start a conversation", updatedAt: latest?.created_at || "" }];
    }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    setConversations(next);
    setLoading(false);
    setError("");
  }, [userId]);

  const loadMessages = useCallback(async (conversationId: string) => {
    const { data, error: queryError } = await supabase.from("direct_messages")
      .select("id,conversation_id,sender_id,body,created_at,attachment_path,attachment_name,attachment_mime,attachment_size")
      .eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(300);
    if (queryError) { setError("Messages could not be loaded. Please try again."); return; }
    const rows = (data ?? []) as Message[];
    const withUrls = await Promise.all(rows.map(async (message) => {
      if (!message.attachment_path) return message;
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(message.attachment_path, 3600);
      return { ...message, attachmentUrl: signed?.signedUrl };
    }));
    setMessages(withUrls);
  }, []);

  useEffect(() => { void loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    void loadMessages(activeId);
    const channel = supabase.channel("direct-messages-" + activeId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages", filter: "conversation_id=eq." + activeId }, () => {
        void loadMessages(activeId);
        void loadConversations();
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeId, loadMessages, loadConversations]);

  const startConversation = useCallback(async (recipient: InitialRecipient) => {
    if (!recipient || !userId || recipient.id === userId) return;
    const { data: myRows } = await supabase.from("direct_conversation_members").select("conversation_id").eq("user_id", userId);
    const ids = (myRows ?? []).map((row) => row.conversation_id as string);
    if (ids.length) {
      const { data: matching } = await supabase.from("direct_conversation_members").select("conversation_id").eq("user_id", recipient.id).in("conversation_id", ids).limit(1);
      if (matching?.[0]) {
        setActiveId(matching[0].conversation_id);
        setMobileThread(true);
        onClearRecipient();
        return;
      }
    }
    const { data: conversation, error: createError } = await supabase.from("direct_conversations").insert({ created_by: userId }).select("id").single();
    if (createError || !conversation) { setError("A new conversation could not be started."); return; }
    const { error: memberError } = await supabase.from("direct_conversation_members").insert([
      { conversation_id: conversation.id, user_id: userId },
      { conversation_id: conversation.id, user_id: recipient.id },
    ]);
    if (memberError) { setError("The conversation could not be prepared. Please try again."); return; }
    setActiveId(conversation.id);
    setMobileThread(true);
    onClearRecipient();
    await loadConversations();
  }, [userId, onClearRecipient, loadConversations]);

  useEffect(() => { if (initialRecipient) void startConversation(initialRecipient); }, [initialRecipient, startConversation]);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const visibleConversations = useMemo(() => conversations.filter((conversation) => profileName(conversation.other).toLowerCase().includes(search.toLowerCase()) || (conversation.other.username ?? "").toLowerCase().includes(search.toLowerCase())), [conversations, search]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeId || !userId || busy || (!draft.trim() && !file)) return;
    setBusy(true); setError("");
    let attachment: Record<string, string | number> = {};
    if (file) {
      if (file.size > MAX_FILE_SIZE) { setError("This file is larger than 50 MB. The current MediaPark storage limit is 50 MB per attachment."); setBusy(false); return; }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
      const path = activeId + "/" + userId + "/" + Date.now() + "-" + safeName;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", cacheControl: "3600", upsert: false });
      if (uploadError) { setError("Attachment upload failed: " + uploadError.message); setBusy(false); return; }
      attachment = { attachment_path: path, attachment_name: file.name, attachment_mime: file.type || "application/octet-stream", attachment_size: file.size };
    }
    const { error: insertError } = await supabase.from("direct_messages").insert({
      conversation_id: activeId, sender_id: userId, body: draft.trim(), ...attachment,
    });
    if (insertError) setError("Your message could not be sent. Please try again.");
    else { setDraft(""); setFile(null); await loadMessages(activeId); await loadConversations(); }
    setBusy(false);
  };

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!selected) return;
    if (selected.size > MAX_FILE_SIZE) { setError("Choose a file up to 50 MB. Larger uploads need a higher storage plan."); return; }
    setFile(selected); setError("");
  };

  const renderAttachment = (message: Message) => {
    if (!message.attachment_path || !message.attachmentUrl) return null;
    if (message.attachment_mime?.startsWith("video/")) return <video className="dm-attachment-video" src={message.attachmentUrl} controls preload="metadata" />;
    if (message.attachment_mime?.startsWith("image/")) return <a href={message.attachmentUrl} target="_blank" rel="noreferrer"><img className="dm-attachment-image" src={message.attachmentUrl} alt={message.attachment_name || "Shared image"} loading="lazy" /></a>;
    return <a className="dm-file-link" href={message.attachmentUrl} target="_blank" rel="noreferrer"><FileText size={18} /><span>{message.attachment_name}</span><small>{prettySize(message.attachment_size || 0)}</small></a>;
  };

  return (
    <section className={"dm-page " + (mobileThread ? "dm-mobile-thread" : "")}>
      <header className="dm-heading"><div><span className="overline">MEDIAPARK CONNECT</span><h1>Messages</h1><p>Private conversations with people in your MediaPark community.</p></div><span className="dm-secure-label">PRIVATE · SIGNED IN</span></header>
      {error && <div className="dm-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15}/></button></div>}
      <div className="dm-layout">
        <aside className="dm-inbox">
          <div className="dm-inbox-title"><h2>Chats</h2><span>{conversations.length}</span></div>
          <label className="dm-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations"/></label>
          {loading ? <p className="dm-empty">Loading your chats…</p> : visibleConversations.length ? visibleConversations.map((conversation) => <button key={conversation.id} className={"dm-chat-row " + (activeId === conversation.id ? "active" : "")} onClick={() => { setActiveId(conversation.id); setMobileThread(true); }}>
            <span className="dm-avatar">{conversation.other.avatar_url ? <img src={conversation.other.avatar_url} alt=""/> : profileName(conversation.other).slice(0,1).toUpperCase()}</span><span className="dm-chat-meta"><b>{profileName(conversation.other)}</b><small>{conversation.lastMessage}</small></span>
          </button>) : <p className="dm-empty">No chats yet. Find a friend in the Community page and tap Message.</p>}
        </aside>
        <section className="dm-thread">
          {activeConversation ? <>
            <header className="dm-thread-header"><button className="dm-back" onClick={() => setMobileThread(false)} aria-label="Back to chats"><ArrowLeft size={18}/></button><span className="dm-avatar">{activeConversation.other.avatar_url ? <img src={activeConversation.other.avatar_url} alt=""/> : profileName(activeConversation.other).slice(0,1).toUpperCase()}</span><div><b>{profileName(activeConversation.other)}</b><small>{activeConversation.other.username ? "@" + activeConversation.other.username : "MediaPark member"}</small></div></header>
            <div className="dm-message-list">{messages.length ? messages.map((message) => <article key={message.id} className={"dm-message " + (message.sender_id === userId ? "mine" : "")}>
              {message.body && <p>{message.body}</p>}{renderAttachment(message)}<time>{new Date(message.created_at).toLocaleString()}</time>
            </article>) : <div className="dm-empty dm-thread-empty"><MessageCircle size={28}/><b>Say hello!</b><span>Your messages and attachments will appear here.</span></div>}</div>
            <form className="dm-composer" onSubmit={(event) => { void sendMessage(event); }}>
              {file && <div className="dm-file-preview"><Paperclip size={15}/><span>{file.name} · {prettySize(file.size)}</span><button type="button" onClick={() => setFile(null)} aria-label="Remove attachment"><X size={15}/></button></div>}
              <div className="dm-compose-row"><label className="dm-attach-button" title="Attach a photo, video or file"><Paperclip size={19}/><input type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.txt" onChange={chooseFile}/></label><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} rows={1} placeholder="Write a message…" aria-label="Message text"/><button className="dm-send-button" type="submit" disabled={busy || (!draft.trim() && !file)}>{busy ? "Sending…" : <><Send size={17}/> Send</>}</button></div>
              <small className="dm-upload-note"><Video size={13}/> Photos, videos and documents · up to 50 MB per file</small>
            </form>
          </> : <div className="dm-thread-placeholder"><MessageCircle size={38}/><h2>Your conversations</h2><p>Choose a chat, or visit Find Friends to start a private conversation.</p></div>}
        </section>
      </div>
    </section>
  );
}
