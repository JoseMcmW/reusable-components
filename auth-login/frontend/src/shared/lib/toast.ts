/** Message shown under the page. One at a time: a new one replaces the previous. */
export interface Toast {
  id: number;
  message: string;
}

export const TOAST_DURATION_MS = 8000;

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 0;
const listeners = new Set<() => void>();

function set(toast: Toast | null) {
  current = toast;
  listeners.forEach((listener) => listener());
}

/**
 * With `persist` it stays until closed: for a message that is nowhere else, so nobody loses it for reading slowly
 * (WCAG 2.2.1). Returns the id to dismiss that toast and no later one.
 */
export function showErrorToast(message: string, { persist = false } = {}) {
  clearTimeout(timer);
  const id = ++nextId;
  set({ id, message });
  if (!persist) timer = setTimeout(() => dismissToast(), TOAST_DURATION_MS);
  return id;
}

export function dismissToast(id?: number) {
  if (id !== undefined && id !== current?.id) return;
  clearTimeout(timer);
  if (current) set(null);
}

export const getToast = () => current;

export function subscribeToToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
