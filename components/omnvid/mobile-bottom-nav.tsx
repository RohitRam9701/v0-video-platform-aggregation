"use client";
import { BookOpen, Compass, LayoutGrid, Menu, PlaySquare } from "lucide-react";
interface MobileBottomNavProps { activeTab: string; onSelectTab: (value: string) => void; onMore: () => void; moreActive: boolean; }
const ITEMS = [
 { value: "browse", label: "Browse", icon: LayoutGrid },
 { value: "platforms", label: "Platforms", icon: Compass },
 { value: "master-player", label: "Player", icon: PlaySquare },
 { value: "watch-later", label: "Library", icon: BookOpen },
];
export function MobileBottomNav({ activeTab, onSelectTab, onMore, moreActive }: MobileBottomNavProps) {
 return <nav aria-label="Mobile navigation" className="omnvid-mobile-bottom-nav">
  {ITEMS.map(item => { const Icon=item.icon; const active=activeTab===item.value; return <button key={item.value} type="button" aria-current={active?"page":undefined} onClick={()=>onSelectTab(item.value)} className={active?"omnvid-mobile-nav-item is-active":"omnvid-mobile-nav-item"}><Icon aria-hidden="true"/><span>{item.label}</span></button>; })}
  <button type="button" aria-expanded={moreActive} onClick={onMore} className={moreActive?"omnvid-mobile-nav-item is-active":"omnvid-mobile-nav-item"}><Menu aria-hidden="true"/><span>More</span></button>
 </nav>;
}