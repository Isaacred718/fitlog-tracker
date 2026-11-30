import { afterEach, describe, expect, it, vi } from 'vitest';
import { STORE_KEY } from '../../lib/legacy';

/** Fresh modules for each test: new dispatcher and new stores over the given storage. */
async function boot(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { map.set(key, value); }),
  };
  vi.resetModules();
  vi.stubGlobal('localStorage', storage);
  const actions = await import('../actions');
  const stores = await import('../stores');
  const { startPersistence } = await import('../persist');
  startPersistence(storage);
  return { actions, stores, storage, map };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('stores', () => {
  it('creates the session on workout-started', async () => {
    const { actions, stores } = await boot();
    actions.startWorkout('push-day');
    const active = stores.workoutsStore.getActiveWorkout();
    expect(active?.templateId).toBe('push-day');
    expect(active?.exercises.length).toBeGreaterThan(0);
  });

  it('never carries an RPE rating into a new set', async () => {
    const { actions, stores } = await boot();
    actions.startWorkout(null);
    actions.addExercise({ id: 'deadlift', name: 'Deadlift', muscle: 'Back' });
    actions.setRpe(0, 2, 9);
    actions.completeSet(0, 2);
    actions.addSet(0);
    const sets = stores.workoutsStore.getActiveWorkout()!.exercises[0].sets;
    expect(sets[2].rpe).toBe(9);
    expect(sets).toHaveLength(4);
    expect(sets[3].rpe ?? null).toBeNull();
    expect(sets[3].completed).toBe(false);
    expect(stores.uiStore.getFocus()).toEqual({ exerciseIndex: 0, setIndex: 3 });
  });

  it('moves focus and starts rest from the updated workout (waitFor)', async () => {
    const { actions, stores } = await boot();
    actions.startWorkout(null);
    actions.addExercise({ id: 'deadlift', name: 'Deadlift', muscle: 'Back' });
    actions.completeSet(0, 0);
    expect(stores.uiStore.getFocus()).toEqual({ exerciseIndex: 0, setIndex: 1 });
    expect(stores.restStore.getRestDuration()).toBe(90);
    const endsAt = stores.restStore.getRestEndsAt()!;
    actions.addRest(15);
    expect(stores.restStore.getRestEndsAt()).toBe(endsAt + 15000);
    actions.skipRest();
    expect(stores.restStore.getRestEndsAt()).toBeNull();
  });

  it('records the finished session for the celebration', async () => {
    const { actions, stores } = await boot();
    actions.startWorkout(null);
    actions.addExercise({ id: 'deadlift', name: 'Deadlift', muscle: 'Back' });
    actions.completeSet(0, 0);
    const id = stores.workoutsStore.getActiveWorkout()!.id;
    actions.finishWorkout();
    expect(stores.uiStore.getLastFinishedId()).toBe(id);
    expect(stores.workoutsStore.getActiveWorkout()).toBeNull();
    expect(stores.workoutsStore.getWorkouts()[0].exercises[0].sets).toHaveLength(1);
  });

  it('queues a new toast behind the visible one', async () => {
    const { actions, stores } = await boot();
    actions.showToast('first');
    actions.showToast('second');
    expect(stores.uiStore.getToast()?.message).toBe('first');
    expect(stores.uiStore.getToastQueue().map((toast) => toast.message)).toEqual(['second']);
    actions.dismissToast();
    expect(stores.uiStore.getToast()?.message).toBe('second');
  });

  it('keeps queued Undos independent', async () => {
    const { actions, stores } = await boot();
    const before = stores.templatesStore.getTemplates().map((template) => template.id);
    const plan = stores.weekPlanStore.getWeekPlan();
    actions.deleteTemplate('push-day');
    actions.skipDay('2026-11-30');
    actions.undoToast(stores.uiStore.getToast()!);
    expect(stores.templatesStore.getTemplates().map((template) => template.id)).toEqual(before);
    expect(stores.weekPlanStore.getWeekPlan()).toEqual(plan);
    expect(stores.weekPlanStore.getPlanOverrides()).toEqual({ '2026-11-30': null });
    actions.undoToast(stores.uiStore.getToast()!);
    expect(stores.weekPlanStore.getPlanOverrides()).toEqual({});
    expect(stores.uiStore.getToast()).toBeNull();
  });

  it('does not let a discard Undo replace a newer session', async () => {
    const { actions, stores } = await boot();
    actions.startWorkout('push-day');
    actions.discardWorkout();
    actions.startWorkout('pull-day');
    actions.setFocus({ exerciseIndex: 0, setIndex: 1 });
    actions.undoToast(stores.uiStore.getToast()!);
    expect(stores.workoutsStore.getActiveWorkout()?.templateId).toBe('pull-day');
    expect(stores.uiStore.getFocus()).toEqual({ exerciseIndex: 0, setIndex: 1 });
  });

  it('changes nothing for an invalid backup', async () => {
    const { actions, stores, storage } = await boot();
    const templates = stores.templatesStore.getTemplates();
    expect(actions.importBackup({ workouts: [] })).toBe(false);
    expect(actions.importBackup(null)).toBe(false);
    expect(stores.templatesStore.getTemplates()).toBe(templates);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('emits one change event per handled dispatch and none for an ignored one', async () => {
    const { actions, stores } = await boot();
    const listener = vi.fn();
    stores.workoutsStore.subscribe(listener);
    actions.startWorkout(null);
    expect(listener).toHaveBeenCalledTimes(1);
    actions.showToast('unrelated');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('storage compatibility', () => {
  // The format the zustand persist config wrote: key liftTracker-v3,
  // { state: <partialize fields, in order>, version: 0 }.
  const state = {
    workouts: [{
      id: 'w1', templateId: 'mine', name: 'Mine', date: '2026-11-20T17:00:00.000Z', startTime: 1795194000000, endTime: 1795197600000, duration: 3600000,
      exercises: [{ exerciseId: 'deadlift', name: 'Deadlift', muscle: 'Back', sets: [
        { reps: 5, weight: 225, rest: 120, type: 'working', actualReps: 5, actualWeight: 235, completed: true, rpe: 8 },
      ] }],
    }],
    activeWorkout: null,
    templates: [{ id: 'mine', name: 'Mine', exercises: [] }],
    weekPlan: { 0: null, 1: null, 2: 'mine', 3: null, 4: null, 5: null, 6: null },
    planOverrides: { '2026-11-24': null, '2026-11-25': 'mine' },
    planStart: '2026-11-01',
    restEndsAt: null,
    restDuration: 120,
    customExercises: [],
  };
  const saved = JSON.stringify({ state, version: 0 });

  it('hydrates the same data and does not write at boot', async () => {
    const { stores, storage } = await boot({ [STORE_KEY]: saved });
    expect(stores.workoutsStore.getWorkouts()).toEqual(state.workouts);
    expect(stores.workoutsStore.getActiveWorkout()).toBeNull();
    expect(stores.templatesStore.getTemplates()).toEqual(state.templates);
    expect(stores.weekPlanStore.getWeekPlan()).toEqual(state.weekPlan);
    expect(stores.weekPlanStore.getPlanOverrides()).toEqual(state.planOverrides);
    expect(stores.weekPlanStore.getPlanStart()).toBe('2026-11-01');
    expect(stores.restStore.getRestDuration()).toBe(120);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('writes back the identical JSON shape', async () => {
    const { actions, map } = await boot({ [STORE_KEY]: saved });
    actions.setWeekday(2, null);
    actions.setWeekday(2, 'mine');
    expect(map.get(STORE_KEY)).toBe(saved);
  });

  it('writes once per dispatch, with every store up to date', async () => {
    const { actions, storage, map } = await boot({ [STORE_KEY]: saved });
    actions.deleteTemplate('mine');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const written = JSON.parse(map.get(STORE_KEY)!).state;
    expect(written.weekPlan[2]).toBeNull();
    expect(written.planOverrides).toEqual({ '2026-11-24': null });
  });

  it('fills defaults for an older save without plan fields', async () => {
    const old = JSON.stringify({ state: { workouts: state.workouts, templates: [] }, version: 0 });
    const { stores } = await boot({ [STORE_KEY]: old });
    expect(stores.templatesStore.getTemplates().length).toBeGreaterThan(0);
    expect(stores.weekPlanStore.getWeekPlan()[1]).toBe('push-day');
    expect(stores.weekPlanStore.getPlanOverrides()).toEqual({});
    expect(stores.weekPlanStore.getPlanStart()).toBe('2026-11-20');
  });

  it('runs the legacy migration before hydration', async () => {
    const legacy = JSON.stringify({ templates: [], workouts: state.workouts, activeWorkout: null });
    const { stores } = await boot({ liftTracker: legacy });
    expect(stores.workoutsStore.getWorkouts()).toHaveLength(1);
  });

  it('keeps a corrupt save in place at boot', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { stores, map } = await boot({ [STORE_KEY]: '{oops' });
    expect(stores.workoutsStore.getWorkouts()).toEqual([]);
    expect(map.get(STORE_KEY)).toBe('{oops');
  });

  it('creates, persists, deletes, and restores a custom exercise', async () => {
    const { actions, stores, map } = await boot();
    const created = actions.createCustomExercise({ name: 'Zercher Squat', muscle: 'Legs', defaultSets: 4, defaultReps: 6, defaultRest: 120, source: 'manual' });
    expect(created?.custom).toBe(true);
    expect(stores.exercisesStore.getExercises()).toHaveLength(1);
    expect(JSON.parse(map.get(STORE_KEY)!).state.customExercises[0].name).toBe('Zercher Squat');
    actions.createCustomExercise({ name: ' zercher   squat ', muscle: 'Legs', source: 'manual' });
    expect(stores.exercisesStore.getExercises()).toHaveLength(1);
    actions.deleteCustomExercise(created!.id);
    expect(stores.exercisesStore.getExercises()).toHaveLength(0);
    actions.undoToast(stores.uiStore.getToast()!);
    expect(stores.exercisesStore.getExercises()[0].name).toBe('Zercher Squat');
  });

  it('replaces custom exercises when importing a backup', async () => {
    const { actions, stores } = await boot();
    const exercise = actions.createCustomExercise({ name: 'Good Morning', muscle: 'Back', source: 'manual' });
    expect(actions.importBackup({ workouts: [], templates: [], customExercises: [{ ...exercise!, custom: true }] })).toBe(true);
    expect(stores.exercisesStore.getExercises()).toHaveLength(1);
    expect(stores.exercisesStore.getExercises()[0].name).toBe('Good Morning');
  });

  it('keeps a custom exercise across a reload', async () => {
    const first = await boot();
    const created = first.actions.createCustomExercise({ name: 'Zercher Squat', muscle: 'Legs', defaultSets: 4, defaultReps: 6, defaultRest: 120, source: 'manual' });
    const second = await boot({ [STORE_KEY]: first.map.get(STORE_KEY)! });
    expect(second.stores.exercisesStore.getExercises()).toEqual([created]);
  });

  it('loads an older save that predates custom exercises', async () => {
    const old = JSON.stringify({ state: { workouts: state.workouts, activeWorkout: null, templates: state.templates, weekPlan: state.weekPlan, planOverrides: state.planOverrides, planStart: state.planStart, restEndsAt: null, restDuration: 0 }, version: 0 });
    const { stores } = await boot({ [STORE_KEY]: old });
    expect(stores.exercisesStore.getExercises()).toEqual([]);
    expect(stores.workoutsStore.getWorkouts()).toEqual(state.workouts);
    expect(stores.templatesStore.getTemplates()).toEqual(state.templates);
  });

  it('drops a damaged custom exercise from a saved state', async () => {
    const damaged = JSON.stringify({ state: { ...state, customExercises: [{ id: 'keep', name: 'Good Morning', muscle: 'Back' }, { id: 'no-name' }, { name: 'no-id' }, null] }, version: 0 });
    const { stores } = await boot({ [STORE_KEY]: damaged });
    expect(stores.exercisesStore.getExercises()).toEqual([{ id: 'keep', name: 'Good Morning', muscle: 'Back', custom: true }]);
  });

  it('repairs malformed custom exercises in a backup', async () => {
    const { actions, stores } = await boot();
    expect(actions.importBackup({ workouts: [], templates: [], customExercises: [{ id: 'no-name' }, { id: 'bad', name: 42 }, null, { id: 'leg-press', name: 'Leg Press', muscle: 'Legs', custom: false }] })).toBe(true);
    expect(stores.exercisesStore.getExercises()).toEqual([{ id: 'leg-press', name: 'Leg Press', muscle: 'Legs', custom: true }]);
  });

  it('finds an exercise by name instead of creating a second copy', async () => {
    const { actions, stores } = await boot();
    const created = actions.createCustomExercise({ name: 'Zercher Squat', muscle: 'Legs', source: 'manual' });
    expect(actions.findExerciseByName('  zercher   squat ')).toBe(created);
    expect(actions.createCustomExercise({ name: 'Zercher Squat', muscle: 'Core', source: 'manual' })).toBe(created);
    const builtIn = actions.findExerciseByName('Barbell Bench Press');
    expect(builtIn?.custom).toBeUndefined();
    expect(actions.createCustomExercise({ name: 'barbell bench press', muscle: 'Chest', source: 'manual' })).toBe(builtIn);
    expect(stores.exercisesStore.getExercises()).toHaveLength(1);
  });
});
