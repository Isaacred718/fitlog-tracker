import type { ExerciseOption } from '../data/exercises';

export interface DbEntry { id?: string; name: string; force?: string; level?: string; mechanic?: string; equipment?: string; primaryMuscles?: string[]; secondaryMuscles?: string[]; instructions?: string[]; category?: string }
export const EXERCISE_DB_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const groups: Record<string, string> = { chest: 'Chest', shoulders: 'Shoulders', triceps: 'Triceps', biceps: 'Biceps', forearms: 'Biceps', lats: 'Back', 'middle back': 'Back', 'lower back': 'Back', traps: 'Back', quadriceps: 'Legs', hamstrings: 'Legs', glutes: 'Legs', calves: 'Legs', adductors: 'Legs', abductors: 'Legs', abdominals: 'Core', neck: 'Shoulders' };
const title = (value: string) => value.replace(/\b\w/g, (letter) => letter.toUpperCase());
const tokens = (value: string) => value.toLocaleLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function rankMatches(query: string, entries: DbEntry[]): DbEntry[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  const queryTokens = tokens(needle);
  return entries.map((entry, index) => {
    const name = entry.name.toLocaleLowerCase();
    const nameTokens = tokens(name);
    let score = 0;
    if (name === needle) score = 400;
    else if (name.startsWith(needle)) score = 300;
    else if (name.includes(needle)) score = 200;
    else score = queryTokens.filter((token) => nameTokens.includes(token)).length * 50;
    return { entry, score, index };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 5).map((item) => item.entry);
}

export function dbEntryToDraft(entry: DbEntry): Omit<ExerciseOption, 'id' | 'custom'> {
  const primary = entry.primaryMuscles?.[0] ?? 'Other';
  const muscle = groups[primary.toLocaleLowerCase()] ?? title(primary);
  const detail = title(primary);
  const secondary = [...(entry.secondaryMuscles ?? []).map(title)];
  if (detail !== muscle && !secondary.includes(detail)) secondary.unshift(detail);
  const category = ['strength', 'cardio', 'stretching', 'plyometrics', 'other'].includes(entry.category ?? '') ? entry.category as ExerciseOption['category'] : 'other';
  const level = ['beginner', 'intermediate', 'expert'].includes(entry.level ?? '') ? entry.level as ExerciseOption['level'] : 'intermediate';
  return { name: entry.name, muscle, secondaryMuscles: secondary, equipment: entry.equipment, category, level, force: entry.force, mechanic: entry.mechanic, instructions: entry.instructions, source: 'db', defaultSets: 3, defaultReps: 10, defaultRest: 90 };
}

let sessionEntries: DbEntry[] | null = null;
let pending: Promise<DbEntry[]> | null = null;
export async function loadExerciseDb(): Promise<DbEntry[]> {
  if (sessionEntries) return sessionEntries;
  if (pending) return pending;
  pending = fetch(EXERCISE_DB_URL).then(async (response) => { if (!response.ok) throw new Error('Exercise database unavailable'); return response.json() as Promise<DbEntry[]>; }).then((entries) => { sessionEntries = entries; return entries; }).finally(() => { pending = null; });
  return pending;
}
