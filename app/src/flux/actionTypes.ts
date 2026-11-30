import type { SetPointer } from '../lib/workouts';
import type { Template, WeekPlan, Workout, WorkoutExercise, WorkoutSet } from '../types/domain';
import type { ExerciseOption } from '../data/exercises';

export type ExerciseRef = ExerciseOption;
export type SetField = 'actualReps' | 'actualWeight';
export type TemplateField = 'sets' | 'reps' | 'weight' | 'rest';

/**
 * Undo is surgical, never a whole-state snapshot: each destructive action
 * captures only what it removed, so two queued Undos cannot clobber each
 * other. An Undo is a plain action object, dispatched when the user taps Undo.
 */
export type UndoAction =
  | { type: 'workout-discard-undone'; workout: Workout; restEndsAt: number | null; restDuration: number; focus: SetPointer | null }
  | { type: 'exercise-restored'; workoutId: string; exerciseIndex: number; exercise: WorkoutExercise }
  | { type: 'set-restored'; workoutId: string; exerciseIndex: number; setIndex: number; set: WorkoutSet }
  | { type: 'day-skip-undone'; dayKey: string; hadOverride: boolean; previous: string | null }
  | { type: 'template-restored'; index: number; template: Template; planDays: number[]; overrideDays: string[] }
  | { type: 'template-exercise-restored'; templateId: string; exerciseIndex: number; exercise: WorkoutExercise }
  | { type: 'custom-exercise-restored'; index: number; exercise: ExerciseOption };

export interface Toast { id: number; message: string; undo?: UndoAction }

export interface BackupData {
  workouts: Workout[];
  templates: Template[];
  activeWorkout: Workout | null;
  weekPlan: WeekPlan;
  planOverrides: Record<string, string | null>;
  planStart: string;
  customExercises: ExerciseOption[];
}

export type Action =
  | UndoAction
  | { type: 'workout-started'; workout: Workout }
  | { type: 'workout-discarded'; toast: Toast }
  | { type: 'workout-finished'; workoutId: string; finishedAt: number }
  | { type: 'exercise-added'; exercise: ExerciseRef }
  | { type: 'exercise-removed'; exerciseIndex: number; toast: Toast }
  | { type: 'set-added'; exerciseIndex: number }
  | { type: 'set-removed'; exerciseIndex: number; setIndex: number; toast: Toast }
  | { type: 'set-edited'; exerciseIndex: number; setIndex: number; field: SetField; value: number }
  | { type: 'rpe-set'; exerciseIndex: number; setIndex: number; rpe: number | null }
  | { type: 'set-completed'; exerciseIndex: number; setIndex: number; completedAt: number }
  | { type: 'set-uncompleted'; exerciseIndex: number; setIndex: number }
  | { type: 'last-set-repeated'; exerciseIndex: number; setIndex: number }
  | { type: 'set-focused'; focus: SetPointer | null }
  | { type: 'rest-added'; seconds: number }
  | { type: 'rest-skipped' }
  | { type: 'weekday-planned'; weekday: number; templateId: string | null }
  | { type: 'session-moved'; fromDay: string; toDay: string }
  | { type: 'day-skipped'; dayKey: string; toast: Toast }
  | { type: 'template-created'; templateId: string }
  | { type: 'template-renamed'; templateId: string; name: string }
  | { type: 'template-deleted'; templateId: string; toast: Toast }
  | { type: 'template-exercise-added'; templateId: string; exercise: ExerciseRef }
  | { type: 'template-exercise-removed'; templateId: string; exerciseIndex: number; toast: Toast }
  | { type: 'template-exercise-edited'; templateId: string; exerciseIndex: number; field: TemplateField; value: number }
  | { type: 'custom-exercise-created'; exercise: ExerciseOption }
  | { type: 'custom-exercise-deleted'; exerciseId: string; toast: Toast }
  | { type: 'toast-shown'; toast: Toast }
  | { type: 'toast-dismissed' }
  | { type: 'backup-imported'; backup: BackupData };
