import { defaultTemplates } from '../data/templates';
import { normalizeCustomExercises } from '../data/exercises';
import { defaultWeekPlan } from '../lib/plan';
import { migrateLegacyStorage, STORE_KEY } from '../lib/legacy';
import { todayKey, workoutDayKey } from '../lib/dates';
import type { AppState, Workout } from '../types/domain';

/**
 * localStorage compatibility with the earlier zustand `persist` setup:
 * key `liftTracker-v3`, envelope { state, version: 0 }, same state fields.
 */
export const STORAGE_VERSION = 0;

type ReadableStorage = Pick<Storage, 'getItem' | 'setItem'>;

const defaultState = (): AppState => ({
  workouts: [],
  activeWorkout: null,
  templates: defaultTemplates,
  weekPlan: defaultWeekPlan,
  planOverrides: {},
  planStart: todayKey(),
  restEndsAt: null,
  restDuration: 0,
  customExercises: [],
});

function earliestDay(workouts: Workout[] | undefined): string | undefined {
  if (!workouts?.length) return undefined;
  return workouts.map((workout) => workoutDayKey(workout)).sort()[0];
}

function merge(saved: Partial<AppState>): AppState {
  const current = defaultState();
  const state = { ...current, ...saved };
  // Field order matches the persisted JSON. Unknown saved fields are dropped.
  return {
    workouts: state.workouts,
    activeWorkout: state.activeWorkout,
    templates: saved.templates?.length ? saved.templates : current.templates,
    weekPlan: { ...current.weekPlan, ...(saved.weekPlan ?? {}) },
    planOverrides: saved.planOverrides ?? {},
    // Older saves: count the plan from the first logged session, or from today for a new user.
    planStart: saved.planStart ?? earliestDay(saved.workouts) ?? current.planStart,
    restEndsAt: state.restEndsAt,
    restDuration: state.restDuration,
    customExercises: normalizeCustomExercises(saved.customExercises),
  };
}

/** Boot: carry over a legacy save first, then read the app's own key. Does not write that key otherwise. */
export function loadState(storage: ReadableStorage): AppState {
  migrateLegacyStorage(storage);
  try {
    const text = storage.getItem(STORE_KEY);
    if (!text) return defaultState();
    const envelope = JSON.parse(text) as { state?: Partial<AppState>; version?: unknown } | null;
    if (!envelope) return defaultState();
    if (typeof envelope.version === 'number' && envelope.version !== STORAGE_VERSION) {
      console.error(`Saved state has unsupported version ${envelope.version}; starting from defaults`);
      return defaultState();
    }
    return merge(envelope.state ?? {});
  } catch (error) {
    console.error('Saved state could not be read; starting from defaults', error);
    return defaultState();
  }
}

export function serializeState(state: AppState): string {
  return JSON.stringify({ state, version: STORAGE_VERSION });
}
