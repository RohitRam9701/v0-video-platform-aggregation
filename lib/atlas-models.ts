export interface AtlasVisionModel {
  id: string;
  provider: string;
  model: string;
  baseUrl: string;
  apiKey: string;
  visionCapable: true;
  contextWindow?: number;
  maxOutputTokens?: number;
  maxInputTokensPerMinute?: number;
  requestsPerMinute?: number;
}

function storageKey(profileId: string) {
  return `omnvid.atlas.models.v1.${profileId}`;
}

export function listAtlasVisionModels(profileId: string): AtlasVisionModel[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(profileId)) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is AtlasVisionModel =>
      Boolean(entry && typeof entry.id === "string" && typeof entry.provider === "string" &&
        typeof entry.model === "string" && typeof entry.baseUrl === "string" &&
        typeof entry.apiKey === "string" && entry.visionCapable === true),
    );
  } catch {
    return [];
  }
}

export function saveAtlasVisionModel(profileId: string, model: AtlasVisionModel): void {
  const models = listAtlasVisionModels(profileId).filter((entry) => entry.id !== model.id);
  models.push(model);
  localStorage.setItem(storageKey(profileId), JSON.stringify(models));
}

export function deleteAtlasVisionModel(profileId: string, id: string): void {
  const models = listAtlasVisionModels(profileId).filter((entry) => entry.id !== id);
  localStorage.setItem(storageKey(profileId), JSON.stringify(models));
}
