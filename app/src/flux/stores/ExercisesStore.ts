import type { ExerciseOption } from '../../data/exercises';
import type { Action } from '../actionTypes';
import { createStore } from '../createStore';
import { bootState } from './boot';

function reduce(exercises: ExerciseOption[], action: Action): ExerciseOption[] {
  switch (action.type) {
    case 'custom-exercise-created':
      return exercises.some((item) => item.id === action.exercise.id) ? exercises : [...exercises, action.exercise];
    case 'custom-exercise-deleted':
      return exercises.filter((item) => item.id !== action.exerciseId);
    case 'custom-exercise-restored': {
      if (exercises.some((item) => item.id === action.exercise.id)) return exercises;
      const next = [...exercises];
      next.splice(Math.min(action.index, next.length), 0, action.exercise);
      return next;
    }
    case 'backup-imported':
      return action.backup.customExercises;
    default:
      return exercises;
  }
}

export const exercisesStore = createStore(bootState.customExercises, reduce, (read) => ({
  getExercises: () => read(),
  getExercise: (id: string) => read().find((item) => item.id === id),
}));
