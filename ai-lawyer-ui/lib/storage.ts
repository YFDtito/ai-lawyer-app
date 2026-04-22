"use client";

const KEY = "ai-lawyer:current-matter";

export function getCurrentMatterId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(KEY);
}

export function setCurrentMatterId(id: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, id);
}
