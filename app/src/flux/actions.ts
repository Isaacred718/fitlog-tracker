/**
 * Action creators: the only code that dispatches. They own the impure work
 * (ids, clock, toast numbers) and they skip actions that would do nothing, so
 * every store can trust the action it receives.
 */
import { createId, prefillExercise, type SetPointer } from '../lib/workouts';
import { convertLegacyState } from '../lib/legacy';
import { fromKey, isDayKey, todayKey, workoutDayKey } from '../lib/dates';
import type { WeekPlan, Workout } from '../types/domain';
import { exerciseOptions, normalizeCustomExercises, type ExerciseOption } from '../data/exercises';
import type { ExerciseRef, SetField, TemplateField, Toast, UndoAction } from './actionTypes';
import { appDispatcher } from './dispatcher';
import { exercisesStore, restStore, templatesStore, uiStore, weekPlanStore, workoutsStore } from './stores';

let toastId = 0;
const makeToast = (message: string, undo?: UndoAction): Toast => ({ id: ++toastId, message, undo });

export function startWorkout(templateId: string | null, dayKey: string = todayKey()): void {
  const template = templateId ? templatesStore.getTemplate(templateId) : undefined;
  const history = workoutsStore.getWorkouts();
  // Past days are logged at local noon so they land on the right calendar day.
  const date = dayKey === todayKey() ? new Date() : new Date(fromKey(dayKey).setHours(12));
  const workout: Workout = {
    id: createId(),
    templateId: template?.id ?? null,
    name: template?.name ?? 'Workout',
    date: date.toISOString(),
    startTime: Date.now(),
    exercises: (template?.exercises ?? []).map((exercise) => prefillExercise(structuredClone(exercise), history)),
  };
  appDispatcher.dispatch({ type: 'workout-started', workout });
}

export function discardWorkout(): void {
  const workout = workoutsStore.getActiveWorkout();
  if (!workout) return;
  appDispatcher.dispatch({
    type: 'workout-discarded',
    toast: makeToast('Workout discarded', {
      type: 'workout-discard-undone',
      workout,
      restEndsAt: restStore.getRestEndsAt(),
      restDuration: restStore.getRestDuration(),
      focus: uiStore.getFocus(),
    }),
  });
}

export function finishWorkout(): void {
  const active = workoutsStore.getActiveWorkout();
  if (!active || !active.exercises.some((exercise) => exercise.sets.some((item) => item.completed))) return;
  appDispatcher.dispatch({ type: 'workout-finished', workoutId: active.id, finishedAt: Date.now() });
}

export function addExercise(exercise: ExerciseRef): void {
  appDispatcher.dispatch({ type: 'exercise-added', exercise });
}

const normalizeExerciseName = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
const slugify = (name: string) => name.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-exercise';

/** An exercise already in the catalog or the custom library, matched by name. */
export function findExerciseByName(name: string): ExerciseOption | undefined {
  const normalized = normalizeExerciseName(name);
  if (!normalized) return undefined;
  return [...exerciseOptionsForLookup(), ...exercisesStore.getExercises()]
    .find((item) => normalizeExerciseName(item.name) === normalized);
}

export function createCustomExercise(exercise: Omit<ExerciseOption, 'id' | 'custom'>): ExerciseOption | null {
  const name = exercise.name.trim();
  const existing = findExerciseByName(name);
  if (existing) return existing;
  const created: ExerciseOption = { ...exercise, name, id: `${slugify(name)}-${crypto.randomUUID().slice(0, 6)}`, custom: true };
  appDispatcher.dispatch({ type: 'custom-exercise-created', exercise: created });
  return created;
}

function exerciseOptionsForLookup(): ExerciseOption[] {
  return exerciseOptions;
}

export function deleteCustomExercise(exerciseId: string): void {
  const index = exercisesStore.getExercises().findIndex((item) => item.id === exerciseId);
  const exercise = index >= 0 ? exercisesStore.getExercises()[index] : undefined;
  if (!exercise) return;
  appDispatcher.dispatch({
    type: 'custom-exercise-deleted',
    exerciseId,
    toast: makeToast(`${exercise.name} deleted`, { type: 'custom-exercise-restored', index, exercise: structuredClone(exercise) }),
  });
}

export function removeExercise(exerciseIndex: number): void {
  const workout = workoutsStore.getActiveWorkout();
  const exercise = workout?.exercises[exerciseIndex];
  if (!workout || !exercise) return;
  appDispatcher.dispatch({
    type: 'exercise-removed',
    exerciseIndex,
    toast: makeToast(`${exercise.name} removed`, {
      type: 'exercise-restored', workoutId: workout.id, exerciseIndex, exercise: structuredClone(exercise),
    }),
  });
}

export function addSet(exerciseIndex: number): void {
  appDispatcher.dispatch({ type: 'set-added', exerciseIndex });
}

export function removeSet(exerciseIndex: number, setIndex: number): void {
  const workout = workoutsStore.getActiveWorkout();
  const sets = workout?.exercises[exerciseIndex]?.sets;
  const target = sets?.[setIndex];
  if (!workout || !sets || !target || sets.length <= 1) return;
  appDispatcher.dispatch({
    type: 'set-removed',
    exerciseIndex,
    setIndex,
    toast: makeToast(`Set ${setIndex + 1} removed`, {
      type: 'set-restored', workoutId: workout.id, exerciseIndex, setIndex, set: structuredClone(target),
    }),
  });
}

export function updateSet(exerciseIndex: number, setIndex: number, field: SetField, value: number): void {
  appDispatcher.dispatch({ type: 'set-edited', exerciseIndex, setIndex, field, value });
}

export function setRpe(exerciseIndex: number, setIndex: number, rpe: number | null): void {
  appDispatcher.dispatch({ type: 'rpe-set', exerciseIndex, setIndex, rpe });
}

export function completeSet(exerciseIndex: number, setIndex: number): void {
  const target = workoutsStore.getActiveWorkout()?.exercises[exerciseIndex]?.sets[setIndex];
  if (!target || target.completed) return;
  appDispatcher.dispatch({ type: 'set-completed', exerciseIndex, setIndex, completedAt: Date.now() });
}

export function uncompleteSet(exerciseIndex: number, setIndex: number): void {
  appDispatcher.dispatch({ type: 'set-uncompleted', exerciseIndex, setIndex });
}

export function repeatLastSet(exerciseIndex: number, setIndex: number): void {
  appDispatcher.dispatch({ type: 'last-set-repeated', exerciseIndex, setIndex });
}

export function setFocus(focus: SetPointer | null): void {
  appDispatcher.dispatch({ type: 'set-focused', focus });
}

export function addRest(seconds: number): void {
  appDispatcher.dispatch({ type: 'rest-added', seconds });
}

export function skipRest(): void {
  appDispatcher.dispatch({ type: 'rest-skipped' });
}

export function setWeekday(weekday: number, templateId: string | null): void {
  appDispatcher.dispatch({ type: 'weekday-planned', weekday, templateId });
}

export function moveSession(fromDay: string, toDay: string): void {
  appDispatcher.dispatch({ type: 'session-moved', fromDay, toDay });
}

export function skipDay(dayKey: string): void {
  const overrides = weekPlanStore.getPlanOverrides();
  appDispatcher.dispatch({
    type: 'day-skipped',
    dayKey,
    toast: makeToast('Session skipped', {
      type: 'day-skip-undone',
      dayKey,
      hadOverride: Object.prototype.hasOwnProperty.call(overrides, dayKey),
      previous: overrides[dayKey] ?? null,
    }),
  });
}

export function createTemplate(): string {
  const templateId = createId();
  appDispatcher.dispatch({ type: 'template-created', templateId });
  return templateId;
}

export function renameTemplate(templateId: string, name: string): void {
  appDispatcher.dispatch({ type: 'template-renamed', templateId, name });
}

export function deleteTemplate(templateId: string): void {
  const templates = templatesStore.getTemplates();
  const index = templates.findIndex((template) => template.id === templateId);
  if (index < 0) return;
  const template = structuredClone(templates[index]);
  const planDays = Object.entries(weekPlanStore.getWeekPlan()).filter(([, id]) => id === templateId).map(([day]) => Number(day));
  const overrideDays = Object.entries(weekPlanStore.getPlanOverrides()).filter(([, id]) => id === templateId).map(([day]) => day);
  appDispatcher.dispatch({
    type: 'template-deleted',
    templateId,
    toast: makeToast(`${template.name} deleted`, { type: 'template-restored', index, template, planDays, overrideDays }),
  });
}

export function addTemplateExercise(templateId: string, exercise: ExerciseRef): void {
  appDispatcher.dispatch({ type: 'template-exercise-added', templateId, exercise });
}

export function removeTemplateExercise(templateId: string, exerciseIndex: number): void {
  const exercise = templatesStore.getTemplate(templateId)?.exercises[exerciseIndex];
  if (!exercise) return;
  appDispatcher.dispatch({
    type: 'template-exercise-removed',
    templateId,
    exerciseIndex,
    toast: makeToast(`${exercise.name} removed`, {
      type: 'template-exercise-restored', templateId, exerciseIndex, exercise: structuredClone(exercise),
    }),
  });
}

export function updateTemplateExercise(templateId: string, exerciseIndex: number, field: TemplateField, value: number): void {
  appDispatcher.dispatch({ type: 'template-exercise-edited', templateId, exerciseIndex, field, value });
}

export function showToast(message: string): void {
  appDispatcher.dispatch({ type: 'toast-shown', toast: makeToast(message) });
}

export function dismissToast(): void {
  appDispatcher.dispatch({ type: 'toast-dismissed' });
}

/** True when the Undo no longer applies. This check keeps all stores in agreement. */
function isStale(undo: UndoAction): boolean {
  // A newer session owns the slot now.
  if (undo.type === 'workout-discard-undone') return workoutsStore.getActiveWorkout() !== null;
  // The template is already back, so leave the week plan alone too.
  if (undo.type === 'template-restored') return templatesStore.getTemplate(undo.template.id) !== undefined;
  return false;
}

/** The user tapped Undo on a toast: apply its Undo, then show the next toast. */
export function undoToast(toast: Toast): void {
  if (toast.undo && !isStale(toast.undo)) appDispatcher.dispatch(toast.undo);
  dismissToast();
}

/** Replace all data fields from a Settings backup file. Returns false and
 *  changes nothing when the payload is not a usable backup. */
export function importBackup(data: unknown): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const source = data as Record<string, unknown>;
  if (!Array.isArray(source.workouts) || !Array.isArray(source.templates)) return false;
  // Reuse the legacy converter as the normalizer: it validates every
  // record and repairs field-level damage instead of trusting the file.
  const converted = convertLegacyState(source);
  if (!converted) return false;
  const weekPlan: WeekPlan = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  if (source.weekPlan && typeof source.weekPlan === 'object' && !Array.isArray(source.weekPlan)) {
    for (const [day, id] of Object.entries(source.weekPlan as Record<string, unknown>)) {
      const weekday = Number(day);
      if (Number.isInteger(weekday) && weekday >= 0 && weekday <= 6) {
        weekPlan[weekday] = typeof id === 'string' ? id : null;
      }
    }
  }
  const planOverrides: Record<string, string | null> = {};
  if (source.planOverrides && typeof source.planOverrides === 'object' && !Array.isArray(source.planOverrides)) {
    for (const [day, id] of Object.entries(source.planOverrides as Record<string, unknown>)) {
      if (isDayKey(day)) planOverrides[day] = typeof id === 'string' ? id : null;
    }
  }
  appDispatcher.dispatch({
    type: 'backup-imported',
    backup: {
      workouts: converted.workouts,
      templates: converted.templates,
      activeWorkout: converted.activeWorkout,
      weekPlan,
      planOverrides,
      planStart: typeof source.planStart === 'string' && isDayKey(source.planStart)
        ? source.planStart
        : converted.workouts.length ? converted.workouts.map((workout) => workoutDayKey(workout)).sort()[0] : todayKey(),
      customExercises: normalizeCustomExercises(source.customExercises),
    },
  });
  return true;
}
