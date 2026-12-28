export const REMINDER_CATEGORIES = [
  'Vehicle Insurance',
  'PUC',
  'Driving Licence',
  'Vehicle Servicing',
  'Health Insurance',
  'OTT & Subscriptions',
  'Other',
] as const;

export type ReminderCategory = (typeof REMINDER_CATEGORIES)[number];
export const OTT_BILLING_CYCLES = ['Monthly', 'Yearly', 'Other'] as const;
export type OttBillingCycle = (typeof OTT_BILLING_CYCLES)[number];

export interface ReminderAttachment {
  id: string;
  name: string;
  type: 'image' | 'pdf';
  mimeType: string;
  size: number;
  uri: string;
}

export interface Reminder {
  id: string;
  title: string;
  category: ReminderCategory;
  expiryDate: Date;
  notes?: string;
  completed?: boolean;
  serviceName?: string;
  planName?: string;
  subscriptionAmount?: string;
  billingCycle?: OttBillingCycle;
  attachments?: ReminderAttachment[];
}
