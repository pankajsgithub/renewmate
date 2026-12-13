import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDesiredNotificationIdentifiers,
  getNotificationDate,
  getNotificationIdentifier,
  isValidRenewMateNotificationData,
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
