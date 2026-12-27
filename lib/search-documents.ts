const MARKER = "[[OMNVID_DOCUMENT_CONTEXT]]";
const CHUNK_SIZE = 3800, OVERLAP = 320, MAX_RELEVANT = 8;
export interface SearchDocumentAttachment { fileName: string; context: string; chunkCount: number; pageCount?: number }
export function isSearchDocument(file: File): boolean {
  return /\.(pdf|docx|xlsx|xls|pptx|txt|md|csv|json|html|xml|yaml|yml|log|ts|tsx|js|jsx|py|rs|java|c|cpp|h|sql)$/i.test(file.name) || file.type.startsWith("text/") || file.type === "application/pdf" || file.type.includes("wordprocessingml") || file.type.includes("spreadsheetml") || file.type.includes("presentationml");
}
export async function prepareSearchDocumentAttachment(file: File): Promise<SearchDocumentAttachment> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  let extracted = "", pageCount: number | undefined;
  if (ext === "pdf" || file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer(), useSystemFonts: true });
    const pdf = await loadingTask.promise;
    pageCount = pdf.numPages; const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) { const page = await pdf.getPage(n); const content = await page.getTextContent(); const text = content.items.map(item => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim(); pages.push(`[Page ${n}]\n${text || "[No selectable text. This page may be scanned and require OCR.]"}`); page.cleanup(); }
    await loadingTask.destroy(); extracted = pages.join("\n\n");
  } else if (ext === "docx" || file.type.includes("wordprocessingml")) {
    const mammoth = await import("mammoth"); extracted = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (["xlsx", "xls"].includes(ext) || file.type.includes("spreadsheetml")) {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellText: true, cellDates: true });
    extracted = workbook.SheetNames.map(name => { const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, raw: false, defval: "" }); return `[Sheet: ${name}]\n${rows.map((row,i)=>`Row ${i+1}: ${row.map(v=>String(v??"")).join(" | ")}`).join("\n")}`; }).join("\n\n");
  }
  else if (ext === "pptx" || file.type.includes("presentationml")) {
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const names = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name)).sort((a,b)=>Number(a.match(/slide(\d+)/i)?.[1])-Number(b.match(/slide(\d+)/i)?.[1]));
    const slides: string[] = [];
    for (let i=0;i<names.length;i++) { const xml=await zip.file(names[i])?.async("text"); if(!xml) continue; const parsed=new DOMParser().parseFromString(xml,"application/xml"); const text=Array.from(parsed.getElementsByTagName("a:t"),node=>node.textContent??"").join(" ").replace(/\s+/g," ").trim(); slides.push(`[Slide ${i+1}]\n${text}`); }
    pageCount=slides.length; extracted=slides.join("\n\n");
  } else if (["doc","ppt"].includes(ext)) throw new Error("This legacy Office format cannot be extracted in-browser. Save it as DOCX or PPTX and attach it again.");
  else extracted=await file.text();
  extracted=extracted.replace(/\u0000/g,"").replace(/\r\n?/g,"\n").trim();
  if(!extracted) throw new Error("No readable text was found. Scanned PDFs need OCR before their contents can be searched.");
  const chunks=splitChunks(extracted);
  const context=[MARKER,`File: ${file.name}`,`Extracted ${extracted.length.toLocaleString()} characters into ${chunks.length} chunks${pageCount?` across ${pageCount} pages or slides`:""}.`,...chunks.map((chunk,i)=>`[Chunk ${i+1}/${chunks.length}]\n${chunk}`)].join("\n\n");
  return {fileName:file.name,context,chunkCount:chunks.length,pageCount};
}
function splitChunks(text:string):string[] {
  const paragraphs=text.split(/\n{2,}/).map(v=>v.trim()).filter(Boolean), chunks:string[]=[]; let current="";
  for(const paragraph of paragraphs) for(const line of paragraph.split("\n")) {
    const next=current?`${current}\n${line}`:line;
    if(next.length>CHUNK_SIZE&&current){chunks.push(current);current=current.slice(-OVERLAP)+"\n"+line;} else current=next;
    while(current.length>CHUNK_SIZE){chunks.push(current.slice(0,CHUNK_SIZE));current=current.slice(CHUNK_SIZE-OVERLAP);}
  }
  if(current.trim()) chunks.push(current.trim()); return chunks;
}
/** Rank document chunks locally and send only the most relevant passages to the model. */
export function selectRelevantDocumentContext(context:string,query:string,contextWindow=16000):string {
  if(!context.startsWith(MARKER)) return context;
  const pattern=/\[Chunk (\d+)\/(\d+)\]\n([\s\S]*?)(?=\n\n\[Chunk \d+\/\d+\]\n|$)/g;
  const chunks=Array.from(context.matchAll(pattern),m=>({index:Number(m[1]),total:Number(m[2]),text:m[3].trim()}));
  if(!chunks.length) return context.slice(0,30000);
  const terms=[...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[])];
  const ranked=chunks.map(chunk=>{const lower=chunk.text.toLowerCase();const score=terms.reduce((sum,term)=>sum+(lower.split(term).length-1),0);return {...chunk,score};});
  const selected=terms.length?[...ranked].sort((a,b)=>b.score-a.score||a.index-b.index).filter(v=>v.score>0).slice(0,MAX_RELEVANT):ranked.slice(0,4);
  const budget=Math.max(5000,Math.min(24000,Math.floor(contextWindow*1.6)));
  const ordered:(typeof ranked[number])[]=[]; let used=0;
  for(const item of selected){if(used+item.text.length>budget&&ordered.length)continue;ordered.push(item);used+=item.text.length;}
  ordered.sort((a,b)=>a.index-b.index);
  return [context.slice(0,context.indexOf("[Chunk ")).trim(),`Relevant passages selected from ${chunks.length} chunks within the model context budget. Page, slide, sheet and row references are preserved. ${chunks.length-ordered.length} lower-ranked chunks were excluded from this request.`,...ordered.map(v=>`[Chunk ${v.index}/${v.total}]\n${v.text}`)].join("\n\n");
}
export function deriveDocumentSearchSeed(context:string):string {
  if(!context.startsWith(MARKER)) return context.replace(/\s+/g," ").trim().slice(0,100);
  const first=context.match(/\[Chunk 1\/\d+\]\n([\s\S]*?)(?=\n\n\[Chunk |$)/)?.[1]??"";
  return first.replace(/^\[(?:Page|Slide|Sheet)[^\]]*\]\s*/i,"").replace(/\s+/g," ").trim().slice(0,100);
}
