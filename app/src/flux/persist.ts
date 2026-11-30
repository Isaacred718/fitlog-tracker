import { STORE_KEY } from '../lib/legacy';
import { appDispatcher } from './dispatcher';
import { serializeState } from './persistence';
import { exercisesStore, restStore, templatesStore, uiStore, weekPlanStore, workoutsStore } from './stores';

/**
 * Write the data stores to localStorage. uiStore is subscribed too, so the
 * write cadence matches the old store: any interaction can pin the current
 * data snapshot (notably planStart for a new user). Only data fields are
 * written. A change event only marks the data as
 * changed. The write runs after the dispatch ends, so it happens outside the
 * dispatch, once, and with every store up to date.
 */
export function startPersistence(storage: Pick<Storage, 'setItem'>): () => void {
  let changed = false;
  const mark = () => { changed = true; };
  const stops = [workoutsStore, templatesStore, weekPlanStore, restStore, uiStore, exercisesStore].map((store) => store.subscribe(mark));
  stops.push(appDispatcher.onAfterDispatch(() => {
    if (!changed) return;
    changed = false;
    storage.setItem(STORE_KEY, serializeState({
      workouts: workoutsStore.getWorkouts(),
      activeWorkout: workoutsStore.getActiveWorkout(),
      templates: templatesStore.getTemplates(),
      weekPlan: weekPlanStore.getWeekPlan(),
      planOverrides: weekPlanStore.getPlanOverrides(),
      planStart: weekPlanStore.getPlanStart(),
      restEndsAt: restStore.getRestEndsAt(),
      restDuration: restStore.getRestDuration(),
      customExercises: exercisesStore.getExercises(),
    }));
  }));
  return () => stops.forEach((stop) => stop());
}
