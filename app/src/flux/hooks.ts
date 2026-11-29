import { useSyncExternalStore } from 'react';
import type { StoreBase } from './createStore';

/**
 * Subscribe a component to a store and read it through its getters.
 * The selector must return a stored value or a primitive, never a new object.
 */
export function useStore<S extends StoreBase, T>(store: S, selector: (store: S) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store));
}
