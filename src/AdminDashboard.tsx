import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, ShieldCheck, Users, Crown, Download, Flag, LockKeyhole, Unlock, CheckCircle2, Trash2 } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./admin-dashboard.css";

type Member = { id:string; email?:string; created_at:string; email_confirmed:boolean; banned_until:string|null; pro_approved:boolean; suspended:boolean; suspension_reason:string|null; exports:{total:number;video:number;audio:number;image:number;other:number} };
type PaymentRequest = { id: string; created_at: string; sender_name: string; email?: string | null };
type Report = { id:string; reason:string; details:string|null; created_at:string; target:{type:"post"|"comment";body:string;author_id:string}|null };
type Overview = { members:Member[]; reports:Report[]; payment_requests:PaymentRequest[] };

export default function AdminDashboard() {
 const [data,setData]=useState<Overview>({members:[],reports:[],payment_requests:[]});
 const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(""); const [error,setError]=useState(""); const [query,setQuery]=useState("");
 const call=useCallback(async(action:string,values:Record<string,unknown>={})=>{
  const {data:result,error:invokeError}=await supabase.functions.invoke("mediapark-admin",{body:{action,...values}});
  if(invokeError) throw invokeError;
  if(result?.error) throw new Error(result.error);
  return result;
 },[]);
 const refresh=useCallback(async()=>{setLoading(true);setError("");try{const result=await call("overview");setData(result as Overview);}catch(e){setError(e instanceof Error?e.message:"Admin data could not be loaded.");}finally{setLoading(false);}},[call]);
 useEffect(()=>{void refresh();},[refresh]);
 const update=async(key:string,action:string,values:Record<string,unknown>)=>{setBusy(key);setError("");try{await call(action,values);await refresh();}catch(e){setError(e instanceof Error?e.message:"The change could not be saved.");}finally{setBusy("");}};
 const members=useMemo(()=>data.members.filter(m=>(m.email??"").toLowerCase().includes(query.toLowerCase())),[data.members,query]);
 const proCount=data.members.filter(m=>m.pro_approved).length;
 const suspendedCount=data.members.filter(m=>m.suspended||Boolean(m.banned_until)).length;
 const exportCount=data.members.reduce((n,m)=>n+m.exports.total,0);
 return <section className="admin-page">
  <header className="admin-hero"><div><span className="admin-kicker"><ShieldCheck size={15}/> PRIVATE CONTROL ROOM</span><h1>MediaPark Admin</h1><p>Manage member access, review community reports and monitor recorded exports.</p></div><button className="admin-refresh" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={16}/> Refresh</button></header>
  {error&&<div className="admin-error" role="alert">{error}</div>}
  <div className="admin-stats">
   <article><Users/><span>Registered members</span><b>{data.members.length}</b></article>
   <article><Crown/><span>Pro approved</span><b>{proCount}</b></article>
   <article><Download/><span>Recorded exports</span><b>{exportCount}</b></article>
   <article><LockKeyhole/><span>Suspended accounts</span><b>{suspendedCount}</b></article>
  </div>
  <section className="admin-section"><div className="admin-section-head"><div><span>MEMBER ACCESS</span><h2>Registered members</h2></div><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search member email" aria-label="Search member email"/></div>
   {loading?<p className="admin-empty">Loading member records…</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Member</th><th>Account</th><th>Plan</th><th>Exports</th><th>Controls</th></tr></thead><tbody>{members.map(m=><tr key={m.id}><td><b>{m.email||"Email unavailable"}</b><small>Joined {new Date(m.created_at).toLocaleDateString()}</small></td><td><span className={m.email_confirmed?"admin-pill ok":"admin-pill"}>{m.email_confirmed?"Verified":"Unverified"}</span><small>{m.suspended||m.banned_until?"Suspended":"Active"}</small></td><td><span className={m.pro_approved?"admin-pill pro":"admin-pill"}>{m.pro_approved?"Pro":"Free"}</span></td><td><b>{m.exports.total}</b><small>Video {m.exports.video} · Audio {m.exports.audio} · Image {m.exports.image}</small></td><td><div className="admin-actions"><button disabled={busy===m.id} onClick={()=>void update(m.id,"set-pro",{user_id:m.id,approved:!m.pro_approved})}>{m.pro_approved?"Revoke Pro":"Approve Pro"}</button><button className="muted" disabled={busy===m.id} onClick={()=>{const reason=m.suspended?"":window.prompt("Reason for suspension (optional):")??"";if(m.suspended||window.confirm("Suspend this member's MediaPark account?"))void update(m.id,"set-suspension",{user_id:m.id,suspended:!m.suspended,reason});}}>{m.suspended?<><Unlock size={13}/> Restore</>:<><LockKeyhole size={13}/> Suspend</>}</button></div></td></tr>)}</tbody></table>{members.length===0&&<p className="admin-empty">No matching members.</p>}</div>}
  </section>
  <section className="admin-section"><div className="admin-section-head"><div><span>PRO ACCESS</span><h2>Payment requests</h2></div><span className="admin-count">{data.payment_requests.length} awaiting review</span></div>
   {loading?<p className="admin-empty">Loading payment requests…</p>:data.payment_requests.length===0?<p className="admin-empty">No pending payment requests.</p>:<div className="admin-reports">{data.payment_requests.map(p=><article className="admin-report" key={p.id}><div className="admin-report-top"><span><Crown size={14}/> Pro payment request</span><small>{new Date(p.created_at).toLocaleString()}</small></div><p><b>Sender name:</b> {p.sender_name}</p><p><b>MediaPark account:</b> {p.email??"Email unavailable"}</p><div className="admin-actions"><button disabled={busy===p.id} onClick={()=>void update(p.id,"payment-decision",{request_id:p.id,decision:"approved"})}><CheckCircle2 size={13}/> Confirm payment & approve Pro</button><button className="muted" disabled={busy===p.id} onClick={()=>{if(window.confirm("Reject this payment request?"))void update(p.id,"payment-decision",{request_id:p.id,decision:"rejected"});}}>Reject request</button></div></article>)}</div>}
  </section>
  <section className="admin-section"><div className="admin-section-head"><div><span>COMMUNITY SAFETY</span><h2>Open reports</h2></div><span className="admin-count">{data.reports.length} awaiting review</span></div>
   {loading?<p className="admin-empty">Loading reports…</p>:data.reports.length===0?<p className="admin-empty">No open community reports.</p>:<div className="admin-reports">{data.reports.map(r=><article className="admin-report" key={r.id}><div className="admin-report-top"><span><Flag size={14}/> {r.reason}</span><small>{new Date(r.created_at).toLocaleString()}</small></div><p>{r.target?.body??"The reported content is no longer available."}</p>{r.details&&<small>Details: {r.details}</small>}<div className="admin-actions"><button disabled={busy===r.id} onClick={()=>void update(r.id,"set-report-status",{report_id:r.id,status:"reviewed"})}><CheckCircle2 size={13}/> Mark reviewed</button><button className="muted" disabled={busy===r.id} onClick={()=>void update(r.id,"set-report-status",{report_id:r.id,status:"resolved"})}>Resolve report</button>{r.target&&<button className="danger" disabled={busy===r.id} onClick={()=>{if(window.confirm("Remove this reported community content? This cannot be undone."))void update(r.id,"remove-reported-content",{report_id:r.id});}}><Trash2 size={13}/> Remove content</button>}</div></article>)}</div>}
  </section>
  <p className="admin-footnote">Security: admin actions are checked by a Supabase Edge Function. Free accounts receive two successful exports across Video Studio, Audio Studio and Image Lab. Pro approvals and payment requests are checked server-side.</p>
 </section>;
}
