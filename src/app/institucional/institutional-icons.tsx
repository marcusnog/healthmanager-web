import type { ReactNode } from "react";
export type IconName = "arrow" | "external" | "login" | "play" | "monitor" | "calendar" | "check" | "user" | "users" | "building" | "message" | "wallet" | "record" | "menu" | "close" | "plus" | "minus" | "chevron";

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    arrow: <><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></>,
    external: <><path d="M7 17 17 7"/><path d="M7 7h10v10"/></>,
    login: <><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M3 12h12m-5-5 5 5-5 5"/></>,
    play: <path d="m9 5 12 7-12 7z" fill="currentColor" stroke="none"/>,
    monitor: <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8M10 8l5 3-5 3z"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5 2 2 4-4"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/></>,
    building: <><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M9 7h.01M15 7h.01M9 12h.01M15 12h.01"/></>,
    message: <path d="M21 11.5a9 9 0 0 1-9 9 9.2 9.2 0 0 1-4.2-1L3 21l1.5-4.8a9.2 9.2 0 0 1-1-4.2 9 9 0 0 1 9-9 8.9 8.9 0 0 1 8.5 8.5Z"/>,
    wallet: <><path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2"/><path d="M15 8h7v8h-7a4 4 0 0 1 0-8Z"/><path d="M15 12h.01"/></>,
    record: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/></>,
    menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    minus: <path d="M5 12h14"/>,
    chevron: <path d="m9 18 6-6-6-6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

