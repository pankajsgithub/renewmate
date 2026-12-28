import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeReminder,
  createReminder,
  deleteReminder,
  getReminderStates,
  updateReminder,
} from './reminderManagement.ts';

const baseReminder = {
  id: 'r1',
  title: 'Insurance',
  category: 'Vehicle Insurance' as const,
  expiryDate: new Date(2027, 0, 10),
};

test('create, update, delete and complete affect only the intended reminder', () => {
  const second = { ...baseReminder, id: 'r2', title: 'PUC' };
  const created = createReminder([second], baseReminder);
  assert.equal(created.length, 2);

  const updated = updateReminder(created, { ...baseReminder, title: 'Updated insurance' });
  assert.equal(updated.find((item) => item.id === 'r1')?.title, 'Updated insurance');
  assert.equal(updated.find((item) => item.id === 'r2')?.title, 'PUC');

  const completed = completeReminder(updated, 'r1');
  assert.equal(completed.find((item) => item.id === 'r1')?.completed, true);
  assert.equal(completed.find((item) => item.id === 'r2')?.completed, undefined);

  const deleted = deleteReminder(completed, 'r1');
  assert.equal(deleted.length, 1);
  assert.equal(deleted[0].id, 'r2');
});

test('states separate upcoming, overdue and completed reminders', () => {
  const now = new Date(2027, 0, 10);
  const upcoming = { ...baseReminder, id: 'upcoming', expiryDate: new Date(2027, 0, 11) };
  const overdue = { ...baseReminder, id: 'overdue', expiryDate: new Date(2027, 0, 9) };
  const completed = { ...baseReminder, id: 'completed', completed: true, expiryDate: new Date(2027, 0, 9) };

  const states = getReminderStates([upcoming, overdue, completed], now);
  assert.equal(states.upcomingCount, 1);
  assert.equal(states.overdueCount, 1);
  assert.equal(states.completedCount, 1);
});

test('OTT reminder fields are created and updated through the existing reminder model', () => {
  const ottReminder = {
    ...baseReminder,
    id: 'ott-1',
    title: 'Netflix',
    category: 'OTT & Subscriptions' as const,
    serviceName: 'Netflix',
    planName: 'Premium',
    subscriptionAmount: '649',
    billingCycle: 'Monthly' as const,
  };

  const created = createReminder([], ottReminder);
  assert.equal(created[0].title, 'Netflix');
  assert.equal(created[0].serviceName, 'Netflix');
  assert.equal(created[0].billingCycle, 'Monthly');

  const updated = updateReminder(created, {
    ...ottReminder,
    planName: 'Standard',
    billingCycle: 'Yearly',
  });
  assert.equal(updated[0].planName, 'Standard');
  assert.equal(updated[0].billingCycle, 'Yearly');
});
