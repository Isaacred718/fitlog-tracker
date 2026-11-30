import { describe, expect, it } from 'vitest';
import { EQUIPMENT_OPTIONS, equipmentChip } from '../equipment';
import { dbEntryToDraft } from '../exerciseDb';

describe('equipment chips', () => {
  it('selects the chip for the equipment value a database entry prefills', () => {
    expect(equipmentChip(dbEntryToDraft({ name: 'Barbell Squat', equipment: 'barbell' }).equipment)).toBe('Barbell');
    expect(equipmentChip(dbEntryToDraft({ name: 'Dumbbell Fly', equipment: 'dumbbell' }).equipment)).toBe('Dumbbell');
    expect(equipmentChip(dbEntryToDraft({ name: 'Cable Crunch', equipment: 'cable' }).equipment)).toBe('Cable');
    expect(equipmentChip(dbEntryToDraft({ name: 'Push-up', equipment: 'body only' }).equipment)).toBe('Bodyweight');
    expect(equipmentChip(dbEntryToDraft({ name: 'Kettlebell Swing', equipment: 'kettlebells' }).equipment)).toBe('Kettlebell');
    expect(equipmentChip(dbEntryToDraft({ name: 'Barbell Curl', equipment: 'e-z curl bar' }).equipment)).toBe('Barbell');
    expect(equipmentChip(dbEntryToDraft({ name: 'Crunch', equipment: 'body only' }).equipment)).toBe('Bodyweight');
    // free-exercise-db has entries with no equipment at all.
    expect(equipmentChip(dbEntryToDraft({ name: 'Plank' }).equipment)).toBeNull();
  });

  it('matches the chip labels themselves, whatever the case', () => {
    for (const option of EQUIPMENT_OPTIONS) expect(equipmentChip(option.toLowerCase())).toBe(option);
    expect(equipmentChip('  BARBELL ')).toBe('Barbell');
    expect(equipmentChip('Bodyweight')).toBe('Bodyweight');
  });

  it('leaves every chip unselected for text that fits none', () => {
    expect(equipmentChip('')).toBeNull();
    expect(equipmentChip(undefined)).toBeNull();
    expect(equipmentChip('trap bar')).toBeNull();
  });
});
