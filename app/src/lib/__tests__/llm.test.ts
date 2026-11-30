import { describe, expect, it } from 'vitest';
import { parseLLMDraft } from '../llm';

const json = JSON.stringify({ name: 'Zercher Squat', muscle: 'Legs', secondaryMuscles: ['Core'], equipment: 'Barbell', category: 'invalid-category', level: 'intermediate', instructions: ['Brace hard', 'Lift from the floor', 'Keep elbows high'], defaultSets: '4', defaultReps: 6, defaultRest: 120 });
describe('LLM exercise parsing', () => {
  it('accepts JSON and fenced JSON with safe coercion', () => {
    expect(parseLLMDraft(json)).toMatchObject({ name: 'Zercher Squat', category: 'other', level: 'intermediate', defaultSets: 4, defaultReps: 6 });
    expect(parseLLMDraft(`\`\`\`json\n${json}\n\`\`\``)?.name).toBe('Zercher Squat');
  });
  it('rejects garbage and invalid required fields', () => {
    expect(parseLLMDraft('nope')).toBeNull();
    expect(parseLLMDraft(JSON.stringify({ name: 'Bad', muscle: 'Legs', secondaryMuscles: [], equipment: 'None', instructions: ['one'] }))).toBeNull();
  });
});
