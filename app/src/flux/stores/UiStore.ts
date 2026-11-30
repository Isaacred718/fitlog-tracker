import { nextIncomplete, type SetPointer } from '../../lib/workouts';
import type { Action, Toast } from '../actionTypes';
import { createStore } from '../createStore';
import { appDispatcher } from '../dispatcher';
import { workoutsStore } from './WorkoutsStore';

/** Screen state. None of it is persisted. */
interface State {
  /** The set the bottom dock is editing. */
  focus: SetPointer | null;
  toast: Toast | null;
  /** Toasts waiting behind the visible one, so a second message never
   *  silently discards an earlier toast's Undo. */
  toastQueue: Toast[];
  /** Id of the session finished most recently, so the day panel can celebrate it inline. */
  lastFinishedId: string | null;
}

const enqueue = (state: State, toast: Toast): State =>
  state.toast ? { ...state, toastQueue: [...state.toastQueue, toast] } : { ...state, toast };

const focusOn = (state: State, focus: SetPointer | null): State =>
  state.focus === focus ? state : { ...state, focus };

/** The active workout, after WorkoutsStore handled the current action. */
function updatedWorkout() {
  appDispatcher.waitFor([workoutsStore.dispatchToken]);
  return workoutsStore.getActiveWorkout();
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'workout-started':
      return { ...state, focus: null, lastFinishedId: null };
    case 'workout-discarded':
    case 'exercise-removed':
    case 'set-removed':
      return enqueue(focusOn(state, null), action.toast);
    case 'workout-discard-undone':
      return focusOn(state, action.focus);
    case 'workout-finished':
      return { ...state, focus: null, lastFinishedId: action.workoutId };
    case 'exercise-added': {
      const workout = updatedWorkout();
      return workout ? focusOn(state, { exerciseIndex: workout.exercises.length - 1, setIndex: 0 }) : state;
    }
    case 'set-added': {
      const sets = updatedWorkout()?.exercises[action.exerciseIndex]?.sets;
      return sets ? focusOn(state, { exerciseIndex: action.exerciseIndex, setIndex: sets.length - 1 }) : state;
    }
    case 'set-completed': {
      const workout = updatedWorkout();
      return workout ? focusOn(state, nextIncomplete(workout, action)) : state;
    }
    case 'set-uncompleted':
      return focusOn(state, { exerciseIndex: action.exerciseIndex, setIndex: action.setIndex });
    case 'set-focused':
      return focusOn(state, action.focus);
    case 'day-skipped':
    case 'template-deleted':
    case 'template-exercise-removed':
    case 'custom-exercise-deleted':
    case 'toast-shown':
      return enqueue(state, action.toast);
    case 'toast-dismissed':
      return state.toast || state.toastQueue.length
        ? { ...state, toast: state.toastQueue[0] ?? null, toastQueue: state.toastQueue.slice(1) }
        : state;
    case 'backup-imported':
      return focusOn(state, null);
    default:
      return state;
  }
}

const initial: State = { focus: null, toast: null, toastQueue: [], lastFinishedId: null };

export const uiStore = createStore(initial, reduce, (read) => ({
  getFocus: () => read().focus,
  getToast: () => read().toast,
  getToastQueue: () => read().toastQueue,
  getLastFinishedId: () => read().lastFinishedId,
}));
