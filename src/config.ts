/** Все настройки трекера v1. Меняются здесь, а не в интерфейсе. */

export const SCHEMA_VERSION = 1;
/** Записи до этого часа относятся к предыдущему дню. */
export const DAY_BOUNDARY_HOUR = 4;
/** Допуск отклонения от окна приёма пищи до красного статуса, мин. */
export const TOLERANCE_MIN = 30;
export const NEW_WORDS_TARGET = { min: 12, max: 15 } as const;
export const WEIGHT_TARGET_KG = 85;
export const BACKUP_REMINDER_DAYS = 7;
export const CREATINE_DEADLINE = '12:00';
/** Первые дни взвешиваний, по которым прогноз не строится: уходит вода. */
export const FORECAST_SKIP_DAYS = 14;

export const MEAL_SLOTS = ['breakfast', 'lunch', 'earlyDinner', 'lateDinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface MealDef {
  slot: MealSlot;
  title: string;
  /** Родительный падеж: «до обеда», «окно обеда». */
  genitive: string;
  start: string;
  end: string;
}

export const MEALS: readonly MealDef[] = [
  { slot: 'breakfast', title: 'Завтрак', genitive: 'завтрака', start: '09:00', end: '10:00' },
  { slot: 'lunch', title: 'Обед', genitive: 'обеда', start: '13:00', end: '14:00' },
  { slot: 'earlyDinner', title: 'Ранний ужин', genitive: 'раннего ужина', start: '16:30', end: '17:00' },
  { slot: 'lateDinner', title: 'Поздний ужин', genitive: 'позднего ужина', start: '20:30', end: '21:00' },
];

export const MEAL_BY_SLOT = Object.fromEntries(MEALS.map((m) => [m.slot, m])) as Record<MealSlot, MealDef>;

export const CHECK_KEYS = [
  'morningWash',
  'spraysMorning',
  'creatine',
  'finasteride',
  'gym',
  'walk',
  'ankiReviews',
  'phrases',
  'fridgeCheck',
  'spraysEvening',
  'eveningWash',
  'retinal',
  'minoxidil',
] as const;
export type CheckKey = (typeof CHECK_KEYS)[number];

export const CHECK_LABELS: Record<CheckKey, { label: string; hint?: string; full: string }> = {
  morningWash: { label: 'Умывание + крем + SPF', full: 'Утреннее умывание + крем + SPF' },
  spraysMorning: { label: 'Спреи для носа', hint: 'солевой + с витамином A', full: 'Спреи для носа утром' },
  creatine: { label: 'Креатин', hint: 'за день', full: 'Креатин за день' },
  finasteride: { label: 'Финастерид', full: 'Финастерид' },
  gym: { label: 'Спортзал', full: 'Спортзал' },
  walk: { label: 'Прогулка', full: 'Прогулка' },
  ankiReviews: { label: 'Anki: повторения', full: 'Anki: повторения сделаны' },
  phrases: { label: 'Фразы и предложения', full: 'Фразы и предложения на туркменском' },
  fridgeCheck: { label: 'Проверка холодильника', full: 'Проверка холодильника' },
  spraysEvening: { label: 'Спреи для носа', hint: 'солевой + с витамином A', full: 'Спреи для носа вечером' },
  eveningWash: { label: 'Вечернее умывание', full: 'Вечернее умывание' },
  retinal: { label: 'Ретиналь', full: 'Ретиналь' },
  minoxidil: { label: 'Миноксидил', full: 'Миноксидил' },
};

export const CARE_CHECKS: readonly CheckKey[] = [
  'morningWash',
  'spraysMorning',
  'finasteride',
  'spraysEvening',
  'eveningWash',
  'retinal',
  'minoxidil',
];
export const TURKMEN_CHECKS: readonly CheckKey[] = ['ankiReviews', 'phrases'];

export type GroupKey = 'all' | 'care' | 'turkmen' | 'activity';
export const GROUPS = [
  { key: 'all', label: 'Всё' },
  { key: 'care', label: 'Уход' },
  { key: 'turkmen', label: 'Туркменский' },
  { key: 'activity', label: 'Активность' },
] as const satisfies readonly { key: GroupKey; label: string }[];

export interface ScaleDef {
  title: string;
  min: number;
  labels: readonly string[];
}

export const SCALES = {
  sleepQuality: {
    title: 'Качество сна',
    min: 1,
    labels: ['разбит, не выспался', 'плохо', 'нормально', 'хорошо', 'отлично выспался'],
  },
  hunger: {
    title: 'Голод перед едой',
    min: 1,
    labels: ['не голоден, ем по расписанию', 'лёгкий', 'нормальный', 'сильный', 'готов съесть что угодно'],
  },
  drowsiness: {
    title: 'Сонливость после прошлого приёма',
    min: 0,
    labels: ['нет', 'лёгкая вялость', 'заметная', 'клонит в сон'],
  },
  mood: { title: 'Настроение', min: 1, labels: ['очень плохое', 'плохое', 'ровное', 'хорошее', 'отличное'] },
  energy: { title: 'Энергия', min: 1, labels: ['нет сил', 'мало', 'обычная', 'бодрый', 'энергии с запасом'] },
  stress: {
    title: 'Стресс',
    min: 1,
    labels: ['спокоен', 'лёгкий', 'умеренный', 'сильный', 'постоянное напряжение'],
  },
} as const satisfies Record<string, ScaleDef>;

export const SNACK_REASONS = [
  { key: 'hunger', label: 'голод' },
  { key: 'boredom', label: 'скука' },
  { key: 'stress', label: 'стресс, эмоции' },
  { key: 'company', label: 'за компанию' },
  { key: 'available', label: 'было под рукой' },
  { key: 'tired', label: 'усталость' },
  { key: 'other', label: 'другое' },
] as const;
export type SnackReason = (typeof SNACK_REASONS)[number]['key'];

export const SPECIAL_DAYS = [
  { key: 'sick', label: 'болел' },
  { key: 'holiday', label: 'праздник' },
  { key: 'trip', label: 'поездка' },
  { key: 'guests', label: 'гости' },
  { key: 'other', label: 'другое' },
] as const;
export type SpecialDay = (typeof SPECIAL_DAYS)[number]['key'];
