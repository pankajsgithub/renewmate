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
