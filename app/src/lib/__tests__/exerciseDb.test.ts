import { describe, expect, it } from 'vitest';
import { dbEntryToDraft, rankMatches, type DbEntry } from '../exerciseDb';

const entries: DbEntry[] = [{ name: 'Squat' }, { name: 'Barbell Squat' }, { name: 'Cable Crunch' }, { name: 'Chest Fly' }];
describe('exercise database helpers', () => {
  it('ranks exact, prefix, includes, then token overlap', () => {
    expect(rankMatches('squat', entries).map((entry) => entry.name)).toEqual(['Squat', 'Barbell Squat']);
    expect(rankMatches('cable', entries)[0].name).toBe('Cable Crunch');
  });
  it('maps database muscles and keeps detail', () => {
    expect(dbEntryToDraft({ name: 'Leg Extension', primaryMuscles: ['quadriceps'] })).toMatchObject({ muscle: 'Legs', secondaryMuscles: ['Quadriceps'] });
    expect(dbEntryToDraft({ name: 'Crunch', primaryMuscles: ['abdominals'] }).muscle).toBe('Core');
    expect(dbEntryToDraft({ name: 'Press', primaryMuscles: ['chest'] }).muscle).toBe('Chest');
    expect(dbEntryToDraft({ name: 'Wrist', primaryMuscles: ['wrists'] }).muscle).toBe('Wrists');
  });
});
