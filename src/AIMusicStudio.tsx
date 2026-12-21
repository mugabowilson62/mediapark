import { useMemo, useState } from "react";
import ExportPaywall from "./ExportPaywall";
import { checkExportAccess, recordSuccessfulExport } from "./lib/exportAccess";
import { AudioLines, CircleHelp, Drum, Download, Headphones, Mic2, Music2, Piano, Sparkles, WandSparkles } from "lucide-react";
import AudioStudio from "./AudioStudio";
import BeatMaker from "./BeatMaker";
import LyricGenerator from "./LyricGenerator";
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

async function generateTrack(bpm:number, keyName:string, genre:string, mood:string, bars:number, swing:number, complexity:number, seed:number): Promise<Blob> {
  const beat=60/bpm, duration=bars*4*beat, sampleRate=22050;
  const ctx=new OfflineAudioContext(2,Math.ceil(duration*sampleRate),sampleRate);
  const root=(NOTES[keyName.split(" ")[0]]??0)+36;
  const minor=keyName.includes("minor");
  const scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const progressions=minor?[[0,3,5,4],[0,5,3,4],[0,6,3,4]]:[[0,4,5,3],[0,5,3,4],[0,3,4,0]];
  const progression=progressions[seed%progressions.length];
  let randomState=(seed+1)*2654435761>>>0;
  const random=()=>{randomState=(1664525*randomState+1013904223)>>>0;return randomState/4294967296;};
  const pan=(node:AudioNode,value:number)=>{const p=ctx.createStereoPanner();p.pan.value=value;node.connect(p).connect(ctx.destination);};
  const kick=(t:number,level=0.8)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(145,t);o.frequency.exponentialRampToValueAtTime(39,t+0.17);g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.24);o.connect(g);pan(g,-0.08);o.start(t);o.stop(t+0.25);};
  const tone=(t:number,n:number,len:number,level:number,type:OscillatorType="triangle",stereo=0)=>{const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type=type;o.frequency.value=440*Math.pow(2,(n-69)/12);f.type="lowpass";f.frequency.value=type==="sawtooth"?1400:5200;g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(level,t+0.012);g.gain.exponentialRampToValueAtTime(0.001,t+Math.max(0.04,len));o.connect(f).connect(g);pan(g,stereo);o.start(t);o.stop(t+len+0.03);};
  const noise=(t:number,len:number,level:number,cutoff:number,stereo=0)=>{const frames=Math.max(1,Math.ceil(sampleRate*len)),b=ctx.createBuffer(1,frames,sampleRate),a=b.getChannelData(0);for(let i=0;i<frames;i++)a[i]=random()*2-1;const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=b;f.type="highpass";f.frequency.value=cutoff;g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(0.001,t+len);src.connect(f).connect(g);pan(g,stereo);src.start(t);};
  const clap=(t:number)=>{noise(t,0.13,0.2,900,-0.12);noise(t+0.012,0.09,0.1,1800,0.12);};
  const isAmapiano=genre==="Amapiano", isAfro=genre==="Afrobeats", isHip=genre==="Hip-hop", isElectronic=genre==="Electronic";
  const step=beat/4, swingOffset=step*swing/100;
  for(let bar=0;bar<bars;bar++){
    const base=bar*4*beat, section=bar%4, chordDegree=progression[section];
    const chordRoot=root+scale[chordDegree], chord=[chordRoot,chordRoot+scale[2],chordRoot+scale[4]];
    const variation=bar===bars-1?1:bar%4===3?0.78:1;
    // Genre-aware kick and backbeat patterns.
    for(let s=0;s<16;s++){
      const t=base+s*step+(s%2?swingOffset:0);
      const kickHit=isAmapiano?[0,6,10,14].includes(s):isAfro?[0,7,10,14].includes(s):isHip?[0,8,11].includes(s):isElectronic?[0,4,8,12].includes(s):[0,8].includes(s);
      if(kickHit)kick(t,(s===0?0.86:0.58)*variation);
      if((isHip||isAfro)?[4,12].includes(s):[4,12].includes(s))clap(t);
      if((s%2===1&&complexity>0)||((isAmapiano||isElectronic)&&[3,7,11,15].includes(s)))noise(t,0.035,0.025+complexity*0.009,7200,(s%4-1.5)*0.2);
      if(isAmapiano&&[3,11].includes(s))noise(t,0.07,0.075,2600,0.18);
    }
    // Bass movement follows the chord progression.
    const bassRoot=chordRoot-12;
    for(let s=0;s<4;s++){
      const hit=isAmapiano?[0,2,3].includes(s):isHip?[0,2].includes(s):isElectronic?[0,1,2,3].includes(s):[0,2,3].includes(s);
      if(hit)tone(base+s*beat,bassRoot+(s===3?scale[4]:0),beat*(s===3?0.42:0.72),0.13,"sawtooth",-0.18);
    }
    // Chord voicings and rhythmic comping vary by style.
    if(isElectronic){chord.forEach((n)=>tone(base,n+12,beat*3.7,0.035,"sawtooth",n===chord[0]?-0.2:0.2));}
    else if(isAmapiano){[0,2,3].forEach((s)=>chord.forEach((n,j)=>tone(base+s*beat,n+12,beat*0.62,0.045,"triangle",(j-1)*0.25)));}
    else if(isHip){[0,2].forEach(s=>chord.forEach((n,j)=>tone(base+s*beat,n+12,beat*0.42,0.04,"sine",(j-1)*0.22)));}
    else {[0,1,2,3].forEach(s=>{if(s!==1||complexity>1)chord.forEach((n,j)=>tone(base+s*beat,n+12,beat*0.32,0.032,"triangle",(j-1)*0.2));});}
    // A melodic phrase uses the selected scale; every second bar answers the phrase.
    const phrase=[0,2,4,3,2,1,4,6];
    for(let s=0;s<8;s++){
      if(random()>0.22+complexity*0.08)continue;
      const degree=(phrase[(s+bar)%phrase.length]+(mood==="Dreamy"?2:0)+(bar%4===2?1:0))%scale.length;
      const t=base+s*beat/2+(s%2?swingOffset:0);
      tone(t,root+12+scale[degree],beat*(isHip?0.24:0.38),0.045+complexity*0.012,isElectronic?"sawtooth":"triangle",s%2?0.22:-0.22);
    }
    if(bar%2===1&&complexity>1)noise(base+beat*3.75,0.12,0.045,3800,0.25);
  }
  const rendered=await ctx.startRendering();
  return makeWav(rendered);
}

export default function AIMusicStudio() {
  const [workspace,setWorkspace]=useState<"create"|"beats"|"lyrics"|"studio">("create");
  const [title,setTitle]=useState("New music idea");
  const [brief,setBrief]=useState("");
  const [genre,setGenre]=useState("Afrobeats");
  const [mood,setMood]=useState("Upbeat");
  const [tempo,setTempo]=useState(104);
  const [key,setKey]=useState("C major");
  const [bars,setBars]=useState(16);
  const [swing,setSwing]=useState(18);
  const [complexity,setComplexity]=useState(2);
  const [seed,setSeed]=useState(1);
  const [prepared,setPrepared]=useState(false);
  const [busy,setBusy]=useState(false);
  const [audioUrl,setAudioUrl]=useState("");
  const [error,setError]=useState("");
  const [paywallOpen,setPaywallOpen]=useState(false);
  const downloadTrack=async()=>{if(!audioUrl)return;try{const access=await checkExportAccess();if(!access.allowed){setPaywallOpen(true);return;}const recorded=await recordSuccessfulExport("audio");if(!recorded.allowed){setPaywallOpen(true);return;}const a=document.createElement("a");a.href=audioUrl;a.download=(title.trim()||"mediapark-track")+".wav";a.click();}catch(e){setError(e instanceof Error?e.message:"Export failed. Please try again.");}};
  const summary=useMemo(()=>[genre,mood,tempo+" BPM",key,bars+" bars"].join(" · "),[genre,mood,tempo,key,bars]);
  const build=async(nextSeed=seed)=>{setBusy(true);setError("");try{const briefSeed=[...brief].reduce((sum,char)=>((sum*31)+char.charCodeAt(0))>>>0,0);const blob=await generateTrack(tempo,key,genre,mood,bars,swing,complexity,nextSeed+briefSeed);if(audioUrl)URL.revokeObjectURL(audioUrl);setAudioUrl(URL.createObjectURL(blob));}catch(e){setError(e instanceof Error?e.message:"The local generator could not render this track in this browser.");}finally{setBusy(false);}};
  return <div className="aim-studio">{paywallOpen&&<div className="aim-paywall-overlay" role="dialog" aria-modal="true"><div className="aim-paywall-card"><button className="aim-paywall-close" onClick={()=>setPaywallOpen(false)} aria-label="Close payment prompt">×</button><ExportPaywall/></div></div>}
    <header className="aim-header">
      <div className="aim-brand"><span><AudioLines size={21}/></span><div><b>AI Music Studio</b><small>Songwriting · Recording · Mixing</small></div></div>
      <div className="aim-project-name"><label htmlFor="aim-title">PROJECT</label><input id="aim-title" value={title} onChange={e=>setTitle(e.target.value)} aria-label="Project title"/></div>
      <div className="aim-header-meta"><span className="aim-live-dot"/> Local engine ready <span className="aim-header-divider"/> <span>Runs in your browser</span></div>
    </header>
    <nav className="aim-workspace-nav" aria-label="Music workspace">
      <button type="button" className={workspace==="create"?"active":""} aria-current={workspace==="create"?"page":undefined} onClick={()=>setWorkspace("create")}><Sparkles size={15}/> Create</button>
      <button type="button" className={workspace==="beats"?"active":""} aria-current={workspace==="beats"?"page":undefined} onClick={()=>setWorkspace("beats")}><Drum size={15}/> Beat maker</button>
      <button type="button" className={workspace==="lyrics"?"active":""} aria-current={workspace==="lyrics"?"page":undefined} onClick={()=>setWorkspace("lyrics")}><Mic2 size={15}/> Lyrics</button>
      <button type="button" className={workspace==="studio"?"active":""} aria-current={workspace==="studio"?"page":undefined} onClick={()=>setWorkspace("studio")}><AudioLines size={15}/> Multitrack studio</button>
    </nav>
    {workspace==="create" && <>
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
        <label>LENGTH<select value={bars} onChange={e=>setBars(Number(e.target.value))}><option value={8}>8 bars</option><option value={16}>16 bars</option><option value={32}>32 bars</option></select></label>
        <label className="aim-tempo">SWING <b>{swing}%</b><input type="range" min="0" max="60" value={swing} onChange={e=>setSwing(Number(e.target.value))}/></label>
        <label className="aim-tempo">DETAIL <b>{["Simple","Balanced","Rich","Busy"][complexity]}</b><input type="range" min="0" max="3" value={complexity} onChange={e=>setComplexity(Number(e.target.value))}/></label>
      </div>
      {prepared && <div className="aim-prepared" role="status"><Sparkles size={15}/><span><b>Creative brief ready</b> {summary}. Use this direction while building your track below.</span></div>}
      <div className="aim-instrument-row"><span>BUILD WITH</span>{instruments.map(({name,icon:Icon})=><span className="aim-instrument" key={name}><Icon size={14}/>{name}</span>)}<span className="aim-hint"><CircleHelp size={13}/> Generated instrumental can be imported into the multitrack editor</span></div>
      <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:16}}>
        <button onClick={()=>{const nextSeed=seed+1;setSeed(nextSeed);void build(nextSeed)}} disabled={busy} className="aim-generate-button"><Sparkles size={16}/>{busy?"Building track…":"Generate instrumental"}</button>
        {audioUrl&&<><audio controls src={audioUrl} style={{maxWidth:"100%",height:38}}/><button type="button" onClick={()=>void downloadTrack()} className="aim-generate-button"><Download size={15}/> Download WAV</button></>}
        {error&&<span role="alert">{error}</span>}
      </div>
      <p className="aim-hint" style={{marginTop:8}}>The local engine creates 8, 16 or 32-bar instrumental arrangements with genre-aware grooves, chord progressions, bass, melodic phrases, swing and variation. It does not use a cloud AI model or generate vocals.</p>
    </section>
    </>}
    {workspace==="beats" && <BeatMaker />}
    {workspace==="lyrics" && <LyricGenerator />}
    {workspace==="studio" && <>
    <div className="aim-workspace-heading"><div><span className="aim-kicker"><Music2 size={14}/> MULTITRACK WORKSPACE</span><h2>Arrange and mix</h2></div><span className="aim-workspace-note"><span className="aim-live-dot"/> Audio engine ready</span></div>
    <div className="aim-daw"><AudioStudio/></div>
    </>}
    <footer className="aim-footer"><span><Sparkles size={14}/> Built-in music sketch generator</span><span>Preview your instrumental, download the WAV, then import it into the multitrack workspace.</span></footer>
  </div>;
}
