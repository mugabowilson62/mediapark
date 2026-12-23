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


const safeFileName = (title: string) => (title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "document").replace(/\s+/g, "-").slice(0, 80);
const downloadBlob = (blob: Blob, filename: string) => { const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); };
const xmlEscape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\x27/g, "&apos;");
const crc32 = (bytes: Uint8Array) => { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320); } return (crc ^ 0xffffffff) >>> 0; };
const makeZip = (files: { name: string; content: string }[]) => { const encoder=new TextEncoder(); const local:Uint8Array[]=[]; const central:Uint8Array[]=[]; let offset=0; const u16=(v:DataView,a:number,n:number)=>v.setUint16(a,n,true); const u32=(v:DataView,a:number,n:number)=>v.setUint32(a,n>>>0,true); for(const file of files){const name=encoder.encode(file.name);const data=encoder.encode(file.content);const crc=crc32(data);const h=new Uint8Array(30+name.length);const v=new DataView(h.buffer);u32(v,0,0x04034b50);u16(v,4,20);u32(v,14,crc);u32(v,18,data.length);u32(v,22,data.length);u16(v,26,name.length);h.set(name,30);local.push(h,data);const ch=new Uint8Array(46+name.length);const cv=new DataView(ch.buffer);u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u32(cv,16,crc);u32(cv,20,data.length);u32(cv,24,data.length);u16(cv,28,name.length);u32(cv,42,offset);ch.set(name,46);central.push(ch);offset+=h.length+data.length;}const centralSize=central.reduce((s,p)=>s+p.length,0);const end=new Uint8Array(22);const ev=new DataView(end.buffer);u32(ev,0,0x06054b50);u16(ev,8,files.length);u16(ev,10,files.length);u32(ev,12,centralSize);u32(ev,16,offset);const parts=[...local,...central,end];const total=parts.reduce((sum,part)=>sum+part.length,0);const merged=new Uint8Array(total);let cursor=0;for(const part of parts){merged.set(part,cursor);cursor+=part.length;}return new Blob([merged.buffer],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}); };
const makeDocx = (title:string,content:string) => { const paragraphs=content.replace(/\r\n/g,"\n").split("\n").map(line=>"<w:p><w:r><w:t xml:space=\"preserve\">"+xmlEscape(line)+"</w:t></w:r></w:p>").join(""); const doc="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body><w:p><w:pPr><w:pStyle w:val=\"Title\"/></w:pPr><w:r><w:t>"+xmlEscape(title)+"</w:t></w:r></w:p>"+paragraphs+"<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/><w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" w:left=\"1440\"/></w:sectPr></w:body></w:document>"; return makeZip([{name:"[Content_Types].xml",content:"<?xml version=\"1.0\" encoding=\"UTF-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>"},{name:"_rels/.rels",content:"<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>"},{name:"word/document.xml",content:doc}]); };
const makePdf = (title:string,content:string) => { const clean=(s:string)=>s.normalize("NFKD").replace(/[^\x20-\x7e]/g,"?").replace(/([\\()])/g,"\\$1"); const lines=[title,"",...content.replace(/\r\n/g,"\n").split("\n").flatMap(line=>{const words=line.split(/\s+/);const out:string[]=[];let current="";for(const word of words){const next=current?current+" "+word:word;if(next.length>88&&current){out.push(current);current=word;}else current=next;}out.push(current);return out;})];const pages:string[][]=[];for(let i=0;i<lines.length;i+=48)pages.push(lines.slice(i,i+48));if(!pages.length)pages.push([""]);const objects:string[]=[];const pageIds=pages.map((_,i)=>4+i*2);objects[1]="<< /Type /Catalog /Pages 2 0 R >>";objects[2]="<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pages.length+" >>";objects[3]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";pages.forEach((page,i)=>{const stream=["BT","/F1 10 Tf","50 790 Td","14 TL",...page.flatMap((line,j)=>[(j===0&&i===0?"/F1 16 Tf":""),"("+clean(line)+") Tj","T*"].filter(Boolean)),"ET"].join("\n");const sid=5+i*2;objects[4+i*2]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents "+sid+" 0 R >>";objects[sid]="<< /Length "+new TextEncoder().encode(stream).length+" >>\nstream\n"+stream+"\nendstream";});let pdf="%PDF-1.4\n";const offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=new TextEncoder().encode(pdf).length;pdf+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}const xref=new TextEncoder().encode(pdf).length;pdf+="xref\n0 "+objects.length+"\n0000000000 65535 f \n";for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";pdf+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";return new Blob([pdf],{type:"application/pdf"}); };
export default function WriteMessage() {
  const [activePanel, setActivePanel] = useState<"write" | "edit" | "translate" | "templates" | "documents" | "export">("write");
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
  const exportDocument = (item: SavedDocument, format: "txt" | "pdf" | "docx" = "txt") => { const base=safeFileName(item.title); if(format==="pdf") downloadBlob(makePdf(item.title,item.content),base+".pdf"); else if(format==="docx") downloadBlob(makeDocx(item.title,item.content),base+".docx"); else downloadBlob(new Blob([item.content],{type:"text/plain;charset=utf-8"}),base+".txt"); setNotice("Document exported as "+format.toUpperCase()+"."); };
  const exportCurrent = (format: "txt" | "pdf" | "docx") => { if(!draft.trim()){setNotice("Write something before exporting.");return;} exportDocument({id:activeDocumentId||"current",title:documentTitle,content:draft,folder:documentFolder,updatedAt:Date.now()},format); };
  const shareCurrent = async () => { if(!draft.trim()){setNotice("Write something before sharing.");return;} const file=new File([draft],safeFileName(documentTitle)+".txt",{type:"text/plain"}); try { if(navigator.canShare?.({files:[file]}) && navigator.share){await navigator.share({title:documentTitle,text:"Shared from MPark AI Writer",files:[file]});setNotice("Share sheet opened.");} else {await copyDraft();setNotice("File sharing is unavailable here. Text copied instead; use Export to save a file.");} } catch(error) { if(error instanceof Error && error.name==="AbortError") return; setNotice("Sharing could not start. Try exporting the document instead."); } };
  return <section className="writer-page" aria-labelledby="writer-title">
    <div className="writer-heading"><div><div className="writer-eyebrow"><Sparkles size={14}/> MPARK CREATIVE TOOLS</div><h1 id="writer-title">Write <span>Message</span></h1><p>Turn your ideas into clear, thoughtful words.</p></div><div className="writer-heading-mark"><WandSparkles size={27}/></div></div>
    <nav className="writer-tabs" aria-label="Writer workspaces">
      {[["write","Write"],["edit","Edit"],["translate","Translate"],["templates","Templates"],["documents","Documents"],["export","Export"]].map(([key,label]) => <button type="button" key={key} className={activePanel===key ? "active" : ""} aria-pressed={activePanel===key} onClick={() => setActivePanel(key as typeof activePanel)}>{label}</button>)}
    </nav>
    {notice && <div className="writer-notice writer-global-notice" role="status" aria-live="polite">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
    <div className="writer-panel-content">
    {activePanel === "write" && <div className="writer-workspace writer-write-panel">
      <div className="writer-controls">
        <div className="writer-section-title"><span>01</span><div><b>Set up your writing</b><small>Choose what you want to create.</small></div></div>
        <label className="writer-field"><span>Writing purpose</span><select value={purpose} onChange={(e) => setPurpose(e.target.value)}>{purposes.map((item) => <option key={item}>{item}</option>)}</select></label>
        <div className="writer-control-grid"><label className="writer-field"><span>Tone</span><select value={tone} onChange={(e) => setTone(e.target.value)}>{tones.map((item) => <option key={item}>{item}</option>)}</select></label><label className="writer-field"><span>Language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <label className="writer-field"><span>Your instructions</span><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} maxLength={4000} placeholder="Describe what you want to write. Include the audience, key details and the result you want…"/></label>
        <div className="writer-prompt-hint"><Languages size={15}/> Selected language: {language} · {prompt.length}/4,000</div>
        <button className="writer-generate" type="button" onClick={() => unavailableAiTool("Generate writing")}><Sparkles size={17}/> Generate writing <span>AI LATER</span></button>
        <p className="writer-privacy-note">The AI provider connection is postponed. You can still write, paste, format and edit text locally in this workspace.</p>
      </div>
    </div>}
    {activePanel === "edit" && <div className="writer-editor-panel">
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
        <div className="writer-editor-footer"><span>{wordCount} words · {draft.length} characters</span><div><button type="button" className="writer-clear" onClick={() => { updateDraft(""); setNotice("Writing canvas cleared."); }}><X size={15}/> Clear</button><button type="button" className="writer-copy" onClick={() => void copyDraft()}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? "Copied" : "Copy text"}</button><button type="button" className="writer-export" onClick={() => exportCurrent("pdf")}>PDF</button><button type="button" className="writer-export" onClick={() => exportCurrent("docx")}>Word</button><button type="button" className="writer-export" onClick={() => void shareCurrent()}>Share</button></div></div>
        <div className="writer-ai-tools"><div className="writer-ai-tools-heading"><b>AI editing tools</b><span>Activate after provider connection</span></div><div className="writer-ai-tool-grid">
          <button type="button" onClick={() => unavailableAiTool("Rewrite")}><RefreshCw size={15}/> Rewrite</button><button type="button" onClick={() => unavailableAiTool("Grammar fix")}><SpellCheck size={15}/> Grammar fix</button><button type="button" onClick={() => unavailableAiTool("Shorten")}><Shrink size={15}/> Shorten</button><button type="button" onClick={() => unavailableAiTool("Expand")}><Expand size={15}/> Expand</button><button type="button" onClick={() => unavailableAiTool("Summarize")}><BookOpenText size={15}/> Summarize</button><button type="button" onClick={() => unavailableAiTool("Change tone")}><WandSparkles size={15}/> Change tone</button>
        </div></div>
      </div>}
    {activePanel === "documents" && <section className="writer-documents" aria-labelledby="writer-documents-title"><div className="writer-documents-head"><div><span>PHASE 6 · DOCUMENT MANAGEMENT</span><h2 id="writer-documents-title"><FileText size={20}/> My documents</h2><p>Save, organise, find, reopen and export your writing on this device.</p></div><button type="button" onClick={createDocument}>+ New document</button></div><div className="writer-documents-actions"><label><span>Document title</span><input value={documentTitle} onChange={event => setDocumentTitle(event.target.value)} maxLength={100}/></label><label><span>Folder</span><select value={documentFolder} onChange={event => setDocumentFolder(event.target.value)}><option>General</option><option>Business</option><option>Education</option><option>Music & media</option><option>Marketing</option><option>Personal</option></select></label><button type="button" onClick={saveDocument}>Save document</button></div><div className="writer-documents-search"><Search size={16}/><input value={documentSearch} onChange={event => setDocumentSearch(event.target.value)} placeholder="Search your saved documents…"/><span>{documents.length} saved</span></div><div className="writer-documents-list">{documents.filter(item => (item.title + " " + item.content + " " + item.folder).toLowerCase().includes(documentSearch.toLowerCase())).sort((a,b)=>b.updatedAt-a.updatedAt).map(item => <article key={item.id} className="writer-document-card"><div><b>{item.title}</b><small>{item.folder} · {new Date(item.updatedAt).toLocaleString()} · {item.content.trim().split(/\\s+/).filter(Boolean).length} words</small><p>{item.content.slice(0,150)}{item.content.length>150?"…":""}</p></div><div><button type="button" onClick={()=>openDocument(item)}>Open</button><button type="button" onClick={()=>renameDocument(item)}>Rename</button><button type="button" onClick={()=>exportDocument(item,"txt")}>TXT</button><button type="button" onClick={()=>exportDocument(item,"pdf")}>PDF</button><button type="button" onClick={()=>exportDocument(item,"docx")}>Word</button><button type="button" onClick={()=>deleteDocument(item)}>Delete</button></div></article>)}{documents.length===0 && <p className="writer-documents-empty">No saved documents yet. Write something above and choose “Save document”.</p>}</div><p className="writer-documents-note">Autosaves the document library after each library change. These documents are stored in this browser on this device; cloud and cross-device account sync are not enabled in this phase.</p></section>}
    {activePanel === "translate" && <section className="writer-translation" aria-labelledby="writer-translation-title">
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
    </section>}
    {activePanel === "templates" && <section className="writer-templates" aria-labelledby="writer-templates-title">
      <div className="writer-templates-heading"><div><span>PHASE 5 · READY-TO-EDIT STARTERS</span><h2 id="writer-templates-title"><FileText size={20}/> Writing templates</h2><p>Choose a starter, then personalize it in your writing canvas.</p></div></div>
      <div className="writer-template-categories" role="group" aria-label="Template categories">
        {["All", ...templateGroups.map((group) => group.category)].map((category) => <button type="button" key={category} className={templateCategory === category ? "active" : ""} aria-pressed={templateCategory === category} onClick={() => setTemplateCategory(category)}>{category}</button>)}
      </div>
      <div className="writer-template-grid">
        {templateGroups.filter((group) => templateCategory === "All" || group.category === templateCategory).flatMap((group) => group.items.map((item) => <article className="writer-template-card" key={item.title}><span>{group.category}</span><h3>{item.title}</h3><p>Starter template · {item.purpose}</p><button type="button" onClick={() => { updateDraft(item.text); setPurpose(item.purpose); setNotice(item.title + " loaded into your writing canvas. Replace the [bracketed] notes with your own details."); }}>Use template <span>→</span></button></article>))}
      </div>
      <p className="writer-template-note">Templates are editable starting points, not finished advice or factual claims. Replace every [bracketed] placeholder and check details before sharing.</p>
    </section>}
    {activePanel === "export" && <section className="writer-export-panel" aria-labelledby="writer-export-title"><div className="writer-templates-heading"><div><span>PHASE 7 · EXPORT & SHARING</span><h2 id="writer-export-title"><FileText size={20}/> Export your writing</h2><p>Save the current canvas in a format you can open or share.</p></div></div><div className="writer-export-actions"><button type="button" onClick={() => exportCurrent("pdf")}>Export PDF</button><button type="button" onClick={() => exportCurrent("docx")}>Export Word (.docx)</button><button type="button" onClick={() => exportCurrent("txt")}>Export TXT</button><button type="button" onClick={() => void shareCurrent()}>Share from Android</button><button type="button" onClick={() => void copyDraft()}>Copy text</button></div><p className="writer-documents-note">Exports use the current writing canvas. If it is empty, open Edit and add text first. Android sharing depends on browser and device support.</p></section>}
    </div>
    <div className="writer-bottom-note"><Sparkles size={16}/><span><b>Phase 5 · Writing templates.</b> Language selection, source text, editable output, language swapping and copy controls are ready. Automatic translation will activate during the final provider integration phase.</span></div>
  </section>;
}
