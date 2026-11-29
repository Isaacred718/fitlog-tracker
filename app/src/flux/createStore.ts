import type { Action } from './actionTypes';
import { appDispatcher, type DispatchToken } from './dispatcher';

export interface StoreBase {
  readonly dispatchToken: DispatchToken;
  /** Listen for changes. Returns the unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
}

/**
 * A singleton store. The state lives in this closure and changes only in the
 * dispatch callback. `reduce` returns the same object when nothing changed, so
 * the store emits at most one change event for each dispatch.
 */
export function createStore<State, Getters extends object>(
  initial: State,
  reduce: (state: State, action: Action) => State,
  getters: (read: () => State) => Getters,
): Readonly<StoreBase & Getters> {
  let state = initial;
  const listeners = new Set<() => void>();
  const dispatchToken = appDispatcher.register((action) => {
    const next = reduce(state, action);
    if (next === state) return;
    state = next;
    for (const listener of [...listeners]) listener();
  });
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  return Object.freeze({ ...getters(() => state), dispatchToken, subscribe });
}
