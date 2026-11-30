import type { ExerciseOption } from '../data/exercises';
import type { AiConfig } from './aiConfig';

export type LlmResult = { ok: true; draft: Omit<ExerciseOption, 'id' | 'custom'> } | { ok: false; message: string };
const categories = ['strength', 'cardio', 'stretching', 'plyometrics', 'other'] as const;
const levels = ['beginner', 'intermediate', 'expert'] as const;
const muscles = ['Chest', 'Shoulders', 'Triceps', 'Back', 'Biceps', 'Legs', 'Core'];

export function parseLLMDraft(text: string): Omit<ExerciseOption, 'id' | 'custom'> | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const value = JSON.parse(cleaned) as Record<string, unknown>;
    if (typeof value.name !== 'string' || !value.name.trim() || typeof value.muscle !== 'string' || !muscles.includes(value.muscle)) return null;
    const list = (item: unknown) => Array.isArray(item) && item.every((part) => typeof part === 'string') ? item as string[] : [];
    const instructions = list(value.instructions).filter(Boolean).slice(0, 6);
    if (instructions.length < 3 || !Array.isArray(value.secondaryMuscles) || typeof value.equipment !== 'string') return null;
    const number = (item: unknown, fallback: number) => {
      const parsed = typeof item === 'number' ? item : typeof item === 'string' && item.trim() ? Number(item) : NaN;
      return Number.isFinite(parsed) ? Math.max(1, Math.round(parsed)) : fallback;
    };
    return { name: value.name.trim(), muscle: value.muscle, secondaryMuscles: list(value.secondaryMuscles), equipment: value.equipment, category: categories.includes(value.category as typeof categories[number]) ? value.category as ExerciseOption['category'] : 'other', level: levels.includes(value.level as typeof levels[number]) ? value.level as ExerciseOption['level'] : 'intermediate', instructions, defaultSets: number(value.defaultSets, 3), defaultReps: number(value.defaultReps, 10), defaultRest: number(value.defaultRest, 90), source: 'llm' };
  } catch { return null; }
}

const prompt = (name: string) => `Return strict JSON only for this exercise: ${name}. Schema: {"name":string,"muscle":"Chest|Shoulders|Triceps|Back|Biceps|Legs|Core","secondaryMuscles":string[],"equipment":string,"category":"strength|cardio|stretching|plyometrics|other","level":"beginner|intermediate|expert","instructions":string[],"defaultSets":number,"defaultReps":number,"defaultRest":number}. Give 3-6 short form cues.`;

export async function lookupExerciseWithLLM(name: string, config: AiConfig): Promise<LlmResult> {
  try {
    let response: Response;
    if (config.provider === 'openai') response = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` }, body: JSON.stringify({ model: config.model, temperature: 0, messages: [{ role: 'user', content: prompt(name) }] }) });
    else if (config.provider === 'anthropic') response = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: config.model, max_tokens: 600, temperature: 0, messages: [{ role: 'user', content: prompt(name) }] }) });
    else response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt(name) }] }] }) });
    if (!response.ok) return { ok: false, message: 'AI lookup failed. Check the provider and key.' };
    const data = await response.json() as Record<string, any>;
    const text = config.provider === 'openai' ? data.choices?.[0]?.message?.content : config.provider === 'anthropic' ? data.content?.[0]?.text : data.candidates?.[0]?.content?.parts?.[0]?.text;
    const draft = typeof text === 'string' ? parseLLMDraft(text) : null;
    return draft ? { ok: true, draft } : { ok: false, message: 'AI returned an invalid exercise.' };
  } catch { return { ok: false, message: 'AI lookup is unavailable right now.' }; }
}
