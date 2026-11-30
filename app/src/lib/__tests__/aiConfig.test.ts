import { describe, expect, it } from 'vitest';
import { clearAiConfig, loadAiConfig, saveAiConfig } from '../aiConfig';
import { serializeState } from '../../flux/persistence';

function storage() { const values = new Map<string, string>(); return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) }; }
describe('AI config', () => {
  it('round trips through its separate storage key', () => {
    const fake = storage();
    saveAiConfig({ provider: 'openai', apiKey: 'secret', model: 'gpt-test' }, fake);
    expect(loadAiConfig(fake)).toEqual({ provider: 'openai', apiKey: 'secret', model: 'gpt-test' });
    clearAiConfig(fake);
    expect(loadAiConfig(fake)).toBeNull();
  });
  it('does not include keys in app state serialization', () => {
    const serialized = serializeState({ workouts: [], activeWorkout: null, templates: [], weekPlan: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null }, planOverrides: {}, planStart: '2026-11-29', restEndsAt: null, restDuration: 0, customExercises: [] });
    expect(serialized).not.toContain('apiKey');
    expect(serialized).not.toContain('fitlog-ai-config-v1');
  });
});
