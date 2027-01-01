export interface AtlasVisionModel {
 id:string; provider:string; model:string; baseUrl:string; apiKey:string; visionCapable:boolean;
 availability?: "available" | "missing";
 lastCheckedAt?: string;
 healthMessage?: string;
 contextWindow?:number; maxOutputTokens?:number; maxInputTokensPerMinute?:number; requestsPerMinute?:number;
}
function storageKey(profileId:string){return `omnvid.atlas.models.v1.${profileId}`;}
export function listAtlasVisionModels(profileId:string):AtlasVisionModel[]{
 if(typeof window==="undefined")return [];
 try{const value=JSON.parse(localStorage.getItem(storageKey(profileId))??"[]");if(!Array.isArray(value))return [];
 return value.filter((entry):entry is AtlasVisionModel=>Boolean(entry&&typeof entry.id==="string"&&typeof entry.provider==="string"&&typeof entry.model==="string"&&typeof entry.baseUrl==="string"&&typeof entry.apiKey==="string"&&typeof entry.visionCapable==="boolean"));}catch{return [];}
}
export function saveAtlasVisionModels(profileId:string,entries:AtlasVisionModel[]):void{
 const incomingIds=new Set(entries.map(entry=>entry.id));const existing=listAtlasVisionModels(profileId).filter(entry=>!incomingIds.has(entry.id));
 localStorage.setItem(storageKey(profileId),JSON.stringify([...existing,...entries]));
}
export function saveAtlasVisionModel(profileId:string,model:AtlasVisionModel):void{saveAtlasVisionModels(profileId,[model]);}
export function deleteAtlasVisionModel(profileId:string,id:string):void{
 localStorage.setItem(storageKey(profileId),JSON.stringify(listAtlasVisionModels(profileId).filter(entry=>entry.id!==id)));
}