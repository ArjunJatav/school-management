/**
 * Atomic Zustand Selector Utilities
 * ---------------------------------
 * Prevents wasteful full-store re-renders by encouraging shallow-compared
 * slice selection (`useErpShallow`) instead of bare `useErpStore()` calls.
 */
import { useShallow } from 'zustand/react/shallow';
import { useErpStore } from '../store/useErpStore';

export type ErpStoreState = ReturnType<typeof useErpStore.getState>;

/**
 * Selects a shallow-compared slice of the ERP store so components only
 * re-render when the specific keys they subscribe to actually change.
 */
export function useErpShallow<T>(selector: (state: ErpStoreState) => T): T {
  return useErpStore(useShallow(selector));
}
