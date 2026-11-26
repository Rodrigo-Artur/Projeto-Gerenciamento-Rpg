"use client";

import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
function subscribe(callback: () => void) {
  const preference = window.matchMedia(query);
  preference.addEventListener("change", callback);
  return () => preference.removeEventListener("change", callback);
}
function getSnapshot() {
  return typeof window !== "undefined" && window.matchMedia(query).matches;
}
function getServerSnapshot() { return false; }

/** Reactively honors system preference changes without reloading the page. */
export function useReducedMotionPreference() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
