import type { WorkoutSet } from '../types/domain';

export const freshSet = (reps = 10, weight = 0, rest = 90): WorkoutSet => ({
  reps, weight, rest, type: 'working', actualReps: reps, actualWeight: weight, completed: false,
});

export const clamp = (value: number) => Math.max(0, Math.round((Number.isFinite(value) ? value : 0) * 10) / 10);
