import { useEffect, useRef, useState } from "react";
import { Download, Music2, Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import "./beat-maker.css";
import ExportPaywall from "./ExportPaywall";
import { checkExportAccess, recordSuccessfulExport } from "./lib/exportAccess";

const lanes = [
  { id: "kick", name: "KICK", sound: "kick" },
  { id: "snare", name: "SNARE", sound: "snare" },
  { id: "hat", name: "HI-HAT", sound: "hat" },
  { id: "clap", name: "CLAP", sound: "clap" },
] as const;
const initial = [
  [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
  [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
  [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
  [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
];
const keys = ["C4","D4","E4","F4","G4","A4","B4","C5"];
const frequencies = [261.63,293.66,329.63,349.23,392,440,493.88,523.25];

export default function BeatMaker() {
  const [pattern,setPattern] = useState<number[][]>(initial);
  const [bpm,setBpm] = useState(110);
  const [playing,setPlaying] = useState(false);
  const [step,setStep] = useState(-1);
  const [paywallOpen,setPaywallOpen] = useState(false);
  const ctxRef = useRef<AudioContext|null>(null);
  const timerRef = useRef<number|undefined>(undefined);
  const stepRef = useRef(0);
  const patternRef = useRef(pattern);
  const bpmRef = useRef(bpm);
  patternRef.current=pattern;
  bpmRef.current=bpm;

  const context = () => {
    const Ctx = window.AudioContext || (window as typeof window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if (!Ctx) throw new Error("Audio playback is not supported in this browser.");
    if (!ctxRef.current) ctxRef.current = new Ctx();
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  };
  const hit = (kind:string, time:number) => {
    const ctx=context();
    const gain=ctx.createGain();
    gain.connect(ctx.destination);
    if(kind==="kick"){
      const osc=ctx.createOscillator(); osc.type="sine";
      osc.frequency.setValueAtTime(145,time); osc.frequency.exponentialRampToValueAtTime(42,time+0.17);
      gain.gain.setValueAtTime(0.9,time); gain.gain.exponentialRampToValueAtTime(0.001,time+0.23);
      osc.connect(gain); osc.start(time); osc.stop(time+0.24);
    } else {
      const length=kind==="hat"?0.045:0.16;
      const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      filter.type="highpass"; filter.frequency.value=kind==="hat"?6500:kind==="clap"?1200:850;
      gain.gain.setValueAtTime(kind==="hat"?0.13:0.28,time);
      gain.gain.exponentialRampToValueAtTime(0.001,time+length);
      src.buffer=buffer; src.connect(filter).connect(gain); src.start(time); src.stop(time+length);
    }
  };
  const stop = () => {
    if(timerRef.current!==undefined) window.clearInterval(timerRef.current);
    timerRef.current=undefined; setPlaying(false); setStep(-1);
  };
  const start = () => {
    try {
      const ctx=context();
      stepRef.current=0; setStep(0); setPlaying(true);
      const tick=()=>{
        const s=stepRef.current;
        patternRef.current.forEach((row,index)=>{if(row[s]) hit(lanes[index].sound,ctx.currentTime);});
        setStep(s);
        stepRef.current=(s+1)%16;
      };
      tick();
      timerRef.current=window.setInterval(tick,60000/bpmRef.current/4);
    } catch { setPlaying(false); }
  };
  useEffect(()=>()=>{if(timerRef.current!==undefined)window.clearInterval(timerRef.current);void ctxRef.current?.close();},[]);
  useEffect(()=>{if(playing){stop();start();}},[bpm]);
  const toggle=(row:number,col:number)=>setPattern(old=>old.map((r,i)=>i===row?r.map((v,j)=>j===col?1-v:v):r));
  const playNote=(index:number)=>{
    const ctx=context(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type="triangle";osc.frequency.value=frequencies[index];
    gain.gain.setValueAtTime(0.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.18,ctx.currentTime+0.015);gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.45);
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+0.46);
  };
  const download=async()=>{
    try{
      const access=await checkExportAccess();
      if(!access.allowed){setPaywallOpen(true);return;}
      const recorded=await recordSuccessfulExport("audio");
      if(!recorded.allowed){setPaywallOpen(true);return;}
      const data={name:"MediaPark beat",bpm,steps:16,lanes:lanes.map((lane,i)=>({name:lane.name,steps:pattern[i]}))};
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
      const a=document.createElement("a");a.href=url;a.download="mediapark-beat-pattern.json";a.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){window.alert(e instanceof Error?e.message:"Export failed.");}
  };
  return <section className="bm-panel">{paywallOpen&&<div className="bm-paywall-overlay" role="dialog" aria-modal="true"><div className="bm-paywall-card"><button onClick={()=>setPaywallOpen(false)} aria-label="Close payment prompt">×</button><ExportPaywall/></div></div>}
    <div className="bm-head"><div><span className="bm-kicker"><Music2 size={14}/> RHYTHM LAB</span><h2>Beat maker & piano pads</h2><p>Tap steps to build a groove. Play the piano pads to find a melody.</p></div><span className="bm-icon"><Volume2 size={19}/></span></div>
    <div className="bm-controls">
      <button className="bm-play" onClick={()=>playing?stop():start()}>{playing?<Pause size={16}/>:<Play size={16}/>} {playing?"Stop loop":"Play beat"}</button>
      <label className="bm-bpm">TEMPO <b>{bpm} BPM</b><input type="range" min="60" max="180" value={bpm} onChange={e=>setBpm(Number(e.target.value))}/></label>
      <button className="bm-quiet" onClick={()=>{stop();setPattern(initial.map(r=>[...r]));}}><RotateCcw size={14}/> Reset</button>
      <button className="bm-quiet" onClick={download} aria-label="Download beat pattern"><Download size={14}/> Download pattern</button>
    </div>
    <div className="bm-grid-wrap"><div className="bm-grid">
      <div className="bm-grid-label">TRACK</div>{Array.from({length:16},(_,i)=><div className={"bm-step-number "+(i%4===0?"bm-bar":"")} key={i}>{i+1}</div>)}
      {lanes.map((lane,row)=><div className="bm-row" key={lane.id}>
        <div className="bm-lane-label">{lane.name}</div>
        {pattern[row].map((on,col)=><button key={col} aria-label={lane.name+" step "+(col+1)} aria-pressed={!!on} onClick={()=>toggle(row,col)} className={"bm-cell "+(on?"on":"")+(step===col?" current":"")+(col%4===0?" barline":"")}/>)}
      </div>)}
    </div></div>
    <div className="bm-piano-head"><b>Quick piano</b><span>Tap a key to hear a note</span></div>
    <div className="bm-keys">{keys.map((key,i)=><button key={key} onClick={()=>playNote(i)} className={"bm-key "+(i===1||i===3||i===6?"blackkey":"")}>{key}</button>)}</div>
    <p className="bm-footnote">This is a local browser beat sequencer. Download pattern exports the rhythm settings, not a mixed audio file. Import audio into the multitrack editor to arrange and export a mix.</p>
  </section>;
}
