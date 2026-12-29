import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Sonner adds, closes and removes its toasts with timers and animation frames, and each step is scheduled after React
 * renders the previous one. So with fake timers the time passes in slices.
 */
export function passTime(ms = 500) {
  for (let left = ms; left > 0; left -= 100) act(() => void vi.advanceTimersByTime(Math.min(left, 100)));
}
