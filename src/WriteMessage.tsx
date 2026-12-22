import { useState } from "react";
import { Check, Copy, FileText, Languages, LoaderCircle, Sparkles, WandSparkles, X } from "lucide-react";
import { supabase } from "./lib/supabase";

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
  const [generating, setGenerating] = useState(false);

  const generateDraft = async () => {
    if (!prompt.trim()) { setNotice("Describe what you want MPark AI Writer to create first."); return; }
    if (prompt.trim().length > 4000) { setNotice("Please keep your instructions under 4,000 characters."); return; }
    setGenerating(true);
    setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("mediapark-ai-writer", {
        body: { action: "generate", purpose, tone, language, instructions: prompt.trim() },
      });
      if (error) throw error;
      if (!data?.text || typeof data.text !== "string") throw new Error(data?.error || "The AI service returned an empty draft.");
      setDraft(data.text);
      setNotice("Your first draft is ready. Review and edit it before using it.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "The writing service could not complete your request.";
      setNotice(message.includes("Failed to send") || message.includes("fetch") ? "Could not reach the writing service. Check your connection and try again." : message);
    } finally {
      setGenerating(false);
    }
  };

  const copyDraft = async () => {
    if (!draft.trim()) { setNotice("Generate or write some text before copying."); return; }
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
          <p>Turn your ideas into clear, thoughtful words with MPark AI.</p>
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
          <label className="writer-field"><span>Your instructions</span><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} maxLength={4000} placeholder="Describe what you want to write. Include the audience, key details and the result you want…" /></label>
          <div className="writer-prompt-hint"><Languages size={15} /> Selected language: {language} · {prompt.length}/4,000</div>
          <button className="writer-generate" type="button" onClick={() => void generateDraft()} disabled={generating}>
            {generating ? <LoaderCircle size={17} className="writer-spin" /> : <Sparkles size={17} />}
            {generating ? "Creating your draft…" : "Generate writing"}
            {!generating && <span>AI</span>}
          </button>
          <p className="writer-privacy-note">Your request is processed securely through MediaPark's server-side AI connection. Do not include passwords or private account details.</p>
        </div>
        <div className="writer-editor-panel">
          <div className="writer-section-title"><span>02</span><div><b>Your writing canvas</b><small>Review, edit and make the draft your own.</small></div><FileText size={18} /></div>
          <textarea className="writer-editor" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your AI-generated draft will appear here. You can also start writing or paste your own text…" aria-label="Writing editor" />
          <div className="writer-editor-footer"><span>{draft.trim() ? draft.trim().split(/\s+/).length : 0} words · {draft.length} characters</span><div><button type="button" className="writer-clear" onClick={() => { setDraft(""); setNotice("Writing canvas cleared."); }}><X size={15} /> Clear</button><button type="button" className="writer-copy" onClick={() => void copyDraft()}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy text"}</button></div></div>
          {notice && <div className="writer-notice" role="status" aria-live="polite">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
        </div>
      </div>
      <div className="writer-bottom-note"><Sparkles size={16} /><span><b>MPark AI Writer is taking shape.</b> This phase adds live draft generation. Rewriting, translation, templates and cloud documents will follow in later phases.</span></div>
    </section>
  );
}
