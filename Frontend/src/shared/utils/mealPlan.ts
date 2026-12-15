/**
 * Meal plan / board basis options for hotel bookings. Backed by a free-text
 * string so values inherited from a room type (which is also free-text) are
 * preserved even when they are not one of the canonical options below.
 */
export const MEAL_PLANS: readonly string[] = [
  'Room Only',
  'Bed & Breakfast',
  'Half Board',
  'Full Board',
  'All Inclusive',
  'Soft All Inclusive',
  'Hard All Inclusive',
  'Ultra All Inclusive',
];

export function isMealPlanOption(value: string): boolean {
  return MEAL_PLANS.includes(value);
}

/** i18n key for a canonical meal-plan option ('' for custom free-text values). */
export function mealPlanKey(value: string): string {
  switch (value) {
    case 'Room Only':
      return 'mealPlan.roomOnly';
    case 'Bed & Breakfast':
      return 'mealPlan.bedAndBreakfast';
    case 'Half Board':
      return 'mealPlan.halfBoard';
    case 'Full Board':
      return 'mealPlan.fullBoard';
    case 'All Inclusive':
      return 'mealPlan.allInclusive';
    case 'Soft All Inclusive':
      return 'mealPlan.softAllInclusive';
    case 'Hard All Inclusive':
      return 'mealPlan.hardAllInclusive';
    case 'Ultra All Inclusive':
      return 'mealPlan.ultraAllInclusive';
    default:
      return '';
  }
}

/** Safe normalize: keeps any non-empty trimmed string, else undefined. */
export function normalizeMealPlan(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}