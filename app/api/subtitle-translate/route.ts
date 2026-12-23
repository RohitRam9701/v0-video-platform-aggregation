import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

export const runtime = "nodejs";

type Engine = "deepl" | "google" | "microsoft" | "sarvam" | "bhashini" | "lingvanex" | "baidu" | "yandex" | "gemini" | "openai";
interface Body {
  engine?: Engine; apiKey?: string; region?: string; sourceLanguage?: string; targetLanguage?: string; texts?: string[];
  appId?: string; appSecret?: string; serviceId?: string; model?: string;
}
const ISO: Record<string,string> = {
  "English":"en","Hindi":"hi","Bengali":"bn","Urdu":"ur","Spanish":"es","French":"fr","German":"de","Arabic":"ar",
  "Chinese (Simplified)":"zh","Japanese":"ja","Korean":"ko","Tamil":"ta","Telugu":"te","Marathi":"mr","Gujarati":"gu","Punjabi":"pa",
  "Kannada":"kn","Malayalam":"ml","Odia":"or","Assamese":"as","Nepali":"ne","Sanskrit":"sa","Sindhi":"sd"
};
const DEEPL: Record<string,string> = {"English":"EN","Hindi":"HI","Bengali":"BN","Spanish":"ES","French":"FR","German":"DE","Arabic":"AR","Chinese (Simplified)":"ZH","Japanese":"JA","Korean":"KO"};
const SARVAM: Record<string,string> = {"English":"en-IN","Hindi":"hi-IN","Bengali":"bn-IN","Urdu":"ur-IN","Tamil":"ta-IN","Telugu":"te-IN","Marathi":"mr-IN","Gujarati":"gu-IN","Punjabi":"pa-IN","Kannada":"kn-IN","Malayalam":"ml-IN","Odia":"od-IN"};
const MICROSOFT: Record<string,string> = {"Chinese (Simplified)":"zh-Hans"};
const BAIDU: Record<string,string> = {"English":"en","Hindi":"hi","Bengali":"ben","Spanish":"spa","French":"fra","German":"de","Arabic":"ara","Chinese (Simplified)":"zh","Japanese":"jp","Korean":"kor","Tamil":"tam"};
const LINGVANEX: Record<string,string> = {"English":"en_US","Hindi":"hi_IN","Bengali":"bn_IN","Urdu":"ur_PK","Spanish":"es_ES","French":"fr_FR","German":"de_DE","Arabic":"ar_SA","Chinese (Simplified)":"zh_CN","Japanese":"ja_JP","Korean":"ko_KR","Tamil":"ta_IN","Telugu":"te_IN","Marathi":"mr_IN","Gujarati":"gu_IN","Punjabi":"pa_IN"};\nconst code=(name:string,engine:Engine)=> {
  const map=engine==="deepl"?DEEPL:engine==="sarvam"?SARVAM:engine==="microsoft"?{...ISO,...MICROSOFT}:engine==="baidu"?BAIDU:engine==="lingvanex"?LINGVANEX:ISO;
  const value=map[name]; if(!value) throw new Error(`${name} is not listed as supported by this provider in OmniVid.`); return value;
};
async function fail(response:Response,provider:string):Promise<never>{
 const data=await response.json().catch(()=>({})) as {error?:{message?:string};message?:string;msg?:string};
 throw new Error(data.error?.message||data.message||data.msg||`${provider} request failed (${response.status}).`);
}
async function translateBatch(body:Body,texts:string[],source:string,target:string):Promise<string[]> {
 const engine=body.engine!,key=(body.apiKey||"").trim(),src=source==="Auto-detect"?undefined:code(source,engine),dst=code(target,engine);
 if(engine!=="baidu"&&!key) throw new Error("Add this provider's API key in Transcript settings.");
 if(engine==="deepl"){
  const host=key.endsWith(":fx")?"https://api-free.deepl.com":"https://api.deepl.com";
  const r=await fetch(host+"/v2/translate",{method:"POST",headers:{Authorization:`DeepL-Auth-Key ${key}`,"Content-Type":"application/json"},body:JSON.stringify({text:texts,target_lang:target==="English"?"EN-US":dst,...(src?{source_lang:src}:{}),model_type:"quality_optimized",context:"Consecutive video subtitles. Preserve meaning, speaker intent, names and terminology. Keep each subtitle concise; do not add explanations."}),signal:AbortSignal.timeout(30000)});
  if(!r.ok)await fail(r,"DeepL"); const d=await r.json() as {translations?:{text?:string}[]}; return (d.translations||[]).map(x=>x.text||"");
 }
 if(engine==="google"){
  const u=new URL("https://translation.googleapis.com/language/translate/v2");u.searchParams.set("key",key);
  const r=await fetch(u,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:texts,target:dst,...(src?{source:src}:{}),format:"text"}),signal:AbortSignal.timeout(30000)});
  if(!r.ok)await fail(r,"Google Cloud Translation");const d=await r.json() as {data?:{translations?:{translatedText?:string}[]}};return (d.data?.translations||[]).map(x=>x.translatedText||"");
 }
 if(engine==="microsoft"){
  const region=(body.region||"").trim();if(!region)throw new Error("Microsoft Translator requires your Azure resource region.");
  const u=new URL("https://api.cognitive.microsofttranslator.com/translate");u.searchParams.set("api-version","3.0");u.searchParams.set("to",dst);if(src)u.searchParams.set("from",src);
  const r=await fetch(u,{method:"POST",headers:{"Ocp-Apim-Subscription-Key":key,"Ocp-Apim-Subscription-Region":region,"Content-Type":"application/json"},body:JSON.stringify(texts.map(Text=>({Text}))),signal:AbortSignal.timeout(30000)});
  if(!r.ok)await fail(r,"Microsoft Translator");const d=await r.json() as {translations?:{text?:string}[]}[];return d.map(x=>x.translations?.[0]?.text||"");
 }
 if(engine==="sarvam"){
  const out:string[]=[];
  const model=src?"sarvam-translate:v1":"mayura:v1";
  if(!src&&!["en-IN","hi-IN","bn-IN","gu-IN","kn-IN","ml-IN","mr-IN","od-IN","pa-IN","ta-IN","te-IN"].includes(dst))throw new Error("Sarvam automatic source detection uses Mayura v1, which supports English and 10 Indic languages. Select the source language to use Sarvam Translate v1's wider 22-language coverage.");
  for(const input of texts){
   const r=await fetch("https://api.sarvam.ai/translate",{method:"POST",headers:{"api-subscription-key":key,"Content-Type":"application/json"},body:JSON.stringify({input,source_language_code:src||"auto",target_language_code:dst,model}),signal:AbortSignal.timeout(30000)});
   if(!r.ok)await fail(r,"Sarvam Translate");const d=await r.json() as {translated_text?:string};out.push(d.translated_text||"");
  }
  return out;
 }
 if(engine==="bhashini"){
  const serviceId=(body.serviceId||"ai4bharat/indictrans-v2-all-gpu--t4").trim();
  const r=await fetch("https://dhruva-api.bhashini.gov.in/services/inference/pipeline",{method:"POST",headers:{Authorization:key,"Content-Type":"application/json"},body:JSON.stringify({pipelineTasks:[{taskType:"translation",config:{language:{sourceLanguage:src||"en",targetLanguage:dst},serviceId}}],inputData:{input:texts.map(source=>({source}))}}),signal:AbortSignal.timeout(45000)});
  if(!r.ok)await fail(r,"BHASHINI");const d=await r.json() as {pipelineResponse?:{output?:{target?:string}[]}[]};return (d.pipelineResponse?.[0]?.output||[]).map(x=>x.target||"");
 }
 if(engine==="lingvanex"){
  const r=await fetch("https://api-b2b.backenster.com/b1/api/v3/translate",{method:"POST",headers:{Authorization:key,"Content-Type":"application/json"},body:JSON.stringify({from:src||"auto-detect",to:dst,data:texts,platform:"api"}) ,signal:AbortSignal.timeout(30000)});
  if(!r.ok)await fail(r,"Lingvanex");const d=await r.json() as {result?:string|string[]};return Array.isArray(d.result)?d.result:typeof d.result==="string"?[d.result]:[];
 }
 if(engine==="baidu"){
  const appId=(body.appId||"").trim(),secret=(body.appSecret||"").trim();if(!appId||!secret)throw new Error("Baidu requires both App ID and Secret Key.");
  const out:string[]=[];
  for(const q of texts){
   const salt=String(Date.now())+String(out.length),sign=createHash("md5").update(appId+q+salt+secret).digest("hex");
   const u=new URL("https://fanyi-api.baidu.com/api/trans/vip/translate");for(const [k,v] of Object.entries({q,from:src||"auto",to:dst,appid:appId,salt,sign}))u.searchParams.set(k,v);
   const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(!r.ok)await fail(r,"Baidu Translate");const data=await r.json() as {error_msg?:string;trans_result?:{dst?:string}[]};if(data.error_msg)throw new Error(data.error_msg);out.push((data.trans_result||[]).map(x=>x.dst||"").join("\n"));
  }
  return out;
 }
 if(engine==="yandex"){
  const r=await fetch("https://translate.api.cloud.yandex.net/translate/v2/translate",{method:"POST",headers:{Authorization:key.startsWith("t1.")?"Bearer "+key:"Api-Key "+key,"Content-Type":"application/json"},body:JSON.stringify({texts,targetLanguageCode:dst,...(src?{sourceLanguageCode:src}:{})}),signal:AbortSignal.timeout(30000)});
  if(!r.ok)await fail(r,"Yandex Translate");const d=await r.json() as {translations?:{text?:string}[]};return (d.translations||[]).map(x=>x.text||"");
 }
 if(engine==="gemini"){
  const model=(body.model||"gemini-2.5-flash").trim();
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{role:"user",parts:[{text:`Translate each numbered subtitle from ${source==="Auto-detect"?"its detected source language":source} into ${target}. Preserve numbering and return ONLY a JSON object { "translations": ["..."] } with exactly ${texts.length} strings. Subtitles:\n${JSON.stringify(texts)}`}]}],generationConfig:{responseMimeType:"application/json",temperature:0.2}}),signal:AbortSignal.timeout(45000)});
  if(!r.ok)await fail(r,"Google Gemini");const d=await r.json() as {candidates?:{content?:{parts?:{text?:string}[]} }[]};const raw=d.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"";const parsed=JSON.parse(raw) as {translations?:string[]};return parsed.translations||[];
 }
 if(engine==="openai"){
  const r=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:body.model||"gpt-4o-mini",temperature:0.2,response_format:{type:"json_object"},messages:[{role:"system",content:"You are a professional subtitle translator. Preserve numbering, meaning, speaker intent, names and concise subtitle phrasing. Return only JSON with a translations array."},{role:"user",content:`Translate from ${source} to ${target}. Return exactly ${texts.length} strings in order. Input: ${JSON.stringify(texts)}`}]}),signal:AbortSignal.timeout(45000)});
  if(!r.ok)await fail(r,"OpenAI");const d=await r.json() as {choices?:{message?:{content?:string}}[]};const parsed=JSON.parse(d.choices?.[0]?.message?.content||"{}") as {translations?:string[]};return parsed.translations||[];
 }
 throw new Error("Unsupported translation provider.");
}
export async function POST(request:Request){
 try{
  const body=await request.json() as Body;const engine=body.engine;const source=(body.sourceLanguage||"Auto-detect").trim(),target=(body.targetLanguage||"").trim(),texts=body.texts;
  const engines:Engine[]=["deepl","google","microsoft","sarvam","bhashini","lingvanex","baidu","yandex","gemini","openai"];
  if(!engine||!engines.includes(engine))return NextResponse.json({error:"Choose one of the ten supported translation API providers."},{status:400});
  if(!target||!Array.isArray(texts)||texts.length<1||texts.length>10||texts.some(t=>typeof t!=="string"||!t.trim()||t.length>2000)||texts.reduce((n,t)=>n+t.length,0)>12000)return NextResponse.json({error:"Send 1 to 10 subtitle lines with a maximum combined length of 12,000 characters."},{status:400});
  const translations=await translateBatch(body,texts,source,target);
  if(translations.length!==texts.length||translations.some(t=>!t.trim()))return NextResponse.json({error:"The provider returned an incomplete translation batch. Retry this batch."},{status:502});
  return NextResponse.json({ok:true,engine,translations});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Subtitle translation failed."},{status:400});}
}
