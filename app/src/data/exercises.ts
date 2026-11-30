export interface ExerciseOption {
  id: string;
  name: string;
  muscle: string;
  secondaryMuscles?: string[];
  equipment?: string;
  category?: 'strength' | 'cardio' | 'stretching' | 'plyometrics' | 'other';
  level?: 'beginner' | 'intermediate' | 'expert';
  force?: string;
  mechanic?: string;
  instructions?: string[];
  defaultSets?: number;
  defaultReps?: number;
  defaultRest?: number;
  custom?: boolean;
  source?: 'db' | 'llm' | 'db+llm' | 'manual';
}

export const exerciseOptions: ExerciseOption[] = [
  ['barbell-bench-press', 'Barbell Bench Press', 'Chest'], ['incline-bench-press', 'Incline Bench Press', 'Chest'],
  ['dumbbell-fly', 'Dumbbell Fly', 'Chest'], ['overhead-press', 'Overhead Press', 'Shoulders'],
  ['lateral-raise', 'Lateral Raise', 'Shoulders'], ['tricep-pushdown', 'Tricep Pushdown', 'Triceps'],
  ['deadlift', 'Deadlift', 'Back'], ['barbell-row', 'Barbell Row', 'Back'], ['pull-up', 'Pull-up', 'Back'],
  ['lat-pulldown', 'Lat Pulldown', 'Back'], ['face-pull', 'Face Pull', 'Shoulders'], ['barbell-curl', 'Barbell Curl', 'Biceps'],
  ['barbell-squat', 'Barbell Squat', 'Legs'], ['romanian-deadlift', 'Romanian Deadlift', 'Legs'],
  ['leg-press', 'Leg Press', 'Legs'], ['leg-curl', 'Leg Curl', 'Legs'], ['calf-raise', 'Standing Calf Raise', 'Legs'],
  ['plank', 'Plank', 'Core'], ['cable-crunch', 'Cable Crunch', 'Core'],
].map(([id, name, muscle]) => ({ id, name, muscle }));

export function allExercises(custom: ExerciseOption[]): ExerciseOption[] {
  return [...exerciseOptions, ...custom];
}

const CATEGORIES = ['strength', 'cardio', 'stretching', 'plyometrics', 'other'] as const;
const LEVELS = ['beginner', 'intermediate', 'expert'] as const;
const SOURCES = ['db', 'llm', 'db+llm', 'manual'] as const;

/**
 * Rebuild the custom exercise library from a saved state or a backup file.
 * Both are files on the user's device, so nothing is trusted: an entry without
 * an id or a name would hand the catalog an undefined key or crash its search
 * on a non-string name, so it is dropped instead of stored.
 */
export function normalizeCustomExercises(value: unknown): ExerciseOption[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const kept: ExerciseOption[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const words = (field: unknown) => (Array.isArray(field) ? field.filter((part): part is string => typeof part === 'string') : undefined);
    const text = (field: unknown) => (typeof field === 'string' && field ? field : undefined);
    const count = (field: unknown) => (typeof field === 'number' && Number.isFinite(field) && field >= 0 ? field : undefined);
    const exercise: ExerciseOption = { id, name, muscle: text(entry.muscle) ?? 'Other', custom: true };
    const secondaryMuscles = words(entry.secondaryMuscles);
    const instructions = words(entry.instructions);
    const equipment = text(entry.equipment);
    const force = text(entry.force);
    const mechanic = text(entry.mechanic);
    const defaultSets = count(entry.defaultSets);
    const defaultReps = count(entry.defaultReps);
    const defaultRest = count(entry.defaultRest);
    if (secondaryMuscles) exercise.secondaryMuscles = secondaryMuscles;
    if (instructions) exercise.instructions = instructions;
    if (equipment) exercise.equipment = equipment;
    if (force) exercise.force = force;
    if (mechanic) exercise.mechanic = mechanic;
    if (defaultSets !== undefined) exercise.defaultSets = defaultSets;
    if (defaultReps !== undefined) exercise.defaultReps = defaultReps;
    if (defaultRest !== undefined) exercise.defaultRest = defaultRest;
    if (CATEGORIES.includes(entry.category as (typeof CATEGORIES)[number])) exercise.category = entry.category as ExerciseOption['category'];
    if (LEVELS.includes(entry.level as (typeof LEVELS)[number])) exercise.level = entry.level as ExerciseOption['level'];
    if (SOURCES.includes(entry.source as (typeof SOURCES)[number])) exercise.source = entry.source as ExerciseOption['source'];
    kept.push(exercise);
  }
  return kept;
}
