import type { Template } from '../../types/domain';
import type { Action } from '../actionTypes';
import { createStore } from '../createStore';
import { clamp, freshSet } from '../model';
import { bootState } from './boot';

function reduce(templates: Template[], action: Action): Template[] {
  switch (action.type) {
    case 'template-created':
      return [...templates, { id: action.templateId, name: 'New template', exercises: [] }];
    case 'template-renamed':
      return templates.map((template) => template.id === action.templateId ? { ...template, name: action.name } : template);
    case 'template-deleted':
      return templates.filter((template) => template.id !== action.templateId);
    case 'template-restored': {
      if (templates.some((template) => template.id === action.template.id)) return templates;
      const next = [...templates];
      next.splice(Math.min(action.index, next.length), 0, action.template);
      return next;
    }
    case 'template-exercise-added':
      return templates.map((template) => {
        const { exercise } = action;
        if (template.id !== action.templateId || template.exercises.some((item) => item.exerciseId === exercise.id)) return template;
        const sets = exercise.defaultSets ?? 3;
        const fresh = () => freshSet(exercise.defaultReps ?? 10, 0, exercise.defaultRest ?? 90);
        return { ...template, exercises: [...template.exercises, { exerciseId: exercise.id, name: exercise.name, muscle: exercise.muscle, sets: Array.from({ length: Math.max(1, Math.min(10, sets)) }, fresh) }] };
      });
    case 'template-exercise-removed':
      return templates.map((template) => template.id === action.templateId
        ? { ...template, exercises: template.exercises.filter((_, index) => index !== action.exerciseIndex) }
        : template);
    case 'template-exercise-restored':
      return templates.map((template) => {
        if (template.id !== action.templateId || template.exercises.some((item) => item.exerciseId === action.exercise.exerciseId)) return template;
        const exercises = [...template.exercises];
        exercises.splice(Math.min(action.exerciseIndex, exercises.length), 0, structuredClone(action.exercise));
        return { ...template, exercises };
      });
    case 'template-exercise-edited':
      return templates.map((template) => {
        if (template.id !== action.templateId) return template;
        const copy: Template = structuredClone(template);
        const exercise = copy.exercises[action.exerciseIndex];
        if (!exercise) return template;
        const { field, value } = action;
        if (field === 'sets') {
          const count = Math.min(10, Math.max(1, Math.round(value)));
          const model = exercise.sets.at(-1) ?? freshSet();
          exercise.sets = Array.from({ length: count }, (_, index) => exercise.sets[index] ?? { ...model });
        } else {
          const next = clamp(value);
          exercise.sets = exercise.sets.map((item) => ({
            ...item,
            [field]: next,
            ...(field === 'reps' ? { actualReps: next } : {}),
            ...(field === 'weight' ? { actualWeight: next } : {}),
          }));
        }
        return copy;
      });
    case 'backup-imported':
      return action.backup.templates;
    default:
      return templates;
  }
}

export const templatesStore = createStore(bootState.templates, reduce, (read) => ({
  getTemplates: () => read(),
  getTemplate: (templateId: string) => read().find((item) => item.id === templateId),
}));
