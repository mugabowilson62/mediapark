import { useMemo, useState } from "react";
import { AudioLines, ChevronDown, CircleHelp, Drum, Headphones, Mic2, Music2, Piano, Sparkles, WandSparkles } from "lucide-react";
import AudioStudio from "./AudioStudio";
import "./ai-music-studio.css";

const genres = ["Afrobeats", "Amapiano", "Hip-hop", "R&B", "Gospel", "Electronic", "Acoustic"];
const moods = ["Upbeat", "Chill", "Hopeful", "Dreamy", "Cinematic", "Energetic"];
const instruments = [{name:"Drums",icon:Drum},{name:"Keys",icon:Piano},{name:"Vocals",icon:Mic2},{name:"Sound",icon:Headphones}];

export default function AIMusicStudio() {
  const [title,setTitle]=useState("New music idea");
  const [brief,setBrief]=useState("");
  const [genre,setGenre]=useState("Afrobeats");
  const [mood,setMood]=useState("Upbeat");
  const [tempo,setTempo]=useState(104);
  const [key,setKey]=useState("C major");
  const [prepared,setPrepared]=useState(false);
  const summary=useMemo(()=>[genre,mood,tempo+" BPM",key].join(" · "),[genre,mood,tempo,key]);
  return <div className="aim-studio">
    <header className="aim-header">
      <div className="aim-brand"><span><AudioLines size={21}/></span><div><b>AI Music Studio</b><small>Songwriting · Recording · Mixing</small></div></div>
      <div className="aim-project-name"><label htmlFor="aim-title">PROJECT</label><input id="aim-title" value={title} onChange={e=>setTitle(e.target.value)} aria-label="Project title"/></div>
      <div className="aim-header-meta"><span className="aim-live-dot"/> Studio ready <span className="aim-header-divider"/> <span>Autosave in Audio Studio</span></div>
    </header>
    <section className="aim-idea-panel">
      <div className="aim-idea-intro"><div className="aim-kicker"><Sparkles size={14}/> CREATIVE STARTER</div><h1>Shape your next sound.</h1><p>Set a direction for your track, then build it in the multitrack studio below.</p></div>
      <div className="aim-brief">
        <label htmlFor="aim-brief">Describe the song idea</label>
        <textarea id="aim-brief" value={brief} onChange={e=>{setBrief(e.target.value);setPrepared(false)}} placeholder="Example: A warm, uplifting track with bright keys, a steady groove and a memorable chorus…" rows={2}/>
        <div className="aim-brief-bottom"><span>{brief.length}/500 characters</span><button onClick={()=>setPrepared(true)} disabled={!brief.trim()}><WandSparkles size={15}/> Prepare brief</button></div>
      </div>
      <div className="aim-settings">
        <label>GENRE<select value={genre} onChange={e=>{setGenre(e.target.value);setPrepared(false)}}>{genres.map(g=><option key={g}>{g}</option>)}</select></label>
        <label>MOOD<select value={mood} onChange={e=>{setMood(e.target.value);setPrepared(false)}}>{moods.map(m=><option key={m}>{m}</option>)}</select></label>
        <label className="aim-tempo">TEMPO <b>{tempo} <small>BPM</small></b><input type="range" min="60" max="180" value={tempo} onChange={e=>{setTempo(Number(e.target.value));setPrepared(false)}}/></label>
        <label>KEY<select value={key} onChange={e=>{setKey(e.target.value);setPrepared(false)}}>{["C major","D major","E major","F major","G major","A minor","D minor","E minor"].map(k=><option key={k}>{k}</option>)}</select></label>
      </div>
      {prepared && <div className="aim-prepared" role="status"><Sparkles size={15}/><span><b>Creative brief ready</b> {summary}. Use this direction while building your track below.</span></div>}
      <div className="aim-instrument-row"><span>BUILD WITH</span>{instruments.map(({name,icon:Icon})=><span className="aim-instrument" key={name}><Icon size={14}/>{name}</span>)}<span className="aim-hint"><CircleHelp size={13}/> Import your own audio or record in the studio</span></div>
    </section>
    <div className="aim-workspace-heading"><div><span className="aim-kicker"><Music2 size={14}/> MULTITRACK WORKSPACE</span><h2>Arrange and mix</h2></div><span className="aim-workspace-note"><span className="aim-live-dot"/> Audio engine ready</span></div>
    <div className="aim-daw"><AudioStudio/></div>
    <footer className="aim-footer"><span><Sparkles size={14}/> AI-assisted workflow preview</span><span>AI audio generation is not connected yet. Your imported audio, recording and mixing tools work in the studio.</span></footer>
  </div>;
}
