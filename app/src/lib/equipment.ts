/** The equipment chips the exercise wizard offers, in display order. */
export const EQUIPMENT_OPTIONS = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Bands', 'Other'] as const;
export type EquipmentOption = (typeof EQUIPMENT_OPTIONS)[number];

/**
 * free-exercise-db writes equipment in its own vocabulary ("body only",
 * "e-z curl bar"), so a database draft never matched a chip label. These
 * aliases put each raw string on the chip it belongs to.
 */
const EQUIPMENT_ALIASES: Record<string, EquipmentOption> = {
  barbell: 'Barbell',
  'e-z curl bar': 'Barbell',
  'ez curl bar': 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  'body only': 'Bodyweight',
  bodyweight: 'Bodyweight',
  'body weight': 'Bodyweight',
  kettlebells: 'Kettlebell',
  kettlebell: 'Kettlebell',
  bands: 'Bands',
  'medicine ball': 'Other',
  'exercise ball': 'Other',
  'foam roll': 'Other',
  other: 'Other',
  none: 'Other',
};

/** The chip a stored or typed equipment value selects, or null when it fits none of them. */
export function equipmentChip(value: string | null | undefined): EquipmentOption | null {
  const key = (value ?? '').trim().toLocaleLowerCase();
  if (!key) return null;
  const label = EQUIPMENT_OPTIONS.find((option) => option.toLocaleLowerCase() === key);
  return label ?? EQUIPMENT_ALIASES[key] ?? null;
}
