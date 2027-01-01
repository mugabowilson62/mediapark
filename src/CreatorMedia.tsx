import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, Image as ImageIcon, LoaderCircle, Newspaper, Plus, Upload, X } from "lucide-react";
import { supabase } from "./lib/supabase";
import { useAuth } from "./AuthContext";
import "./creator-media.css";

type Kind = "audio" | "photo" | "news";
type MediaPost = { id:string; author_id:string; kind:Kind; storage_path:string|null; title:string; caption:string; created_at:string };
type Profile = { id:string; username:string|null; full_name:string|null; avatar_url:string|null };
const BUCKET = "creator-media";
const MAX_FILE = 50 * 1024 * 1024;

export default function CreatorMedia({ kind, searchQuery = "", onRequestSignIn, initialFile, onInitialFileConsumed }: {
  kind:"audio"|"photo"|"news"; searchQuery?:string; onRequestSignIn?:()=>void;
  initialFile?:File|null; onInitialFileConsumed?:()=>void;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [posts,setPosts] = useState<Array<MediaPost & {url:string;creator:Profile|null}>>([]);
  const [loading,setLoading] = useState(true), [error,setError] = useState("");
  const [open,setOpen] = useState(false), [file,setFile] = useState<File|null>(null);
  const [preview,setPreview] = useState(""), [title,setTitle] = useState(""), [caption,setCaption] = useState("");
  const [busy,setBusy] = useState(false), [progress,setProgress] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const load = useCallback(async()=>{
    setLoading(true);setError("");
    const {data,error:queryError}=await supabase.from("creator_media_posts")
      .select("id,author_id,kind,storage_path,title,caption,created_at")
      .eq("kind",kind).order("created_at",{ascending:false}).limit(40);
    if(queryError){setError("Posts could not load. Please refresh and try again.");setPosts([]);setLoading(false);return;}
    const rows=(data??[]) as MediaPost[];
    const authorIds=[...new Set(rows.map(r=>r.author_id))];
    const [profiles,urls]=await Promise.all([
      authorIds.length?supabase.from("profiles").select("id,username,full_name,avatar_url").in("id",authorIds):Promise.resolve({data:[] as Profile[]}),
      Promise.all(rows.map(r=>Promise.resolve({data:{signedUrl:r.storage_path?supabase.storage.from(BUCKET).getPublicUrl(r.storage_path).data.publicUrl:""}})))
    ]);
    const map=new Map(((profiles.data??[]) as Profile[]).map(p=>[p.id,p]));
    setPosts(rows.map((r,i)=>({...r,url:urls[i].data?.signedUrl??"",creator:map.get(r.author_id)??null})).filter(r=>r.kind==="news"||Boolean(r.url)));
    setLoading(false);
  },[kind]);
  useEffect(()=>{void load()},[load]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
  useEffect(()=>{
    if(!initialFile)return;
    setFile(initialFile);setTitle(initialFile.name.replace(/\.[^.]+$/,""));setPreview(URL.createObjectURL(initialFile));setOpen(true);
    onInitialFileConsumed?.();
  },[initialFile,onInitialFileConsumed]);
  const visible=useMemo(()=>{
    const q=searchQuery.trim().toLowerCase();
    return posts.filter(p=>!q||[p.title,p.caption,p.creator?.full_name,p.creator?.username].filter(Boolean).join(" ").toLowerCase().includes(q));
  },[posts,searchQuery]);
  const choose=(next:File|null)=>{
    if(!next)return;
    const valid=kind==="photo"?next.type.startsWith("image/"):next.type.startsWith("audio/");
    if(!valid){setError(kind==="photo"?"Choose an image file.":"Choose an audio file.");return;}
    if(next.size>MAX_FILE){setError("This file is larger than the 50 MB upload limit.");return;}
    if(preview)URL.revokeObjectURL(preview);
    setFile(next);setPreview(URL.createObjectURL(next));if(!title)setTitle(next.name.replace(/\.[^.]+$/,""));setError("");
  };
  const publish=async()=>{
    if(!userId){onRequestSignIn?.();return;}
    if(busy||!title.trim())return;
    setBusy(true);setError("");
    let path:string|null=null,uploaded=false;
    try{
      if(kind!=="news"){
        if(!file)throw new Error("Choose a file from your device first.");
        const ext=file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"")||(kind==="photo"?"png":"mp3");
        path=userId+"/"+crypto.randomUUID()+"."+ext;
        const {error:uploadError}=await supabase.storage.from(BUCKET).upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
        if(uploadError)throw uploadError;
        uploaded=true;setProgress(100);
      }
      const {error:insertError}=await supabase.from("creator_media_posts").insert({
        author_id:userId,kind,storage_path:path,title:title.trim().slice(0,120),caption:caption.trim().slice(0,1800),file_size_bytes:file?.size??0
      });
      if(insertError)throw insertError;
      if(preview)URL.revokeObjectURL(preview);
      setFile(null);setPreview("");setTitle("");setCaption("");setOpen(false);
      await load();
    }catch(e){
      if(uploaded&&path)await supabase.storage.from(BUCKET).remove([path]);
      setError(e instanceof Error?e.message:"Publishing failed. Please try again.");
    }finally{setBusy(false);setProgress(0);}
  };
  const label=kind==="audio"?"audio":kind==="photo"?"photo":"news";
  return <section className="creator-media-page">
    <header className="cm-heading"><div><span>MEDIAPARK CREATOR NETWORK</span><h1>Explore {kind==="audio"?"audio":kind==="photo"?"photos":"news"}</h1><p>{kind==="news"?"Share a public update with the community.":`Discover public ${label} posts from MediaPark creators.`}</p></div>
      <button onClick={()=>{if(!userId){onRequestSignIn?.();return;}setOpen(true)}}><Plus size={17}/> {kind==="news"?"Write news":`Post ${label}`}</button></header>
    {error&&<div className="cm-error" role="alert">{error}<button onClick={()=>setError("")} aria-label="Dismiss"><X size={15}/></button></div>}
    {loading?<div className="cm-empty"><LoaderCircle className="cm-spin"/> Loading public posts…</div>:visible.length===0?<div className="cm-empty"><span>{kind==="audio"?<AudioLines size={30}/>:kind==="photo"?<ImageIcon size={30}/>:<Newspaper size={30}/>}</span><b>No public {label} posts yet</b><p>Be the first creator to share something here.</p><button onClick={()=>{if(!userId){onRequestSignIn?.();return;}setOpen(true)}}>Share {label}</button></div>:
      <div className={kind==="photo"?"cm-photo-grid":"cm-post-list"}>{visible.map(post=><article className="cm-post" key={post.id}>
        {kind==="photo"&&post.url&&<img className="cm-photo" src={post.url} alt={post.title}/>}
        {kind==="audio"&&post.url&&<div className="cm-audio-icon"><AudioLines size={24}/></div>}
        <div className="cm-post-body"><small>{post.creator?.full_name||post.creator?.username||"MediaPark creator"} · {new Date(post.created_at).toLocaleDateString()}</small><h2>{post.title}</h2>{post.caption&&<p>{post.caption}</p>}
          {kind==="audio"&&post.url&&<audio controls preload="none" src={post.url}/>}
          {kind==="news"&&<span className="cm-news-label"><Newspaper size={14}/> PUBLIC NEWS UPDATE</span>}
        </div>
      </article>)}</div>}
    {open&&<div className="cm-backdrop" onClick={()=>!busy&&setOpen(false)}><section className="cm-composer" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
      <header><div><small>SHARE WITH MEDIAPARK</small><h2>{kind==="news"?"Write a news update":`Create a ${label} post`}</h2></div><button onClick={()=>setOpen(false)} disabled={busy} aria-label="Close"><X size={18}/></button></header>
      {kind!=="news"&&<div className="cm-picker" onClick={e=>{if((e.target as HTMLElement).closest("audio,button"))return;input.current?.click()}}><input ref={input} type="file" accept={kind==="photo"?"image/*":"audio/*"} onChange={e=>{choose(e.currentTarget.files?.[0]??null);e.currentTarget.value=""}}/>
        {preview?(kind==="photo"?<img src={preview} alt="Selected upload"/>:<audio src={preview} controls/>):<><Upload size={25}/><b>Choose from your device</b><span>Files from your PC, phone, or exported MediaPark projects.</span><small>Maximum 50 MB</small></>}
        {file&&<span>{file.name}</span>}
      </div>}
      <label>Title<input value={title} maxLength={120} onChange={e=>setTitle(e.target.value)} placeholder={kind==="news"?"News headline":"Give your post a title"}/></label>
      <label>{kind==="news"?"News text / details":"Caption"}<textarea value={caption} maxLength={1800} onChange={e=>setCaption(e.target.value)} placeholder="Add context for your audience…"/></label>
      <p className="cm-public-note">This post will be public and visible to visitors without signing in.</p>
      <button className="cm-publish" disabled={busy||!title.trim()||(kind!=="news"&&!file)} onClick={()=>void publish()}>{busy?<><LoaderCircle className="cm-spin"/> Uploading {progress}%…</>:<><Upload size={17}/> Publish {label}</>}</button>
    </section></div>}
  </section>;
}
