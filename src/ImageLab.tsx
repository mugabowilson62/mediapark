import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, RotateCcw, RotateCw, FlipHorizontal, SlidersHorizontal, Sparkles, X, Crop, Eraser } from "lucide-react";
import "./imagelab.css";
import ExportPaywall from "./ExportPaywall";
import { recordSuccessfulExport } from "./lib/exportAccess";

type Adjustments = { brightness:number; contrast:number; saturation:number; warmth:number; blur:number };
type Ratio = "original" | "free" | "square" | "portrait" | "landscape";
const defaults:Adjustments={brightness:100,contrast:100,saturation:100,warmth:0,blur:0};
const presets=[{name:"Original",values:defaults},{name:"Vivid",values:{...defaults,contrast:115,saturation:145}},{name:"Soft",values:{...defaults,brightness:108,contrast:92,saturation:85}},{name:"Moody",values:{...defaults,brightness:90,contrast:125,saturation:80}},{name:"Warm",values:{...defaults,warmth:28,brightness:105}}];
const ratios:Record<Ratio,number|null>={original:null,free:null,square:1,portrait:4/5,landscape:16/9};

export default function ImageLab(){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(""),[adjust,setAdjust]=useState<Adjustments>(defaults),[rotation,setRotation]=useState(0),[flip,setFlip]=useState(false),[busy,setBusy]=useState(false),[paywallOpen,setPaywallOpen]=useState(false);
 const [ratio,setRatio]=useState<Ratio>("original"),[removeBg,setRemoveBg]=useState(false),[tolerance,setTolerance]=useState(42);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 const load=(next:File)=>{if(!next.type.startsWith("image/"))return;setFile(next);setUrl(URL.createObjectURL(next));setAdjust(defaults);setRotation(0);setFlip(false);setRatio("original");setRemoveBg(false)};
 const reset=()=>{setAdjust(defaults);setRotation(0);setFlip(false);setRatio("original");setRemoveBg(false);setTolerance(42)};
 const filter=`brightness(${adjust.brightness}%) contrast(${adjust.contrast}%) saturate(${adjust.saturation}%) blur(${adjust.blur}px)`;
 const exportImage=async()=>{if(!url||!file)return;setBusy(true);try{
  const img=new window.Image();img.src=url;await img.decode();
  const sideways=Math.abs(rotation%180)===90;let sw=img.naturalWidth,sh=img.naturalHeight;
  const target=ratios[ratio];if(target){const sourceTarget=sideways?1/target:target;if(sw/sh>sourceTarget)sw=Math.round(sh*sourceTarget);else sh=Math.round(sw/sourceTarget)}
  const sx=Math.round((img.naturalWidth-sw)/2),sy=Math.round((img.naturalHeight-sh)/2);
  const canvas=document.createElement("canvas");canvas.width=sideways?sh:sw;canvas.height=sideways?sw:sh;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw new Error("Canvas unavailable");
  ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.scale(flip?-1:1,1);
  ctx.filter=`brightness(${adjust.brightness}%) contrast(${adjust.contrast}%) saturate(${adjust.saturation}%) blur(${adjust.blur}px)`;
  ctx.drawImage(img,sx,sy,sw,sh,-sw/2,-sh/2,sw,sh);ctx.filter="none";
  if(adjust.warmth!==0){ctx.globalCompositeOperation="soft-light";ctx.fillStyle=adjust.warmth>0?`rgba(255,150,65,${adjust.warmth/180})`:`rgba(70,145,255,${-adjust.warmth/180})`;ctx.fillRect(-canvas.width,-canvas.height,canvas.width*2,canvas.height*2);ctx.globalCompositeOperation="source-over"}
  if(removeBg){const image=ctx.getImageData(0,0,canvas.width,canvas.height),d=image.data;const r=d[0],g=d[1],b=d[2],limit=tolerance*4.4;for(let i=0;i<d.length;i+=4){const dist=Math.sqrt((d[i]-r)**2+(d[i+1]-g)**2+(d[i+2]-b)**2);if(dist<limit)d[i+3]=0;else if(dist<limit+24)d[i+3]=Math.round(d[i+3]*(dist-limit)/24)}ctx.putImageData(image,0,0)}
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Export failed")),"image/png"));
  const recorded=await recordSuccessfulExport("image");if(!recorded.allowed){setPaywallOpen(true);return;}
  const exportName=(file.name.replace(/\\.[^.]+$/, "")||"mediapark-image")+"-edited.png";
  const shareFile=new File([blob],exportName,{type:"image/png"});
  window.dispatchEvent(new CustomEvent("mediapark:publish-export",{detail:{file:shareFile,kind:"photo"}}));
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=exportName;a.click();URL.revokeObjectURL(a.href)
 }catch(e){alert(e instanceof Error?e.message:"Could not export image")}finally{setBusy(false)}};
 return <section className="image-lab">
  <header className="il-header"><div><div className="il-kicker"><Sparkles size={14}/> MEDIAPARK CREATIVE TOOLS</div><h1>Image <span>Lab</span></h1><p>Professional editing tools, right in your browser.</p></div><div className="il-header-actions"><button className="il-quiet" onClick={reset} disabled={!url}><RotateCcw size={16}/> Reset</button><button className="il-export" onClick={()=>void exportImage()} disabled={!url||busy}><Download size={16}/>{busy?"Preparing…":"Export PNG"}</button></div></header>
  <div className="il-workspace">
   <aside className="il-tools"><div className="il-panel-title"><SlidersHorizontal size={16}/> Adjustments</div>{([{key:"brightness",label:"Brightness",min:30,max:170,unit:"%"},{key:"contrast",label:"Contrast",min:30,max:170,unit:"%"},{key:"saturation",label:"Saturation",min:0,max:200,unit:"%"},{key:"warmth",label:"Temperature",min:-70,max:70,unit:""},{key:"blur",label:"Soft focus",min:0,max:8,unit:"px"}] as const).map(({key,label,min,max,unit})=><label className="il-control" key={key}><span>{label}<b>{adjust[key]}{unit}</b></span><input type="range" min={min} max={max} value={adjust[key]} onChange={e=>setAdjust(a=>({...a,[key]:Number(e.target.value)}))}/></label>)}
    <div className="il-panel-title il-transform-title"><Crop size={16}/> Crop & transform</div><label className="il-select-label">Aspect ratio<select value={ratio} onChange={e=>setRatio(e.target.value as Ratio)} disabled={!url}><option value="original">Original</option><option value="free">Free / original</option><option value="square">Square · 1:1</option><option value="portrait">Portrait · 4:5</option><option value="landscape">Landscape · 16:9</option></select></label>
    <div className="il-transform"><button onClick={()=>setRotation(r=>r-90)} disabled={!url}><RotateCcw size={17}/> Rotate left</button><button onClick={()=>setRotation(r=>r+90)} disabled={!url}><RotateCw size={17}/> Rotate right</button><button onClick={()=>setFlip(v=>!v)} disabled={!url}><FlipHorizontal size={17}/> Flip</button></div>
    <div className="il-panel-title il-transform-title"><Eraser size={16}/> Background removal</div><label className="il-toggle"><input type="checkbox" checked={removeBg} onChange={e=>setRemoveBg(e.target.checked)} disabled={!url}/> Remove similar background colors</label><label className="il-control il-tolerance"><span>Color tolerance<b>{tolerance}</b></span><input type="range" min="8" max="100" value={tolerance} onChange={e=>setTolerance(Number(e.target.value))} disabled={!url||!removeBg}/></label><p className="il-tool-note">Uses the top-left pixel as the background color. Best for plain, evenly colored backgrounds; this is not AI segmentation.</p>
   </aside>
   <main className="il-canvas-area">{url?<><div className="il-canvas"><div className="il-preview-frame" style={{aspectRatio:ratio==="square"?"1 / 1":ratio==="portrait"?"4 / 5":ratio==="landscape"?"16 / 9":"auto"}}><img src={url} alt="Image being edited" style={{filter,transform:`rotate(${rotation}deg) scaleX(${flip?-1:1})`,objectFit:ratios[ratio]?"cover":"contain"}}/></div><button className="il-remove" onClick={()=>{setFile(null);setUrl("");}} aria-label="Remove image"><X size={16}/></button></div><div className="il-image-meta"><span>{file?.name}</span><span>{file?Math.round(file.size/1024):0} KB · Original stays on your device</span></div></>:<button className="il-dropzone" onClick={()=>input.current?.click()}><span className="il-upload-icon"><ImagePlus size={29}/></span><strong>Drop an image to begin</strong><span>or browse files from your device</span><small>JPG · PNG · WEBP · GIF (first frame)</small><b>Choose image</b></button>}</main>
   <aside className="il-presets"><div className="il-panel-title"><Sparkles size={16}/> Looks</div><p>Quick starting points</p><div className="il-preset-list">{presets.map(p=><button key={p.name} className={JSON.stringify(adjust)===JSON.stringify(p.values)?"selected":""} onClick={()=>setAdjust(p.values)} disabled={!url}><span className={"il-preset-swatch "+p.name.toLowerCase()}/>{p.name}</button>)}</div><div className="il-tip"><Sparkles size={16}/><span><b>Creative tip</b>Start with a look, then fine-tune the sliders to make it yours.</span></div></aside>
  </div>{paywallOpen&&<div className="il-paywall-overlay" role="dialog" aria-modal="true"><div className="il-paywall-card"><button className="il-paywall-close" onClick={()=>setPaywallOpen(false)} aria-label="Close payment prompt"><X size={18}/></button><ExportPaywall/></div></div>}<input ref={input} className="il-hidden-input" type="file" accept="image/*" onChange={e=>{const f=e.currentTarget.files?.[0];if(f)load(f);e.currentTarget.value=""}}/><div className="il-bottom"><span>✦ Your image is processed locally in this browser.</span><button onClick={()=>input.current?.click()}><ImagePlus size={15}/> {url?"Replace image":"Import image"}</button></div>
 </section>
}
