import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidOptionalSubscriptionAmount } from './reminderValidation.ts';

test('subscription amount accepts an empty optional value and positive decimal numbers', () => {
  assert.equal(isValidOptionalSubscriptionAmount(''), true);
  assert.equal(isValidOptionalSubscriptionAmount('  '), true);
  assert.equal(isValidOptionalSubscriptionAmount('649'), true);
  assert.equal(isValidOptionalSubscriptionAmount('649.99'), true);
  assert.equal(isValidOptionalSubscriptionAmount(' 649.99 '), true);
});

test('subscription amount rejects zero, negatives, alphabetic input, and malformed numbers', () => {
  for (const amount of ['0', '0.00', '-1', '+1', 'abc', '649/month', '6.4.9', '.99', '649.', '1e3']) {
    assert.equal(isValidOptionalSubscriptionAmount(amount), false, amount);
  }
});
