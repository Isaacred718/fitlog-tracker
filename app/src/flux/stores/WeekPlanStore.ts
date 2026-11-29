import { fromKey } from '../../lib/dates';
import type { WeekPlan } from '../../types/domain';
import type { Action } from '../actionTypes';
import { createStore } from '../createStore';
import { bootState } from './boot';

interface State {
  weekPlan: WeekPlan;
  planOverrides: Record<string, string | null>;
  planStart: string;
}

const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'weekday-planned':
      return { ...state, weekPlan: { ...state.weekPlan, [action.weekday]: action.templateId } };
    case 'session-moved': {
      const { fromDay, toDay } = action;
      const id = has(state.planOverrides, fromDay)
        ? state.planOverrides[fromDay]
        : state.weekPlan[fromDay ? fromKey(fromDay).getDay() : 0];
      return { ...state, planOverrides: { ...state.planOverrides, [fromDay]: null, [toDay]: id ?? null } };
    }
    case 'day-skipped':
      return { ...state, planOverrides: { ...state.planOverrides, [action.dayKey]: null } };
    case 'day-skip-undone': {
      const planOverrides = { ...state.planOverrides };
      if (action.hadOverride) planOverrides[action.dayKey] = action.previous;
      else delete planOverrides[action.dayKey];
      return { ...state, planOverrides };
    }
    case 'template-deleted':
      return {
        ...state,
        weekPlan: Object.fromEntries(Object.entries(state.weekPlan).map(([day, id]) => [day, id === action.templateId ? null : id])) as WeekPlan,
        planOverrides: Object.fromEntries(Object.entries(state.planOverrides).filter(([, id]) => id !== action.templateId)),
      };
    case 'template-restored': {
      // Reclaim only the days that nothing else took after the delete.
      const weekPlan = { ...state.weekPlan };
      for (const day of action.planDays) {
        if (weekPlan[day] === null) weekPlan[day] = action.template.id;
      }
      const planOverrides = { ...state.planOverrides };
      for (const day of action.overrideDays) {
        if (!has(planOverrides, day)) planOverrides[day] = action.template.id;
      }
      return { ...state, weekPlan, planOverrides };
    }
    case 'backup-imported':
      return {
        weekPlan: action.backup.weekPlan,
        planOverrides: action.backup.planOverrides,
        planStart: action.backup.planStart,
      };
    default:
      return state;
  }
}

export const weekPlanStore = createStore(
  { weekPlan: bootState.weekPlan, planOverrides: bootState.planOverrides, planStart: bootState.planStart },
  reduce,
  (read) => ({
    getWeekPlan: () => read().weekPlan,
    getPlanOverrides: () => read().planOverrides,
    getPlanStart: () => read().planStart,
  }),
);
