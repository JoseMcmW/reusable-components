/** Message shown for a few seconds over the page. One at a time: a new one replaces the previous. */
export interface Toast {
  id: number;
  message: string;
}

export const TOAST_DURATION_MS = 5000;

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 0;
const listeners = new Set<() => void>();

function set(toast: Toast | null) {
  current = toast;
  listeners.forEach((listener) => listener());
}

export function showErrorToast(message: string) {
  clearTimeout(timer);
  set({ id: ++nextId, message });
  timer = setTimeout(dismissToast, TOAST_DURATION_MS);
}

export function dismissToast() {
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
