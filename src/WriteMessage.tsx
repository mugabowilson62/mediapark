import { useEffect, useState } from "react";
import { Check, Copy, FileText, Languages, Sparkles, WandSparkles, X, Undo2, Search, Eraser, CaseSensitive, AlignLeft, SpellCheck, Shrink, Expand, RefreshCw, BookOpenText, ArrowLeftRight } from "lucide-react";

type SavedDocument = { id: string; title: string; content: string; folder: string; updatedAt: number; };
const DOCUMENTS_KEY = "mediapark.writer.documents.v1";
const purposes = ["Personal message", "Business letter", "Email", "Social media caption", "Advertisement", "Music announcement", "Video script", "Speech", "Story or poem"];
const tones = ["Friendly", "Professional", "Persuasive", "Warm", "Creative", "Formal"];
const languages = ["English", "Kinyarwanda", "French", "Swahili"];
const templateGroups = [
  { category: "Business", items: [
    { title: "Business introduction", purpose: "Business letter", text: "Subject: Introduction\n\nHello [Name],\n\nI’m reaching out to introduce [business or service]. We focus on [main value] and help [audience] achieve [benefit].\n\nI would welcome the opportunity to discuss how we could work together.\n\nKind regards,\n[Your name]" },
    { title: "Project proposal", purpose: "Business letter", text: "Subject: Proposal for [project]\n\nOverview\n[Briefly describe the project and its goal.]\n\nObjectives\n- [Objective one]\n- [Objective two]\n\nApproach and timeline\n[Describe the main steps and expected dates.]\n\nResources or budget\n[Add requirements and estimated costs.]\n\nNext steps\n[State the decision or meeting requested.]" },
    { title: "Meeting request", purpose: "Email", text: "Subject: Meeting request — [topic]\n\nHello [Name],\n\nCould we arrange a meeting to discuss [topic]? I am available [suggest times]. Please let me know what works for you.\n\nThank you,\n[Your name]" }
  ]},
  { category: "Education", items: [
    { title: "Study notes", purpose: "Speech", text: "Topic: [Topic]\n\nKey idea\n[Explain the main concept in your own words.]\n\nImportant points\n1. [Point one and explanation]\n2. [Point two and explanation]\n3. [Point three and explanation]\n\nExample\n[Add a practical example.]\n\nQuick review\n[Write a short summary and questions to revise.]" },
    { title: "Essay outline", purpose: "Story or poem", text: "Title: [Essay title]\n\nIntroduction\n- Background: [context]\n- Main argument: [thesis]\n\nBody paragraph 1\n- Main point: [point]\n- Evidence or example: [support]\n\nBody paragraph 2\n- Main point: [point]\n- Evidence or example: [support]\n\nConclusion\n- Restate the argument and summarize the key ideas." }
  ]},
  { category: "Music & media", items: [
    { title: "Music release announcement", purpose: "Music announcement", text: "NEW MUSIC ALERT!\n\n[Artist name] presents [Song title].\n\nA fresh sound about [theme or story]. Listen, share your thoughts and support the music.\n\nAvailable: [release date and platforms]\n\n#NewMusic #[ArtistName]" },
    { title: "Video script", purpose: "Video script", text: "VIDEO TITLE: [Title]\n\nHOOK\n[Open with a question, surprising fact or clear promise.]\n\nINTRODUCTION\n[Introduce yourself and the topic.]\n\nMAIN CONTENT\n1. [First key point]\n2. [Second key point]\n3. [Third key point]\n\nCLOSING\n[Summarize and invite viewers to take one clear action.]" }
  ]},
  { category: "Marketing & social", items: [
    { title: "Product promotion", purpose: "Advertisement", text: "Meet [product or service] — made to help you [main benefit].\n\nWhy choose it?\n- [Benefit one]\n- [Benefit two]\n- [Benefit three]\n\nFind out more: [contact or link]\n\n[Clear call to action]" },
    { title: "Social media caption", purpose: "Social media caption", text: "[Start with an engaging line or question.]\n\n[Share the main message in one or two short sentences.]\n\n[Invite people to comment, share or learn more.]\n\n#[RelevantHashtag] #[SecondHashtag]" }
  ]},
  { category: "Personal & creative", items: [
    { title: "Thank-you message", purpose: "Personal message", text: "Hello [Name],\n\nThank you for [specific reason]. I truly appreciate the time, effort and kindness you shared. It made a meaningful difference.\n\nWishing you all the best,\n[Your name]" },
    { title: "Short story starter", purpose: "Story or poem", text: "Title: [Title]\n\nThe day [main character] discovered [something unusual], everything began to change. At first, [describe the situation]. But then [introduce a challenge or surprise].\n\n[Continue with the character’s choices, what they learn and how the story ends.]" },
    { title: "Speech outline", purpose: "Speech", text: "Title: [Speech title]\n\nOpening\n[Welcome the audience and introduce the topic.]\n\nMain message\n[State the central idea.]\n\nThree key points\n1. [Point one]\n2. [Point two]\n3. [Point three]\n\nClosing\n[Summarize the message and end with a memorable thought.]" }
  ]}
];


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
  const [templateCategory, setTemplateCategory] = useState("All");
  const [documents, setDocuments] = useState<SavedDocument[]>(() => { try { const saved = localStorage.getItem(DOCUMENTS_KEY); return saved ? JSON.parse(saved) as SavedDocument[] : []; } catch { return []; } });
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [documentSearch, setDocumentSearch] = useState("");
  const [documentFolder, setDocumentFolder] = useState("General");
  const [documentTitle, setDocumentTitle] = useState("Untitled document");
  const [showDocuments, setShowDocuments] = useState(true);
  useEffect(() => { try { localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(documents)); } catch { setNotice("Device storage is full. Export or delete an old document to free space."); } }, [documents]);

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

  const saveDocument = () => { if (!draft.trim()) { setNotice("Write some content before saving a document."); return; } const now = Date.now(); const id = activeDocumentId || (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(now)); const next: SavedDocument = { id, title: documentTitle.trim() || "Untitled document", content: draft, folder: documentFolder, updatedAt: now }; setDocuments(previous => [next, ...previous.filter(item => item.id !== id)]); setActiveDocumentId(id); setNotice("Document saved on this device."); };
  const createDocument = () => { setDraft(""); setActiveDocumentId(null); setDocumentTitle("Untitled document"); setDocumentFolder("General"); setHistory([]); setNotice("New document started. Save it when ready."); };
  const openDocument = (item: SavedDocument) => { setDraft(item.content); setActiveDocumentId(item.id); setDocumentTitle(item.title); setDocumentFolder(item.folder); setHistory([]); setNotice("Opened " + item.title + "."); };
  const renameDocument = (item: SavedDocument) => { const nextTitle = window.prompt("Rename document", item.title); if (nextTitle?.trim()) setDocuments(previous => previous.map(doc => doc.id === item.id ? { ...doc, title: nextTitle.trim(), updatedAt: Date.now() } : doc)); };
  const deleteDocument = (item: SavedDocument) => { if (!window.confirm("Delete " + item.title + "? This cannot be undone.")) return; setDocuments(previous => previous.filter(doc => doc.id !== item.id)); if (activeDocumentId === item.id) { setActiveDocumentId(null); setDraft(""); setDocumentTitle("Untitled document"); } setNotice("Document deleted from this device."); };
  const exportDocument = (item: SavedDocument) => { const blob = new Blob([item.content], { type: "text/plain;charset=utf-8" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = (item.title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "document") + ".txt"; link.click(); URL.revokeObjectURL(url); };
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
    <section className="writer-documents" aria-labelledby="writer-documents-title"><div className="writer-documents-head"><div><span>PHASE 6 · DOCUMENT MANAGEMENT</span><h2 id="writer-documents-title"><FileText size={20}/> My documents</h2><p>Save, organise, find, reopen and export your writing on this device.</p></div><button type="button" onClick={createDocument}>+ New document</button></div><div className="writer-documents-actions"><label><span>Document title</span><input value={documentTitle} onChange={event => setDocumentTitle(event.target.value)} maxLength={100}/></label><label><span>Folder</span><select value={documentFolder} onChange={event => setDocumentFolder(event.target.value)}><option>General</option><option>Business</option><option>Education</option><option>Music & media</option><option>Marketing</option><option>Personal</option></select></label><button type="button" onClick={saveDocument}>Save document</button></div><div className="writer-documents-search"><Search size={16}/><input value={documentSearch} onChange={event => setDocumentSearch(event.target.value)} placeholder="Search your saved documents…"/><span>{documents.length} saved</span></div><div className="writer-documents-list">{documents.filter(item => (item.title + " " + item.content + " " + item.folder).toLowerCase().includes(documentSearch.toLowerCase())).sort((a,b)=>b.updatedAt-a.updatedAt).map(item => <article key={item.id} className="writer-document-card"><div><b>{item.title}</b><small>{item.folder} · {new Date(item.updatedAt).toLocaleString()} · {item.content.trim().split(/\\s+/).filter(Boolean).length} words</small><p>{item.content.slice(0,150)}{item.content.length>150?"…":""}</p></div><div><button type="button" onClick={()=>openDocument(item)}>Open</button><button type="button" onClick={()=>renameDocument(item)}>Rename</button><button type="button" onClick={()=>exportDocument(item)}>Export TXT</button><button type="button" onClick={()=>deleteDocument(item)}>Delete</button></div></article>)}{documents.length===0 && <p className="writer-documents-empty">No saved documents yet. Write something above and choose “Save document”.</p>}</div><p className="writer-documents-note">Autosaves the document library after each library change. These documents are stored in this browser on this device; cloud and cross-device account sync are not enabled in this phase.</p></section>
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
    <section className="writer-templates" aria-labelledby="writer-templates-title">
      <div className="writer-templates-heading"><div><span>PHASE 5 · READY-TO-EDIT STARTERS</span><h2 id="writer-templates-title"><FileText size={20}/> Writing templates</h2><p>Choose a starter, then personalize it in your writing canvas.</p></div></div>
      <div className="writer-template-categories" role="group" aria-label="Template categories">
        {["All", ...templateGroups.map((group) => group.category)].map((category) => <button type="button" key={category} className={templateCategory === category ? "active" : ""} aria-pressed={templateCategory === category} onClick={() => setTemplateCategory(category)}>{category}</button>)}
      </div>
      <div className="writer-template-grid">
        {templateGroups.filter((group) => templateCategory === "All" || group.category === templateCategory).flatMap((group) => group.items.map((item) => <article className="writer-template-card" key={item.title}><span>{group.category}</span><h3>{item.title}</h3><p>Starter template · {item.purpose}</p><button type="button" onClick={() => { updateDraft(item.text); setPurpose(item.purpose); setNotice(item.title + " loaded into your writing canvas. Replace the [bracketed] notes with your own details."); }}>Use template <span>→</span></button></article>))}
      </div>
      <p className="writer-template-note">Templates are editable starting points, not finished advice or factual claims. Replace every [bracketed] placeholder and check details before sharing.</p>
    </section>
    <div className="writer-bottom-note"><Sparkles size={16}/><span><b>Phase 5 · Writing templates.</b> Language selection, source text, editable output, language swapping and copy controls are ready. Automatic translation will activate during the final provider integration phase.</span></div>
  </section>;
}
