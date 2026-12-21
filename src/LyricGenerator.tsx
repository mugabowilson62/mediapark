import { useState } from "react";
import { Copy, Download, Mic2, Sparkles } from "lucide-react";
import "./lyric-generator.css";
import ExportPaywall from "./ExportPaywall";
import { checkExportAccess, recordSuccessfulExport } from "./lib/exportAccess";

const styles=["Afrobeats","Amapiano","Hip-hop","R&B","Gospel","Pop","Acoustic"];
const moods=["Hopeful","Romantic","Joyful","Reflective","Confident","Dreamy"];
const languages=["English","Kinyarwanda"];
const banks:Record<string,{open:string[];lift:string[];chorus:string[];close:string[]}> = {
  English:{
    open:["City lights are dancing on the road tonight","I found a little courage in the morning light","Every step is writing out a brand-new story","We keep moving forward with a heart full of glory"],
    lift:["And when the rhythm calls, I answer with my soul","One small spark can make a thousand colours glow","Let the whole world hear the promise in our sound","We were made to rise, no keeping us down"],
    chorus:["Oh, we rise, we rise, let the feeling take flight","Hands to the sky, we are shining tonight","Round and round, let the good days begin","This is our moment, let the music pull us in"],
    close:["If tomorrow brings a new road to explore","I'll carry this melody forevermore","Through every season, let the bright notes stay","We make our own sunshine along the way"]
  },
  Kinyarwanda:{
    open:["Mu gitondo izuba rirashe, ndabona inzira","Umutima wanjye uririmba, mfite icyizere","Intambwe ku yindi, tugana ahazaza","Uyu munsi ni impano, tuyakire twishimye"],
    lift:["Ijwi ryacu rirazamuka, rikagera kure","N'iyo urugendo rugoye, dukomeze imbere","Dufatanye amaboko, twubake ejo heza","Umuziki mu mutima, utwibutsa ibyiza"],
    chorus:["Turazamuka, turirimba, ntiduhagarare","Amaboko hejuru, ibyishimo bisakare","Uyu ni umwanya wacu, reka twishime","Urumuri rw'ibyiringiro, rutumurikire"],
    close:["Ejo hazaza hacu, turahategura","Buri ndirimbo nshya, ni intambwe dutera","N'igihe cyose, tuzagumana icyizere","Umutima uririmba, amahoro atubere"]
  }
};
function pick<T,>(items:T[],n:number){return items[n%items.length];}
function compose(topic:string,style:string,mood:string,language:string,seed:number){
  const b=banks[language], subject=topic.trim()|| (language==="Kinyarwanda"?"ibyiringiro n'inzozi":"dreams and new beginnings");
  const energy=mood==="Reflective"||mood==="Dreamy"?0: mood==="Confident"?2:1;
  const intro=pick(b.open,seed+energy), lift=pick(b.lift,seed*2+energy), chorus=pick(b.chorus,seed*3+energy), ending=pick(b.close,seed*4+energy);
  const title=language==="Kinyarwanda"?"Urumuri Rwacu":"Our Own Light";
  const styleNote=style==="Hip-hop"?"(flow: steady, leave space at line endings)":style==="Amapiano"?"(groove: syncopated, repeat the hook)":style==="R&B"?"(delivery: smooth, stretch the last words)":"(delivery: melodic, keep the hook memorable)";
  return title+"\n\n[Verse 1]\n"+intro+"\n"+ "I carry "+subject+" in the rhythm of my heart\n"+lift+"\n"+ "Every new day gives us a place to start\n\n[Pre-Chorus]\n"+lift+"\n"+ "Feel the moment rising, let it lead the way\n\n[Chorus]\n"+chorus+"\n"+chorus+"\n\n[Verse 2]\n"+ending+"\n"+ "We turn the little moments into something bright\n"+intro+"\n"+ "Keep the beat alive, keep the dream in sight\n\n[Bridge]\n"+lift+"\n"+ending+"\n\n[Final Chorus]\n"+chorus+"\n"+chorus+"\n\n"+styleNote;
}
export default function LyricGenerator(){
 const [topic,setTopic]=useState("friendship, dreams and staying hopeful");
 const [style,setStyle]=useState("Afrobeats"),[mood,setMood]=useState("Hopeful"),[language,setLanguage]=useState("English");
 const [seed,setSeed]=useState(0),[lyrics,setLyrics]=useState("");
 const [status,setStatus]=useState("");\n const [paywallOpen,setPaywallOpen]=useState(false);
 const generate=()=>{setLyrics(compose(topic,style,mood,language,seed));setSeed(v=>v+1);setStatus("Fresh lyric draft created. Edit any line to make it your own.");};
 const copy=async()=>{try{await navigator.clipboard.writeText(lyrics);setStatus("Lyrics copied.");}catch{setStatus("Copy is unavailable in this browser. Select the lyrics and copy them.");}};
 const download=async()=>{try{const access=await checkExportAccess();if(!access.allowed){setPaywallOpen(true);return;}const recorded=await recordSuccessfulExport("other");if(!recorded.allowed){setPaywallOpen(true);return;}const url=URL.createObjectURL(new Blob([lyrics],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="mediapark-lyrics.txt";a.click();URL.revokeObjectURL(url);}catch(e){setStatus(e instanceof Error?e.message:"Export failed.");}};
 return <section className="lyric-panel">{paywallOpen&&<div className="lyric-paywall-overlay" role="dialog" aria-modal="true"><div className="lyric-paywall-card"><button onClick={()=>setPaywallOpen(false)} aria-label="Close payment prompt">×</button><ExportPaywall/></div></div>}
  <div className="lyric-heading"><div><span className="lyric-kicker"><Mic2 size={14}/> SONGWRITING LAB</span><h2>Lyric generator</h2><p>Turn a theme into an editable song draft, then shape it around your beat.</p></div><span className="lyric-mark"><Sparkles size={19}/></span></div>
  <label className="lyric-topic">What's your song about?<input value={topic} maxLength={180} onChange={e=>setTopic(e.target.value)} placeholder="A story, person, place or feeling…"/></label>
  <div className="lyric-options">
   <label>STYLE<select value={style} onChange={e=>setStyle(e.target.value)}>{styles.map(x=><option key={x}>{x}</option>)}</select></label>
   <label>MOOD<select value={mood} onChange={e=>setMood(e.target.value)}>{moods.map(x=><option key={x}>{x}</option>)}</select></label>
   <label>LANGUAGE<select value={language} onChange={e=>setLanguage(e.target.value)}>{languages.map(x=><option key={x}>{x}</option>)}</select></label>
  </div>
  <div className="lyric-actions"><button className="lyric-generate" onClick={generate}><Sparkles size={15}/> {lyrics?"Generate another draft":"Generate lyrics"}</button>{lyrics&&<><button onClick={()=>void copy()}><Copy size={14}/> Copy</button><button onClick={download}><Download size={14}/> Download .txt</button></>}</div>
  {lyrics&&<label className="lyric-editor">YOUR LYRICS<textarea value={lyrics} onChange={e=>setLyrics(e.target.value)} spellCheck/></label>}
  <p className="lyric-status" role="status">{status||"Drafts are generated locally from original writing patterns. You can edit every line."}</p>
 </section>;
}
