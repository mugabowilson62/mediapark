import { useState } from "react";
import { AudioLines, Image, Radio, Sparkles, UserCircle, Video, X } from "lucide-react";
import "./phase5-assistant.css";

type Props = { onOpenFeature: (name: string) => void };

const guides = [
  { id: "video", title: "Video editing", icon: Video, heading: "Make a video", body: "Open Video Studio, import your own clip, then arrange and refine it on the timeline. The timeline appears after media is imported." },
  { id: "image", title: "Image editing", icon: Image, heading: "Edit a picture", body: "Open Image Lab to import an image, crop it, adjust its look and prepare your design." },
  { id: "audio", title: "Audio projects", icon: AudioLines, heading: "Work with sound", body: "Open Audio Studio to import audio and build a sound project. Keep a copy of your original media." },
  { id: "offline", title: "Offline help", icon: Radio, heading: "Working with a weak connection", body: "The app shell may load from cache, but sign-in, cloud projects and online media need a connection. Reconnect before syncing important work." },
  { id: "account", title: "Account & saving", icon: UserCircle, heading: "Your account and projects", body: "Sign in when a protected creator tool asks for access. Check that a project has finished saving or syncing before switching devices." },
];

export default function MediaParkGuide({ onOpenFeature }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("start");
  const guide = guides.find((item) => item.id === selected);
  return <div className="mp-assistant">
    {open && <section className="mp-assistant-panel" aria-label="MediaPark creative guide">
      <div className="mp-assistant-head">
        <span className="mp-assistant-mark"><Sparkles size={17} /></span>
        <div><b>MediaPark Guide</b><small>Quick help for your creative workspace</small></div>
        <button onClick={() => setOpen(false)} aria-label="Close guide"><X size={17} /></button>
      </div>
      <div className="mp-assistant-message">
        <b>{guide?.heading ?? "What would you like to create?"}</b>
        <p>{guide?.body ?? "Choose a guide below, or jump straight into a workspace. These tips are built into MediaPark and do not send your project content anywhere."}</p>
      </div>
      <div className="mp-assistant-topics">
        {guides.map(({ id, title, icon: Icon }) => <button key={id} className={selected === id ? "selected" : ""} onClick={() => setSelected(id)}><Icon size={15} />{title}</button>)}
      </div>
      <div className="mp-assistant-actions">
        <button onClick={() => { setOpen(false); onOpenFeature("Video studio"); }}><Video size={15} /> Open Video Studio</button>
        <button onClick={() => { setOpen(false); onOpenFeature("Image lab"); }}><Image size={15} /> Open Image Lab</button>
      </div>
      <small className="mp-assistant-foot">Quick guide · Review important project and account changes.</small>
    </section>}
    <button className="mp-assistant-launcher" aria-expanded={open} onClick={() => setOpen((value) => !value)}><Sparkles size={18} /><span>{open ? "Close guide" : "Need a hand?"}</span></button>
  </div>;
}
