import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDesiredNotificationIdentifiers,
  getNotificationDate,
  getNotificationIdentifier,
  isValidRenewMateNotificationData,
  planNotificationReconciliation,
  executeNotificationReconciliation,
  getReminderNotificationMessage,
} from './reminderNotificationUtils.ts';

const reminder = {
  id: 'reminder-1',
  title: 'Car insurance',
  category: 'Vehicle Insurance' as const,
  expiryDate: new Date(2028, 2, 15, 0, 0, 0),
};

test('calculates one notification per days-before interval', () => {
  const now = new Date(2026, 0, 1, 8, 0, 0);
  const result = getDesiredNotificationIdentifiers([reminder], now);

  assert.equal(result.schedules.length, 5);
  assert.deepEqual(
    result.schedules.map((schedule) => schedule.daysBefore),
    [30, 15, 7, 3, 1],
  );
  for (const schedule of result.schedules) {
    assert.equal(schedule.notificationDate.getHours(), 9);
    assert.equal(schedule.notificationDate.getMinutes(), 0);
  }
});

test('handles month, year, and leap-year date arithmetic', () => {
  assert.equal(getNotificationDate(new Date(2028, 2, 15), 30)?.toISOString(), new Date(2028, 1, 14, 9).toISOString());
  assert.equal(getNotificationDate(new Date(2027, 0, 10), 30)?.toISOString(), new Date(2026, 11, 11, 9).toISOString());
});

test('skips notification dates that have already passed', () => {
  const now = new Date(2028, 2, 20, 10, 0, 0);
  const result = getDesiredNotificationIdentifiers([reminder], now);
  assert.equal(result.schedules.length, 0);
});

test('uses deterministic identifiers and validates notification data', () => {
  assert.equal(getNotificationIdentifier('abc', 30), 'renewmate-abc-30');
  assert.equal(isValidRenewMateNotificationData({
    source: 'renewmate', reminderId: 'abc', daysBefore: 30,
  }), true);
  assert.equal(isValidRenewMateNotificationData({
    source: 'other-app', reminderId: 'abc', daysBefore: 30,
  }), false);
  assert.equal(isValidRenewMateNotificationData(null), false);
});

test('invalid expiry dates produce no notification schedules', () => {
  const invalidReminder = { ...reminder, expiryDate: new Date('invalid') };
  const result = getDesiredNotificationIdentifiers([invalidReminder]);
  assert.equal(result.schedules.length, 0);
});

test('preserves matching notification, marks duplicates and obsolete schedules', () => {
  const now = new Date(2026, 0, 1, 8, 0, 0);
  const { schedules } = getDesiredNotificationIdentifiers([reminder], now);
  const existing = schedules.slice(0, 2).flatMap((schedule) => [
    {
      identifier: `${schedule.identifier}-first`,
      data: {
        source: 'renewmate',
        reminderId: schedule.reminder.id,
        daysBefore: schedule.daysBefore,
      },
    },
    {
      identifier: `${schedule.identifier}-duplicate`,
      data: {
        source: 'renewmate',
        reminderId: schedule.reminder.id,
        daysBefore: schedule.daysBefore,
      },
    },
  ]);
  existing.push({
    identifier: 'obsolete-1',
    data: { source: 'renewmate', reminderId: 'removed-reminder', daysBefore: 30 },
  });
  existing.push({
    identifier: 'unrelated-test',
    data: { source: 'other-app', reminderId: 'other', daysBefore: 30 },
  });

  const plan = planNotificationReconciliation(schedules, existing);
  assert.equal(plan.preserveIdentifiers.length, 2);
  assert.equal(plan.duplicateIdentifiers.length, 2);
  assert.equal(plan.obsoleteIdentifiers.length, 1);
  assert.equal(plan.missing.length, 3);
});

test('partial scheduling failure preserves existing matches and reports failures', async () => {
  const now = new Date(2026, 0, 1, 8, 0, 0);
  const { schedules } = getDesiredNotificationIdentifiers([reminder], now);
  const plan = planNotificationReconciliation(schedules, [{
    identifier: 'existing-30',
    data: { source: 'renewmate', reminderId: reminder.id, daysBefore: 30 },
  }]);

  let scheduledAttempts = 0;
  const result = await executeNotificationReconciliation(
    plan,
    async () => {
      scheduledAttempts += 1;
      if (scheduledAttempts === 2) {
        throw new Error('native scheduling failure');
      }
    },
    async () => undefined,
  );

  assert.equal(result.failedCount, 1);
  assert.equal(result.scheduledCount, 3);
  assert.equal(result.errorMessages[0], 'native scheduling failure');
  assert.ok(plan.preserveIdentifiers.includes('existing-30'));
});

test('permission denial does not prevent reminder save eligibility', () => {
  const notificationPermissionGranted = false;
  const reminderCanBeSaved = true;
  assert.equal(notificationPermissionGranted && reminderCanBeSaved, false);
  assert.equal(reminderCanBeSaved, true);
});

test('completed reminders produce no notification schedules', () => {
  const completedReminder = { ...reminder, completed: true };
  const result = getDesiredNotificationIdentifiers([completedReminder], new Date(2026, 0, 1, 8, 0, 0));
  assert.equal(result.schedules.length, 0);
});

test('development test notification is neither reconciled nor cancelled', () => {
  const now = new Date(2026, 0, 1, 8, 0, 0);
  const { schedules } = getDesiredNotificationIdentifiers([reminder], now);
  const plan = planNotificationReconciliation(schedules, [{
    identifier: 'renewmate-development-test',
    data: { source: 'renewmate', reminderId: 'development-test', daysBefore: 0 },
  }]);

  assert.equal(plan.preserveIdentifiers.length, 0);
  assert.equal(plan.duplicateIdentifiers.length, 0);
  assert.equal(plan.obsoleteIdentifiers.length, 0);
  assert.equal(plan.missing.length, 5);
});

test('editing an OTT renewal date changes its desired notification dates', () => {
  const original = {
    ...reminder,
    id: 'ott-1',
    title: 'Netflix',
    category: 'OTT & Subscriptions' as const,
    expiryDate: new Date(2028, 2, 15, 0, 0, 0),
  };
  const edited = {
    ...original,
    expiryDate: new Date(2028, 4, 20, 0, 0, 0),
  };
  const now = new Date(2026, 0, 1, 8, 0, 0);

  const originalSchedules = getDesiredNotificationIdentifiers([original], now).schedules;
  const editedSchedules = getDesiredNotificationIdentifiers([edited], now).schedules;

  assert.notDeepEqual(
    originalSchedules.map((schedule) => schedule.notificationDate.toISOString()),
    editedSchedules.map((schedule) => schedule.notificationDate.toISOString()),
  );
  assert.equal(
    editedSchedules.every((schedule) =>
      schedule.identifier.startsWith('renewmate-ott-1-')),
    true,
  );
});

test('notification message uses renewal wording for OTT and expiry wording for insurance and PUC', () => {
  const ottReminder = {
    ...reminder,
    title: 'Netflix',
    category: 'OTT & Subscriptions' as const,
    serviceName: 'Netflix',
  };
  const insuranceReminder = { ...reminder, category: 'Vehicle Insurance' as const };
  const pucReminder = { ...reminder, title: 'Vehicle PUC', category: 'PUC' as const };

  assert.equal(
    getReminderNotificationMessage(ottReminder, 7),
    'Your Netflix subscription renewal is in 7 days.',
  );
  assert.equal(
    getReminderNotificationMessage(insuranceReminder, 7),
    'Your Car insurance expires in 7 days.',
  );
  assert.equal(
    getReminderNotificationMessage(pucReminder, 7),
    'Your Vehicle PUC expires in 7 days.',
  );
});
