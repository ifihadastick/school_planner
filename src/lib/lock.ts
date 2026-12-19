"use client";

const HASH_KEY = "school-planner-lock";
const OPEN_KEY = "school-planner-open";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeLock(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function digest(passphrase: string) {
  const bytes = new TextEncoder().encode(passphrase);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

export function hasPassphrase() {
  return Boolean(window.localStorage.getItem(HASH_KEY));
}

export function isUnlocked() {
  return window.sessionStorage.getItem(OPEN_KEY) === "1";
}

export async function createPassphrase(passphrase: string) {
  window.localStorage.setItem(HASH_KEY, await digest(passphrase));
  window.sessionStorage.setItem(OPEN_KEY, "1");
  emit();
}

export async function unlock(passphrase: string) {
  const saved = window.localStorage.getItem(HASH_KEY);
  if (!saved) return false;
  const same = saved === (await digest(passphrase));
  if (same) {
    window.sessionStorage.setItem(OPEN_KEY, "1");
    emit();
  }
  return same;
}

export function lock() {
  window.sessionStorage.removeItem(OPEN_KEY);
  emit();
}

export function lockSnapshot() {
  if (typeof window === "undefined") return "pending";
  return `${hasPassphrase() ? "yes" : "no"}:${isUnlocked() ? "open" : "shut"}`;
}
