"use client";

import { useSyncExternalStore } from "react";

/**
 * Coordination seam for item photo uploads. The item editor (#29) owns the
 * Save button; the upload feature (#12) reports progress here so Save can be
 * gated without either feature importing the other's component.
 */

let uploadInProgress = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): boolean {
  return uploadInProgress;
}

function getServerSnapshot(): boolean {
  return false;
}

export function setItemUploadInProgress(next: boolean): void {
  if (uploadInProgress === next) return;
  uploadInProgress = next;
  for (const listener of listeners) listener();
}

export function useItemUploadInProgress(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
