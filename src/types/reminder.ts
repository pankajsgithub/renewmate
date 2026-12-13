export const REMINDER_CATEGORIES = [
  'Vehicle Insurance',
  'PUC',
  'Driving Licence',
  'Vehicle Servicing',
  'Health Insurance',
  'Other',
] as const;

export type ReminderCategory = (typeof REMINDER_CATEGORIES)[number];

export interface Reminder {
  id: string;
  title: string;
  category: ReminderCategory;
  expiryDate: Date;
  notes?: string;
  completed?: boolean;
}
