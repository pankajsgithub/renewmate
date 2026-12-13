import type { Reminder } from '../types/reminder';

export function createReminder(reminders: Reminder[], reminder: Reminder): Reminder[] {
  return [reminder, ...reminders];
}

export function updateReminder(reminders: Reminder[], reminder: Reminder): Reminder[] {
  return reminders.map((item) => item.id === reminder.id ? reminder : item);
}

export function deleteReminder(reminders: Reminder[], reminderId: string): Reminder[] {
  return reminders.filter((item) => item.id !== reminderId);
}

export function completeReminder(reminders: Reminder[], reminderId: string): Reminder[] {
  return reminders.map((item) =>
    item.id === reminderId
      ? { ...item, completed: true }
      : item,
  );
}

export function getReminderStates(reminders: Reminder[], now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const completed = reminders.filter((reminder) => reminder.completed);
  const active = reminders.filter((reminder) => !reminder.completed);
  const overdue = active.filter((reminder) => {
    const expiry = new Date(reminder.expiryDate);
    expiry.setHours(0, 0, 0, 0);
    return expiry < today;
  });
  const upcoming = active.filter((reminder) => {
    const expiry = new Date(reminder.expiryDate);
    expiry.setHours(0, 0, 0, 0);
    return expiry >= today;
  });

  return {
    upcoming,
    overdue,
    completed,
    upcomingCount: upcoming.length,
    overdueCount: overdue.length,
    completedCount: completed.length,
  };
}
