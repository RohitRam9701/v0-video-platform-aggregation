"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

import { Grip, Keyboard, Search, X } from "lucide-react";

type KeyboardLayout = {
  id: string;
  label: string;
  script: string;
  rows: string[][];
  direction?: "ltr" | "rtl";
  note?: string;
};

const layouts: KeyboardLayout[] = [
  { id: "en", label: "English", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l", "z x c v b n m"].map((row) => row.split(" ")) },
  { id: "es", label: "Spanish", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l ñ", "z x c v b n m"].map((row) => row.split(" ")) },
  { id: "fr", label: "French (AZERTY)", script: "Latin", rows: ["a z e r t y u i o p", "q s d f g h j k l m", "w x c v b n"].map((row) => row.split(" ")) },
  { id: "de", label: "German", script: "Latin", rows: ["q w e r t z u i o p ü", "a s d f g h j k l ö ä", "y x c v b n m ß"].map((row) => row.split(" ")) },
  { id: "pt", label: "Portuguese", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l ç", "z x c v b n m"].map((row) => row.split(" ")) },
  { id: "it", label: "Italian", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l", "z x c v b n m"].map((row) => row.split(" ")) },
  { id: "tr", label: "Turkish", script: "Latin", rows: ["q w e r t y u ı o p ğ ü", "a s d f g h j k l ş i", "z x c v b n m ö ç"].map((row) => row.split(" ")) },
  { id: "vi", label: "Vietnamese", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l", "z x c v b n m"].map((row) => row.split(" ")), note: "Use the accent row for Vietnamese tone marks." },
  { id: "id", label: "Indonesian", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l", "z x c v b n m"].map((row) => row.split(" ")) },
  { id: "ru", label: "Russian", script: "Cyrillic", rows: ["й ц у к е н г ш щ з х ъ", "ф ы в а п р о л д ж э", "я ч с м и т ь б ю"].map((row) => row.split(" ")) },
  { id: "uk", label: "Ukrainian", script: "Cyrillic", rows: ["й ц у к е н г ш щ з х ї", "ф і в а п р о л д ж є", "я ч с м и т ь б ю ґ"].map((row) => row.split(" ")) },
  { id: "ar", label: "Arabic", script: "Arabic", direction: "rtl", rows: ["ض ص ث ق ف غ ع ه خ ح ج", "ش س ي ب ل ا ت ن م ك", "ئ ء ؤ ر لا ى ة و ز ظ"].map((row) => row.split(" ")) },
  { id: "fa", label: "Persian", script: "Arabic", direction: "rtl", rows: ["ض ص ث ق ف غ ع ه خ ح ج چ", "ش س ی ب ل ا ت ن م ک گ", "ظ ط ز ر ذ د پ و ژ"].map((row) => row.split(" ")) },
  { id: "he", label: "Hebrew", script: "Hebrew", direction: "rtl", rows: ["ק ר א ט ו ן ם פ", "ש ד ג כ ע י ח ל ך", "ז ס ב ה נ מ צ ת ץ"].map((row) => row.split(" ")) },
  { id: "el", label: "Greek", script: "Greek", rows: ["; ς ε ρ τ υ θ ι ο π", "α σ δ φ γ η ξ κ λ", "ζ χ ψ ω β ν μ"].map((row) => row.split(" ")) },
  { id: "hi", label: "Hindi", script: "Devanagari", rows: ["ौ ै ा ी ू ब ह ग द ज ड", "ो े ् ि ु प र क त च ट", "ं म न व ल स य श ष"].map((row) => row.split(" ")) },
  { id: "mr", label: "Marathi", script: "Devanagari", rows: ["ौ ै ा ी ू ब ह ग द ज ड", "ो े ् ि ु प र क त च ट", "ं म न व ल स य श ष"].map((row) => row.split(" ")) },
  { id: "bn", label: "Bengali", script: "Bengali", rows: ["ৌ ৈ া ী ূ ব হ গ দ জ ড", "ো ে ্ ি ু প র ক ত চ ট", "ং ম ন ল স য শ ষ"].map((row) => row.split(" ")) },
  { id: "pa", label: "Punjabi (Gurmukhi)", script: "Gurmukhi", rows: ["ੌ ੈ ਾ ੀ ੂ ਬ ਹ ਗ ਦ ਜ ਡ", "ੋ ੇ ੍ ਿ ੁ ਪ ਰ ਕ ਤ ਚ ਟ", "ੰ ਮ ਨ ਵ ਲ ਸ ਯ ਸ਼ ਖ"].map((row) => row.split(" ")) },
  { id: "gu", label: "Gujarati", script: "Gujarati", rows: ["ૌ ૈ ા ી ૂ બ હ ગ દ જ ડ", "ો ે ્ િ ુ પ ર ક ત ચ ટ", "ં મ ન વ લ સ ય શ ષ"].map((row) => row.split(" ")) },
  { id: "ta", label: "Tamil", script: "Tamil", rows: ["ொ ே ி ு ப ர க த ச ட", "ோ ை ா ீ ூ ய ல வ ன ம", "ங ஞ ண ந ழ ள ற"].map((row) => row.split(" ")) },
  { id: "te", label: "Telugu", script: "Telugu", rows: ["ౌ ై ా ీ ూ బ హ గ ద జ డ", "ో ే ్ ి ు ప ర క త చ ట", "ం మ న వ ల స య శ ష"].map((row) => row.split(" ")) },
  { id: "kn", label: "Kannada", script: "Kannada", rows: ["ೌ ೈ ಾ ೀ ೂ ಬ ಹ ಗ ದ ಜ ಡ", "ೋ ೇ ್ ಿ ು ಪ ರ ಕ ತ ಚ ಟ", "ಂ ಮ ನ ವ ಲ ಸ ಯ ಶ ಷ"].map((row) => row.split(" ")) },
  { id: "ml", label: "Malayalam", script: "Malayalam", rows: ["ൌ ൈ ാ ീ ൂ ബ ഹ ഗ ദ ജ ഡ", "ോ േ ് ി ു പ ര ക ത ച ട", "ം മ ന വ ല സ യ ശ ഷ"].map((row) => row.split(" ")) },
  { id: "th", label: "Thai", script: "Thai", rows: ["ๆ ไ ำ พ ะ ั ี ร น ย บ ล", "ฟ ห ก ด เ ้ ่ า ส ว ง", "ผ ป แ อ ิ ื ท ม ใ ฝ"].map((row) => row.split(" ")) },
  { id: "ja", label: "Japanese (Kana)", script: "Hiragana", rows: ["あ か さ た な は ま や ら わ", "い き し ち に ひ み ゆ り を", "う く す つ ぬ ふ む よ る ん", "え け せ て ね へ め れ", "お こ そ と の ほ も ろ"].map((row) => row.split(" ")), note: "Direct kana entry. Kanji conversion requires a Japanese IME." },
  { id: "ko", label: "Korean (Hangul)", script: "Hangul", rows: ["ㅂ ㅈ ㄷ ㄱ ㅅ ㅛ ㅕ ㅑ ㅐ ㅔ", "ㅁ ㄴ ㅇ ㄹ ㅎ ㅗ ㅓ ㅏ ㅣ", "ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ"].map((row) => row.split(" ")), note: "Direct jamo entry. Syllable composition requires a Korean IME." },
  { id: "zh", label: "Chinese (Pinyin)", script: "Latin", rows: ["q w e r t y u i o p", "a s d f g h j k l", "z x c v b n m"].map((row) => row.split(" ")), note: "Pinyin letters are entered here. Chinese character conversion and candidate selection require a system IME." },
];

const symbolRows = ["1 2 3 4 5 6 7 8 9 0", "@ # $ % & - + ( ) /", "* \" ' : ; ! ?"].map((row) => row.split(" "));
const extraKeys: Record<string, string[]> = {
  es: ["á", "é", "í", "ó", "ú", "ü", "ñ", "¿", "¡"],
  fr: ["à", "â", "æ", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "ù", "û", "ü", "œ"],
  de: ["ä", "ö", "ü", "ß", "€"],
  pt: ["á", "à", "â", "ã", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"],
  it: ["à", "è", "é", "ì", "í", "î", "ò", "ó", "ù", "ú"],
  vi: ["ă", "â", "ê", "ô", "ơ", "ư", "đ", "á", "à", "ả", "ã", "ạ", "ấ", "ầ", "ẩ", "ẫ", "ậ", "ắ", "ằ", "ẳ", "ẵ", "ặ"],
  tr: ["ç", "ğ", "ı", "İ", "ö", "ş", "ü"],
};

type Size = "compact" | "standard" | "large";
const widths: Record<Size, number> = { compact: 330, standard: 470, large: 650 };

export function VirtualKeyboard<T extends HTMLInputElement | HTMLTextAreaElement>({ value, onChange, inputRef, onSubmit, triggerClassName }: {
  value: string;
  onChange: (value: string) => void;
  inputRef: RefObject<T | null>;
  onSubmit: () => void;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("en");
  const [languageSearch, setLanguageSearch] = useState("");
  const [size, setSize] = useState<Size>("standard");
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const panelRef = useRef<HTMLElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; originX: number; originY: number; baseLeft: number; baseTop: number; width: number; height: number } | null>(null);
  const active = layouts.find((layout) => layout.id === language) ?? layouts[0];
  const filteredLayouts = useMemo(
    () => layouts.filter((layout) => `${layout.label} ${layout.script}`.toLowerCase().includes(languageSearch.toLowerCase())),
    [languageSearch],
  );

  const insert = (text: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? start;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const backspace = () => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? start;
    const previous = Array.from(value.slice(0, start)).pop() ?? "";
    const from = start === end ? Math.max(0, start - previous.length) : start;
    const next = value.slice(0, from) + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(from, from);
    });
  };

  const keyRows = symbols ? symbolRows : active.rows;
  const keyLabel = (key: string) => shift ? key.toLocaleUpperCase(active.id) : key;

  const handleDragMove = (event: PointerEvent) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const gutter = 12;
    const originLeft = current.baseLeft - current.originX;
    const originTop = current.baseTop - current.originY;
    const minX = gutter - originLeft;
    const minY = gutter - originTop;
    const maxX = Math.max(minX, window.innerWidth - gutter - originLeft - current.width);
    const maxY = Math.max(minY, window.innerHeight - gutter - originTop - current.height);
    setPosition({
      x: Math.min(maxX, Math.max(minX, current.originX + event.clientX - current.x)),
      y: Math.min(maxY, Math.max(minY, current.originY + event.clientY - current.y)),
    });
  };

  const handleDragEnd = (event: PointerEvent) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    window.removeEventListener("pointermove", handleDragMove);
    window.removeEventListener("pointerup", handleDragEnd);
    window.removeEventListener("pointercancel", handleDragEnd);
  };

  return (
    <div className="contents">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? "Close virtual keyboard" : "Open virtual keyboard"}
        aria-expanded={open}
        aria-controls="omnivid-virtual-keyboard"
        title={open ? "Close on-screen keyboard" : "Open on-screen keyboard"}
        className={triggerClassName ?? `absolute right-[4.25rem] top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${open ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
      >
        <Keyboard className="size-4" />
      </button>

      {open && createPortal((
        <section
          ref={panelRef}
          id="omnivid-virtual-keyboard"
          aria-label="Multilingual on-screen keyboard"
          className="fixed right-4 top-[72px] z-[10000] max-h-[min(calc(100dvh-88px),560px)] overflow-y-auto rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur-xl"
          style={{ width: `min(${widths[size]}px, calc(100vw - 24px))`, transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
        >
          <div
            className="mb-3 flex cursor-move touch-none items-center justify-between gap-2 border-b border-border pb-2"
            onPointerDown={(event) => {
              if (event.button !== 0 || !panelRef.current) return;
              event.preventDefault();
              const rect = panelRef.current.getBoundingClientRect();
              drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, originX: position.x, originY: position.y, baseLeft: rect.left, baseTop: rect.top, width: rect.width, height: rect.height };
              window.addEventListener("pointermove", handleDragMove);
              window.addEventListener("pointerup", handleDragEnd);
              window.addEventListener("pointercancel", handleDragEnd);
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Grip className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate text-xs font-semibold">OmniVid virtual keyboard</span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{active.script}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {(["compact", "standard", "large"] as Size[]).map((item) => (
                <button key={item} type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setSize(item)}
                  aria-pressed={size === item} className={`rounded-md px-1.5 py-1 text-[10px] capitalize ${size === item ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                  {item === "compact" ? "S" : item === "standard" ? "M" : "L"}
                </button>
              ))}
              <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => { setOpen(false); setPosition({ x: 0, y: 0 }); }}
                className="ml-1 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close keyboard"><X className="size-4" /></button>
            </div>
          </div>

          <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <label className="relative block min-w-0">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input value={languageSearch} onChange={(event) => setLanguageSearch(event.target.value)}
                placeholder="Find a language or script" aria-label="Find keyboard language"
                className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-2 text-xs outline-none focus:ring-2 focus:ring-ring" />
            </label>
            <select value={language} onChange={(event) => { setLanguage(event.target.value); setLanguageSearch(""); setShift(false); }}
              aria-label="Keyboard language" className="h-9 max-w-36 rounded-lg border border-border bg-background px-2 text-xs">
              {filteredLayouts.map((layout) => <option key={layout.id} value={layout.id}>{layout.label}</option>)}
            </select>
          </div>

          {active.note && <p className="mb-2 rounded-lg bg-muted/70 px-2.5 py-2 text-[10px] leading-relaxed text-muted-foreground">{active.note}</p>}

          <div className="flex flex-col gap-1.5" dir={active.direction ?? "ltr"}>
            {keyRows.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-1">
                {row.map((key, keyIndex) => (
                  <button key={`${rowIndex}-${keyIndex}`} type="button" onClick={() => insert(keyLabel(key))}
                    className="min-w-0 flex-1 rounded-lg border border-border/80 bg-background px-1 py-2 text-sm shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/10 active:scale-[0.97]"
                    style={{ minHeight: size === "compact" ? 34 : size === "large" ? 48 : 42, fontSize: size === "compact" ? 12 : size === "large" ? 17 : 14 }}
                    aria-label={`Insert ${keyLabel(key)}`}>{keyLabel(key)}</button>
                ))}
              </div>
            ))}
          </div>

          {!symbols && extraKeys[active.id] && (
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              {extraKeys[active.id].map((key) => (
                <button key={key} type="button" onClick={() => insert(key)} className="rounded-md border border-border bg-background px-2 py-1.5 text-xs hover:border-primary/50 hover:bg-primary/10">{key}</button>
              ))}
            </div>
          )}

          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setShift((current) => !current)} aria-pressed={shift}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${shift ? "border-primary bg-primary/15 text-primary" : "border-border bg-background"}`}>⇧ Shift</button>
            <button type="button" onClick={() => setSymbols((current) => !current)} aria-pressed={symbols}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs">{symbols ? "ABC" : "?123"}</button>
            <button type="button" onClick={backspace} className="rounded-lg border border-border bg-background px-3 py-2 text-xs">⌫ Backspace</button>
            <button type="button" onClick={() => insert(" ")} className="min-w-20 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs">Space</button>
            <button type="button" onClick={onSubmit} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Enter ↵</button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{layouts.length} language layouts · Direct Unicode input</span>
            <span>Drag the header to move</span>
          </div>
        </section>
      ), document.body)}
    </div>
  );
}
