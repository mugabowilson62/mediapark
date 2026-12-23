import { useState } from "react";
import { Check, Copy, FileText, Languages, Sparkles, WandSparkles, X, Undo2, Search, Eraser, CaseSensitive, AlignLeft, SpellCheck, Shrink, Expand, RefreshCw, BookOpenText, ArrowLeftRight } from "lucide-react";

const purposes = ["Personal message", "Business letter", "Email", "Social media caption", "Advertisement", "Music announcement", "Video script", "Speech", "Story or poem"];
const tones = ["Friendly", "Professional", "Persuasive", "Warm", "Creative", "Formal"];
const languages = ["English", "Kinyarwanda", "French", "Swahili"];

export default function WriteMessage() {
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [purpose, setPurpose] = useState(purposes[0]);
  const [tone, setTone] = useState(tones[0]);
  const [language, setLanguage] = useState(languages[0]);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState("English");
  const [targetLanguage, setTargetLanguage] = useState("Kinyarwanda");
  const [translationInput, setTranslationInput] = useState("");
  const [translationOutput, setTranslationOutput] = useState("");

  const updateDraft = (next: string) => { setHistory((previous) => [...previous.slice(-19), draft]); setDraft(next); };
  const localEdit = (label: string, transform: (text: string) => string) => {
    if (!draft.trim()) { setNotice("Write or paste text into the canvas first."); return; }
    const next = transform(draft);
    if (next === draft) { setNotice("There is nothing to change with that tool."); return; }
    updateDraft(next); setNotice(label);
  };
  const unavailableAiTool = (tool: string) => setNotice(tool + " needs the AI engine. The provider connection is postponed until the final integration phase. Your text remains in the editor.");
  const undo = () => {
    if (!history.length) { setNotice("There is no previous edit to undo."); return; }
    setDraft(history[history.length - 1]); setHistory((previous) => previous.slice(0, -1)); setNotice("Last editor change undone.");
  };
  const copyDraft = async () => {
    if (!draft.trim()) { setNotice("Write or paste some text before copying."); return; }
    try { await navigator.clipboard.writeText(draft); setCopied(true); setNotice("Your writing has been copied."); window.setTimeout(() => setCopied(false), 1800); }
    catch { setNotice("Clipboard access is unavailable. Select the text and copy it manually."); }
  };
  const replaceAll = () => {
    if (!findText) { setNotice("Enter the text you want to find."); return; }
    if (!draft.includes(findText)) { setNotice("That text was not found in the canvas."); return; }
    updateDraft(draft.split(findText).join(replaceText)); setNotice("All matching text has been replaced.");
  };
  const swapLanguages = () => {
    setSourceLanguage(targetLanguage); setTargetLanguage(sourceLanguage);
    setTranslationInput(translationOutput || translationInput); setTranslationOutput("");
  };
  const useDraftForTranslation = () => {
    if (!draft.trim()) { setNotice("Your writing canvas is empty."); return; }
    setTranslationInput(draft); setTranslationOutput(""); setNotice("Writing copied into the translation source.");
  };
  const copyTranslation = async () => {
    if (!translationOutput.trim()) { setNotice("There is no translated text to copy yet."); return; }
    try { await navigator.clipboard.writeText(translationOutput); setNotice("Translation copied."); }
    catch { setNotice("Clipboard access is unavailable. Select the translated text and copy it manually."); }
  };
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  return <section className="writer-page" aria-labelledby="writer-title">
    <div className="writer-heading"><div><div className="writer-eyebrow"><Sparkles size={14}/> MPARK CREATIVE TOOLS</div><h1 id="writer-title">Write <span>Message</span></h1><p>Turn your ideas into clear, thoughtful words.</p></div><div className="writer-heading-mark"><WandSparkles size={27}/></div></div>
    <div className="writer-workspace">
      <div className="writer-controls">
        <div className="writer-section-title"><span>01</span><div><b>Set up your writing</b><small>Choose what you want to create.</small></div></div>
        <label className="writer-field"><span>Writing purpose</span><select value={purpose} onChange={(e) => setPurpose(e.target.value)}>{purposes.map((item) => <option key={item}>{item}</option>)}</select></label>
        <div className="writer-control-grid"><label className="writer-field"><span>Tone</span><select value={tone} onChange={(e) => setTone(e.target.value)}>{tones.map((item) => <option key={item}>{item}</option>)}</select></label><label className="writer-field"><span>Language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <label className="writer-field"><span>Your instructions</span><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} maxLength={4000} placeholder="Describe what you want to write. Include the audience, key details and the result you want…"/></label>
        <div className="writer-prompt-hint"><Languages size={15}/> Selected language: {language} · {prompt.length}/4,000</div>
        <button className="writer-generate" type="button" onClick={() => unavailableAiTool("Generate writing")}><Sparkles size={17}/> Generate writing <span>AI LATER</span></button>
        <p className="writer-privacy-note">The AI provider connection is postponed. You can still write, paste, format and edit text locally in this workspace.</p>
      </div>
      <div className="writer-editor-panel">
        <div className="writer-section-title"><span>02</span><div><b>Your writing canvas</b><small>Review and edit your content.</small></div><FileText size={18}/></div>
        <div className="writer-edit-toolbar" role="toolbar" aria-label="Writing tools">
          <button type="button" onClick={undo} disabled={!history.length}><Undo2 size={15}/> Undo</button>
          <button type="button" onClick={() => localEdit("Extra spaces and blank lines cleaned.", (text) => text.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n\n").trim())}><Eraser size={15}/> Clean format</button>
          <button type="button" onClick={() => localEdit("Text changed to sentence case.", (text) => text.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, lead: string, letter: string) => lead + letter.toUpperCase()))}><CaseSensitive size={15}/> Sentence case</button>
          <button type="button" onClick={() => localEdit("Paragraph spacing normalized.", (text) => text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim())}><AlignLeft size={15}/> Paragraphs</button>
          <button type="button" onClick={() => setShowFindReplace((value) => !value)}><Search size={15}/> Find & replace</button>
        </div>
        {showFindReplace && <div className="writer-find-replace"><label><span>Find</span><input value={findText} onChange={(event) => setFindText(event.target.value)} placeholder="Text to find"/></label><label><span>Replace with</span><input value={replaceText} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replacement text"/></label><button type="button" onClick={replaceAll}>Replace all</button></div>}
        <textarea className="writer-editor" value={draft} onChange={(e) => updateDraft(e.target.value)} placeholder="Start writing or paste your text here. Local editing tools are ready…" aria-label="Writing editor"/>
        <div className="writer-editor-footer"><span>{wordCount} words · {draft.length} characters</span><div><button type="button" className="writer-clear" onClick={() => { updateDraft(""); setNotice("Writing canvas cleared."); }}><X size={15}/> Clear</button><button type="button" className="writer-copy" onClick={() => void copyDraft()}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? "Copied" : "Copy text"}</button></div></div>
        <div className="writer-ai-tools"><div className="writer-ai-tools-heading"><b>AI editing tools</b><span>Activate after provider connection</span></div><div className="writer-ai-tool-grid">
          <button type="button" onClick={() => unavailableAiTool("Rewrite")}><RefreshCw size={15}/> Rewrite</button><button type="button" onClick={() => unavailableAiTool("Grammar fix")}><SpellCheck size={15}/> Grammar fix</button><button type="button" onClick={() => unavailableAiTool("Shorten")}><Shrink size={15}/> Shorten</button><button type="button" onClick={() => unavailableAiTool("Expand")}><Expand size={15}/> Expand</button><button type="button" onClick={() => unavailableAiTool("Summarize")}><BookOpenText size={15}/> Summarize</button><button type="button" onClick={() => unavailableAiTool("Change tone")}><WandSparkles size={15}/> Change tone</button>
        </div></div>
        {notice && <div className="writer-notice" role="status" aria-live="polite">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
      </div>
    </div>
    <section className="writer-translation" aria-labelledby="writer-translation-title">
      <div className="writer-translation-heading"><div><span>PHASE 4 · LANGUAGE TOOLS</span><h2 id="writer-translation-title"><Languages size={20}/> Translation workspace</h2><p>Prepare text and choose the languages for translation.</p></div><button type="button" onClick={useDraftForTranslation}>Use canvas text</button></div>
      <div className="writer-translation-languages">
        <label><span>From</span><select value={sourceLanguage} onChange={(event) => { setSourceLanguage(event.target.value); setTranslationOutput(""); }}>{languages.map((item) => <option key={item}>{item}</option>)}</select></label>
        <button type="button" className="writer-language-swap" onClick={swapLanguages} aria-label="Swap languages"><ArrowLeftRight size={18}/></button>
        <label><span>To</span><select value={targetLanguage} onChange={(event) => { setTargetLanguage(event.target.value); setTranslationOutput(""); }}>{languages.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>
      <div className="writer-translation-grid">
        <label><span>Original text</span><textarea value={translationInput} onChange={(event) => setTranslationInput(event.target.value)} maxLength={12000} placeholder="Paste or type the text you want to translate…"/><small>{translationInput.length}/12,000 characters</small></label>
        <label><span>Translated text</span><textarea value={translationOutput} onChange={(event) => setTranslationOutput(event.target.value)} placeholder="Your translation will appear here when the translation engine is connected…"/><small>Output can be reviewed and edited here.</small></label>
      </div>
      <div className="writer-translation-actions"><button type="button" className="writer-translate-button" onClick={() => unavailableAiTool("Translation from " + sourceLanguage + " to " + targetLanguage)}><Languages size={16}/> Translate text <span>ENGINE LATER</span></button><button type="button" onClick={() => void copyTranslation()}><Copy size={15}/> Copy translation</button><button type="button" onClick={() => { setTranslationInput(""); setTranslationOutput(""); setNotice("Translation workspace cleared."); }}><X size={15}/> Clear</button></div>
      <p className="writer-translation-note">English, Kinyarwanda, French and Swahili are available as language selections. Actual translation is not simulated: the translation engine will be connected during the final AI integration phase.</p>
    </section>
    <div className="writer-bottom-note"><Sparkles size={16}/><span><b>Phase 4 · Translation workspace.</b> Language selection, source text, editable output, language swapping and copy controls are ready. Automatic translation will activate during the final provider integration phase.</span></div>
  </section>;
}
