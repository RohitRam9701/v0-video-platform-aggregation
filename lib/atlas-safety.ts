// Atlas content filtering applies only in Normal Mode.
// Unrestricted Mode intentionally does not apply query or result-content filters.
const SEXUAL = /\\b(sex|sexy|sexual|porn\\w*|xxx|nude\\w*|naked|nsfw|erotic\\w*|fuck\\w*|blowjob|incest|chudai)\\b/i;
const PROTECTED = /\\b(child\\w*|kids?|minors?|teen\\w*|underage|pre-?teen\\w*|boys?|girls?|school\\w*|bab(y|ies)|toddlers?|son|daughter|mom|mother|dad|father|sister|brother|step-?(son|daughter|mom|mother|dad|father|sister|bro)|family|beta|beti|maa|behen)\\b|\\b(1[0-7]|[1-9])[\\s-]*(yo|yrs?|years?[\\s-]*old)\\b/i;
const ALWAYS = /\\b(incest|pedo\\w*|paedo\\w*|loli\\w*|shota\\w*|childporn|cp porn)\\b/i;

export function isBlockedSearch(text: string): boolean {
  const normalized = text.normalize("NFKC").replace(/[_+.]+/g, " ");
  return ALWAYS.test(normalized) || (SEXUAL.test(normalized) && PROTECTED.test(normalized));
}

// Normal Mode hides adult material while allowing ordinary educational and family topics.
const ADULT = /\\b(porn\\w*|xxx|nsfw|nudes?|naked|erotic\\w*|hentai|blowjob|fuck\\w*|chudai|onlyfans|xvideos|xnxx|xhamster|redtube|youporn|spankbang|sexy)\\b|\\bsex\\s*(videos?|tapes?|clips?|movies?|scenes?|mms|chat|cam)\\b|^\\s*sex\\s*$/i;

export function isHidden(text: string, unrestricted: boolean): boolean {
  // Do not run any safety/content filter in Unrestricted Mode.
  if (unrestricted) return false;
  if (isBlockedSearch(text)) return true;
  return ADULT.test(text.normalize("NFKC").replace(/[_+.]+/g, " "));
}
