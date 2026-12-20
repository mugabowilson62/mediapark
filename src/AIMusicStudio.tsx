import { useMemo, useState } from "react";
import { AudioLines, CircleHelp, Drum, Download, Headphones, Mic2, Music2, Piano, Play, Sparkles, WandSparkles } from "lucide-react";
import AudioStudio from "./AudioStudio";
import "./ai-music-studio.css";

const genres = ["Afrobeats", "Amapiano", "Hip-hop", "R&B", "Gospel", "Electronic", "Acoustic"];
const moods = ["Upbeat", "Chill", "Hopeful", "Dreamy", "Cinematic", "Energetic"];
const instruments = [{name:"Drums",icon:Drum},{name:"Keys",icon:Piano},{name:"Vocals",icon:Mic2},{name:"Sound",icon:Headphones}];
const NOTES: Record<string, number> = { C:0, "C#":1, D:2, "D#":3, E:4, F:5, "F#":6, G:7, "G#":8, A:9, "A#":10, B:11 };

function makeWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels, frames = buffer.length;
  const dataSize = frames * channels * 2;
  const out = new ArrayBuffer(44 + dataSize), view = new DataView(out);
  const write = (offset:number, value:string) => [...value].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));
  write(0,"RIFF"); view.setUint32(4,36+dataSize,true); write(8,"WAVE"); write(12,"fmt ");
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,channels,true);
  view.setUint32(24,buffer.sampleRate,true); view.setUint32(28,buffer.sampleRate*channels*2,true);
  view.setUint16(32,channels*2,true); view.setUint16(34,16,true); write(36,"data"); view.setUint32(40,dataSize,true);
  const arrays = Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
  let p=44;
  for(let i=0;i<frames;i++) for(let ch=0;ch<channels;ch++) {
    const sample=Math.max(-1,Math.min(1,arrays[ch][i]));
    view.setInt16(p,sample<0?sample*32768:sample*32767,true); p+=2;
  }
  return new Blob([out],{type:"audio/wav"});
}

async function generateTrack(bpm:number, keyName:string, genre:string, mood:string): Promise<Blob> {
  const secondsPerBeat=60/bpm, bars=8, duration=bars*4*secondsPerBeat;
  const sampleRate=22050, ctx=new OfflineAudioContext(2,Math.ceil(duration*sampleRate),sampleRate);
  const rootName=keyName.split(" ")[0], root=(NOTES[rootName]??0)+36;
  const scale=keyName.includes("minor")?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const energetic=["Upbeat","Energetic"].includes(mood);
  const kick=(t:number,level=0.8)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(125,t);o.frequency.exponentialRampToValueAtTime(42,t+0.14);g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.2);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+0.21);};
  const tone=(t:number,n:number,len:number,level:number,type:OscillatorType="triangle")=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=440*Math.pow(2,(n-69)/12);g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(level,t+0.015);g.gain.exponentialRampToValueAtTime(0.001,t+len);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+len+0.02);};
  const noise=(t:number,len:number,level:number,highpass:number)=>{const frames=Math.ceil(sampleRate*len),b=ctx.createBuffer(1,frames,sampleRate),a=b.getChannelData(0);for(let i=0;i<frames;i++)a[i]=Math.random()*2-1;const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=b;f.type="highpass";f.frequency.value=highpass;g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(0.001,t+len);src.connect(f).connect(g).connect(ctx.destination);src.start(t);};
  const beat=secondsPerBeat, half=beat/2;
  const house=genre==="Amapiano"||genre==="Electronic";
  for(let bar=0;bar<bars;bar++){
    const base=bar*4*beat;
    for(let step=0;step<8;step++){
      const t=base+step*half;
      if(step===0||step===4||(house&&step===6))kick(t,step===0?0.9:0.65);
      if(step===2||step===6)noise(t,0.12,genre==="Hip-hop"?0.24:0.14,7000);
      if(step%2===1&&energetic)noise(t,0.035,0.055,9000);
    }
    noise(base+beat,0.16,0.16,1100); noise(base+beat*3,0.16,0.16,1100);
    const chordRoot=root+scale[(bar%4===3?4:bar%4)*1];
    const chord=[chordRoot,chordRoot+scale[2],chordRoot+scale[4]];
    chord.forEach(n=>tone(base,n,beat*3.6,0.055,"sine"));
    for(let step=0;step<4;step++){
      const degree=(bar*2+step+(mood==="Dreamy"?2:0))%scale.length;
      tone(base+step*beat,root+12+scale[degree],beat*0.72,0.09,"triangle");
    }
    tone(base,root-12,beat*0.8,0.18,"sawtooth");
    tone(base+beat*2,root-12+scale[4],beat*0.7,0.13,"sawtooth");
  }
  const rendered=await ctx.startRendering();
  return makeWav(rendered);
}

export default function AIMusicStudio() {
  const [title,setTitle]=useState("New music idea");
  const [brief,setBrief]=useState("");
  const [genre,setGenre]=useState("Afrobeats");
  const [mood,setMood]=useState("Upbeat");
  const [tempo,setTempo]=useState(104);
  const [key,setKey]=useState("C major");
  const [prepared,setPrepared]=useState(false);
  const [busy,setBusy]=useState(false);
  const [audioUrl,setAudioUrl]=useState("");
  const [error,setError]=useState("");
  const summary=useMemo(()=>[genre,mood,tempo+" BPM",key].join(" · "),[genre,mood,tempo,key]);
  const build=async()=>{setBusy(true);setError("");try{const blob=await generateTrack(tempo,key,genre,mood);if(audioUrl)URL.revokeObjectURL(audioUrl);setAudioUrl(URL.createObjectURL(blob));}catch(e){setError(e instanceof Error?e.message:"The local generator could not render this track in this browser.");}finally{setBusy(false);}};
  return <div className="aim-studio">
    <header className="aim-header">
      <div className="aim-brand"><span><AudioLines size={21}/></span><div><b>AI Music Studio</b><small>Songwriting · Recording · Mixing</small></div></div>
      <div className="aim-project-name"><label htmlFor="aim-title">PROJECT</label><input id="aim-title" value={title} onChange={e=>setTitle(e.target.value)} aria-label="Project title"/></div>
      <div className="aim-header-meta"><span className="aim-live-dot"/> Local engine ready <span className="aim-header-divider"/> <span>Runs in your browser</span></div>
    </header>
    <section className="aim-idea-panel">
      <div className="aim-idea-intro"><div className="aim-kicker"><Sparkles size={14}/> CREATIVE STARTER</div><h1>Shape your next sound.</h1><p>Build an original instrumental sketch locally, then continue arranging and mixing it below.</p></div>
      <div className="aim-brief">
        <label htmlFor="aim-brief">Describe the song idea</label>
        <textarea id="aim-brief" maxLength={500} value={brief} onChange={e=>{setBrief(e.target.value);setPrepared(false)}} placeholder="Example: A warm, uplifting track with bright keys, a steady groove and a memorable chorus…" rows={2}/>
        <div className="aim-brief-bottom"><span>{brief.length}/500 characters</span><button onClick={()=>setPrepared(true)} disabled={!brief.trim()}><WandSparkles size={15}/> Prepare brief</button></div>
      </div>
      <div className="aim-settings">
        <label>GENRE<select value={genre} onChange={e=>{setGenre(e.target.value);setPrepared(false)}}>{genres.map(g=><option key={g}>{g}</option>)}</select></label>
        <label>MOOD<select value={mood} onChange={e=>{setMood(e.target.value);setPrepared(false)}}>{moods.map(m=><option key={m}>{m}</option>)}</select></label>
        <label className="aim-tempo">TEMPO <b>{tempo} <small>BPM</small></b><input type="range" min="60" max="180" value={tempo} onChange={e=>{setTempo(Number(e.target.value));setPrepared(false)}}/></label>
        <label>KEY<select value={key} onChange={e=>{setKey(e.target.value);setPrepared(false)}}>{["C major","D major","E major","F major","G major","A minor","D minor","E minor"].map(k=><option key={k}>{k}</option>)}</select></label>
      </div>
      {prepared && <div className="aim-prepared" role="status"><Sparkles size={15}/><span><b>Creative brief ready</b> {summary}. Use this direction while building your track below.</span></div>}
      <div className="aim-instrument-row"><span>BUILD WITH</span>{instruments.map(({name,icon:Icon})=><span className="aim-instrument" key={name}><Icon size={14}/>{name}</span>)}<span className="aim-hint"><CircleHelp size={13}/> Generated instrumental can be imported into the multitrack editor</span></div>
      <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:16}}>
        <button onClick={()=>void build()} disabled={busy} className="aim-generate-button"><Sparkles size={16}/>{busy?"Building track…":"Generate instrumental"}</button>
        {audioUrl&&<><audio controls src={audioUrl} style={{maxWidth:"100%",height:38}}/><a href={audioUrl} download={(title.trim()||"mediapark-track")+".wav"} className="aim-generate-button"><Download size={15}/> Download WAV</a></>}
        {error&&<span role="alert">{error}</span>}
      </div>
      <p className="aim-hint" style={{marginTop:8}}>This built-in procedural generator creates an original 8-bar instrumental sketch on your device. It does not use a cloud AI model or generate vocals.</p>
    </section>
    <div className="aim-workspace-heading"><div><span className="aim-kicker"><Music2 size={14}/> MULTITRACK WORKSPACE</span><h2>Arrange and mix</h2></div><span className="aim-workspace-note"><span className="aim-live-dot"/> Audio engine ready</span></div>
    <div className="aim-daw"><AudioStudio/></div>
    <footer className="aim-footer"><span><Sparkles size={14}/> Built-in music sketch generator</span><span>Preview your instrumental, download the WAV, then import it into the multitrack workspace.</span></footer>
  </div>;
}
