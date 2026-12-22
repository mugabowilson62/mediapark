import { useState } from "react";
import { Check, Copy, FileText, Languages, Sparkles, WandSparkles, X } from "lucide-react";

const purposes = ["Personal message", "Business letter", "Email", "Social media caption", "Advertisement", "Music announcement", "Video script", "Speech", "Story or poem"];
const tones = ["Friendly", "Professional", "Persuasive", "Warm", "Creative", "Formal"];
const languages = ["English", "Kinyarwanda", "French", "Swahili"];

export default function WriteMessage() {
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState("");
  const [purpose, setPurpose] = useState(purposes[0]);
  const [tone, setTone] = useState(tones[0]);
  const [language, setLanguage] = useState(languages[0]);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const copyDraft = async () => {
    if (!draft.trim()) { setNotice("Write or paste some text before copying."); return; }
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setNotice("Your writing has been copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice("Clipboard access is unavailable. Select the text and copy it manually.");
    }
  };

  return (
    <section className="writer-page" aria-labelledby="writer-title">
      <div className="writer-heading">
        <div>
          <div className="writer-eyebrow"><Sparkles size={14} /> MPARK CREATIVE TOOLS</div>
          <h1 id="writer-title">Write <span>Message</span></h1>
          <p>Turn your ideas into clear, thoughtful words.</p>
        </div>
        <div className="writer-heading-mark"><WandSparkles size={27} /></div>
      </div>
      <div className="writer-workspace">
        <div className="writer-controls">
          <div className="writer-section-title"><span>01</span><div><b>Set up your writing</b><small>Choose what you want to create.</small></div></div>
          <label className="writer-field"><span>Writing purpose</span><select value={purpose} onChange={(e) => setPurpose(e.target.value)}>{purposes.map((item) => <option key={item}>{item}</option>)}</select></label>
          <div className="writer-control-grid">
            <label className="writer-field"><span>Tone</span><select value={tone} onChange={(e) => setTone(e.target.value)}>{tones.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="writer-field"><span>Language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <label className="writer-field"><span>Your instructions</span><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} placeholder="Describe what you want to write. Include the audience, key details and the result you want…" /></label>
          <div className="writer-prompt-hint"><Languages size={15} /> Selected language: {language}</div>
          <button className="writer-generate" type="button" onClick={() => setNotice("The AI writing engine is scheduled for Phase 2. Your selected purpose, tone and language are ready for that connection.")}><Sparkles size={17} /> Generate writing <span>PHASE 2</span></button>
          <p className="writer-privacy-note">Your draft stays in this workspace until you choose to copy it. Cloud saving will be added in a later phase.</p>
        </div>
        <div className="writer-editor-panel">
          <div className="writer-section-title"><span>02</span><div><b>Your writing canvas</b><small>Write, paste or edit your content here.</small></div><FileText size={18} /></div>
          <textarea className="writer-editor" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your message will appear here. You can also start writing or paste your own text…" aria-label="Writing editor" />
          <div className="writer-editor-footer"><span>{draft.trim() ? draft.trim().split(/\s+/).length : 0} words · {draft.length} characters</span><div><button type="button" className="writer-clear" onClick={() => { setDraft(""); setNotice("Writing canvas cleared."); }}><X size={15} /> Clear</button><button type="button" className="writer-copy" onClick={() => void copyDraft()}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy text"}</button></div></div>
          {notice && <div className="writer-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
        </div>
      </div>
      <div className="writer-bottom-note"><Sparkles size={16} /><span><b>More creative power is coming.</b> AI generation, rewriting, translation, templates and cloud documents are planned for the next development phases.</span></div>
    </section>
  );
}
