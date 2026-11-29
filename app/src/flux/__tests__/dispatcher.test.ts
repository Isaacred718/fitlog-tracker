import { describe, expect, it } from 'vitest';
import { Dispatcher } from '../dispatcher';

describe('Dispatcher', () => {
  it('throws on a dispatch inside a dispatch, then stays usable', () => {
    const dispatcher = new Dispatcher<string>();
    const seen: string[] = [];
    dispatcher.register((payload) => {
      seen.push(payload);
      if (payload === 'outer') dispatcher.dispatch('inner');
    });
    expect(() => dispatcher.dispatch('outer')).toThrow('Cannot dispatch in the middle of a dispatch');
    expect(dispatcher.isDispatching()).toBe(false);
    dispatcher.dispatch('next');
    expect(seen).toEqual(['outer', 'next']);
  });

  it('runs a waited-for callback first, whatever the registration order', () => {
    const dispatcher = new Dispatcher<string>();
    const order: string[] = [];
    let second = '';
    dispatcher.register(() => { dispatcher.waitFor([second]); order.push('dependent'); });
    second = dispatcher.register(() => { order.push('source'); });
    dispatcher.dispatch('go');
    expect(order).toEqual(['source', 'dependent']);
  });

  it('detects a circular waitFor', () => {
    const dispatcher = new Dispatcher<string>();
    let a = '';
    let b = '';
    a = dispatcher.register(() => dispatcher.waitFor([b]));
    b = dispatcher.register(() => dispatcher.waitFor([a]));
    expect(() => dispatcher.dispatch('go')).toThrow('circular');
  });

  it('runs after-dispatch listeners once the dispatch has ended', () => {
    const dispatcher = new Dispatcher<string>();
    const states: boolean[] = [];
    dispatcher.onAfterDispatch(() => states.push(dispatcher.isDispatching()));
    dispatcher.dispatch('go');
    expect(states).toEqual([false]);
  });
});
