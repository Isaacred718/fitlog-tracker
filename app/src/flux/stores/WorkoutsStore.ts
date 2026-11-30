import { prefillExercise } from '../../lib/workouts';
import type { Workout, WorkoutExercise } from '../../types/domain';
import type { Action } from '../actionTypes';
import { createStore } from '../createStore';
import { clamp, freshSet } from '../model';
import { bootState } from './boot';

interface State {
  workouts: Workout[];
  activeWorkout: Workout | null;
}

/** Apply a change to a clone of the active workout. `false` means no change. */
function editActive(state: State, change: (workout: Workout) => boolean | void): State {
  if (!state.activeWorkout) return state;
  const workout = structuredClone(state.activeWorkout);
  return change(workout) === false ? state : { ...state, activeWorkout: workout };
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'workout-started':
      return { ...state, activeWorkout: action.workout };
    case 'workout-discarded':
      return state.activeWorkout ? { ...state, activeWorkout: null } : state;
    case 'workout-discard-undone':
      // A newer session owns the slot now.
      return state.activeWorkout ? state : { ...state, activeWorkout: action.workout };
    case 'workout-finished': {
      const active = state.activeWorkout;
      if (!active || active.id !== action.workoutId) return state;
      if (!active.exercises.some((exercise) => exercise.sets.some((item) => item.completed))) return state;
      const finished: Workout = {
        ...active,
        // Drop untouched sets and exercises so history only holds what was lifted.
        exercises: active.exercises
          .map((exercise) => ({ ...exercise, sets: exercise.sets.filter((item) => item.completed) }))
          .filter((exercise) => exercise.sets.length > 0),
        endTime: action.finishedAt,
        // Cap at 12h like the legacy app: a session left open overnight
        // is a forgotten timer, not a 26-hour workout.
        duration: Math.min(action.finishedAt - active.startTime, 12 * 3600 * 1000),
      };
      return { workouts: [...state.workouts, finished], activeWorkout: null };
    }
    case 'exercise-added':
      return editActive(state, (workout) => {
        const { exercise } = action;
        if (workout.exercises.some((item) => item.exerciseId === exercise.id)) return false;
        const planned: WorkoutExercise = {
          exerciseId: exercise.id, name: exercise.name, muscle: exercise.muscle,
           sets: Array.from({ length: Math.max(1, Math.min(10, exercise.defaultSets ?? 3)) }, () => freshSet(exercise.defaultReps ?? 10, 0, exercise.defaultRest ?? 90)),
        };
        workout.exercises.push(prefillExercise(planned, state.workouts));
      });
    case 'exercise-removed':
      return editActive(state, (workout) => { workout.exercises.splice(action.exerciseIndex, 1); });
    case 'exercise-restored':
      if (state.activeWorkout?.id !== action.workoutId) return state;
      return editActive(state, (workout) => {
        if (workout.exercises.some((item) => item.exerciseId === action.exercise.exerciseId)) return false;
        workout.exercises.splice(Math.min(action.exerciseIndex, workout.exercises.length), 0, structuredClone(action.exercise));
      });
    case 'set-added':
      return editActive(state, (workout) => {
        const sets = workout.exercises[action.exerciseIndex]?.sets;
        if (!sets) return false;
        const previous = sets.at(-1);
        // The new set has not been performed: it must not inherit a rating.
        sets.push(previous ? { ...previous, completed: false, rpe: undefined } : freshSet());
      });
    case 'set-removed':
      return editActive(state, (workout) => { workout.exercises[action.exerciseIndex].sets.splice(action.setIndex, 1); });
    case 'set-restored':
      if (state.activeWorkout?.id !== action.workoutId) return state;
      return editActive(state, (workout) => {
        const list = workout.exercises[action.exerciseIndex]?.sets;
        if (!list) return false;
        list.splice(Math.min(action.setIndex, list.length), 0, structuredClone(action.set));
      });
    case 'set-edited':
      return editActive(state, (workout) => {
        const target = workout.exercises[action.exerciseIndex]?.sets[action.setIndex];
        if (!target) return false;
        target[action.field] = clamp(action.value);
      });
    case 'rpe-set':
      return editActive(state, (workout) => {
        const target = workout.exercises[action.exerciseIndex]?.sets[action.setIndex];
        if (!target) return false;
        const { rpe } = action;
        if (rpe === null) { delete target.rpe; return; }
        if (!Number.isInteger(rpe) || rpe < 1 || rpe > 10) return false;
        target.rpe = rpe;
      });
    case 'set-completed':
      return editActive(state, (workout) => {
        const target = workout.exercises[action.exerciseIndex]?.sets[action.setIndex];
        if (!target || target.completed) return false;
        target.completed = true;
      });
    case 'set-uncompleted':
      return editActive(state, (workout) => {
        const target = workout.exercises[action.exerciseIndex]?.sets[action.setIndex];
        if (!target) return false;
        target.completed = false;
      });
    case 'last-set-repeated':
      return editActive(state, (workout) => {
        const sets = workout.exercises[action.exerciseIndex]?.sets;
        const source = sets?.slice(0, action.setIndex).reverse().find((item) => item.completed) ?? sets?.filter((item) => item.completed).at(-1);
        if (!sets?.[action.setIndex] || !source) return false;
        sets[action.setIndex].actualReps = source.actualReps;
        sets[action.setIndex].actualWeight = source.actualWeight;
      });
    case 'backup-imported':
      return { workouts: action.backup.workouts, activeWorkout: action.backup.activeWorkout };
    default:
      return state;
  }
}

export const workoutsStore = createStore(
  { workouts: bootState.workouts, activeWorkout: bootState.activeWorkout },
  reduce,
  (read) => ({
    getWorkouts: () => read().workouts,
    getActiveWorkout: () => read().activeWorkout,
  }),
);
