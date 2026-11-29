import { nextIncomplete } from '../../lib/workouts';
import type { Action } from '../actionTypes';
import { createStore } from '../createStore';
import { appDispatcher } from '../dispatcher';
import { bootState } from './boot';
import { workoutsStore } from './WorkoutsStore';

interface State {
  restEndsAt: number | null;
  restDuration: number;
}

const stop = (state: State): State => (state.restEndsAt === null ? state : { ...state, restEndsAt: null });

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'workout-started':
    case 'workout-discarded':
    case 'workout-finished':
    case 'set-uncompleted':
    case 'rest-skipped':
    case 'backup-imported':
      return stop(state);
    case 'workout-discard-undone':
      return { restEndsAt: action.restEndsAt, restDuration: action.restDuration };
    case 'set-completed': {
      appDispatcher.waitFor([workoutsStore.dispatchToken]);
      const workout = workoutsStore.getActiveWorkout();
      const target = workout?.exercises[action.exerciseIndex]?.sets[action.setIndex];
      if (!workout || !target) return state;
      const next = nextIncomplete(workout, action);
      return target.rest > 0 && next
        ? { restEndsAt: action.completedAt + target.rest * 1000, restDuration: target.rest }
        : stop(state);
    }
    case 'rest-added':
      return state.restEndsAt
        ? { restEndsAt: state.restEndsAt + action.seconds * 1000, restDuration: state.restDuration + action.seconds }
        : state;
    default:
      return state;
  }
}

export const restStore = createStore(
  { restEndsAt: bootState.restEndsAt, restDuration: bootState.restDuration },
  reduce,
  (read) => ({
    getRestEndsAt: () => read().restEndsAt,
    getRestDuration: () => read().restDuration,
  }),
);
