import type { Action } from './actionTypes';

export type DispatchToken = string;

/** The Flux dispatcher: it broadcasts each action to every registered store. It holds no app data. */
export class Dispatcher<Payload> {
  private callbacks = new Map<DispatchToken, (payload: Payload) => void>();
  private afterListeners = new Set<() => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: { payload: Payload } | null = null;
  private lastId = 0;

  register(callback: (payload: Payload) => void): DispatchToken {
    this.lastId += 1;
    const token = `ID_${this.lastId}`;
    this.callbacks.set(token, callback);
    return token;
  }

  unregister(token: DispatchToken): void {
    if (!this.callbacks.delete(token)) throw new Error(`Dispatcher.unregister: unknown token ${token}`);
  }

  /** Run the given callbacks before the caller continues. Valid only during a dispatch. */
  waitFor(tokens: DispatchToken[]): void {
    if (!this.current) throw new Error('Dispatcher.waitFor: must be invoked while dispatching');
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Dispatcher.waitFor: circular dependency on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(payload: Payload): void {
    if (this.current) throw new Error('Cannot dispatch in the middle of a dispatch');
    this.pending.clear();
    this.handled.clear();
    this.current = { payload };
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.current = null;
    }
    for (const listener of this.afterListeners) listener();
  }

  isDispatching(): boolean {
    return this.current !== null;
  }

  /** Run a listener after each complete dispatch. Side effects such as persistence belong here. */
  onAfterDispatch(listener: () => void): () => void {
    this.afterListeners.add(listener);
    return () => { this.afterListeners.delete(listener); };
  }

  private invoke(token: DispatchToken): void {
    const callback = this.callbacks.get(token);
    if (!callback || !this.current) throw new Error(`Dispatcher.waitFor: unknown token ${token}`);
    this.pending.add(token);
    callback(this.current.payload);
    this.handled.add(token);
  }
}

/** The one dispatcher of the app. */
export const appDispatcher = new Dispatcher<Action>();
