import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

const storage = new Map<string, string>();
const asyncStorageMock = {
  getItem: async (key: string) => storage.get(key) ?? null,
  setItem: async (key: string, value: string) => {
    storage.set(key, value);
  },
};

mock.module('@react-native-async-storage/async-storage', {
  defaultExport: asyncStorageMock,
});

const { loadReminders, REMINDER_STORAGE_KEY, saveReminders } =
  await import('./reminderStorage.ts');

const ottReminder = {
  id: 'ott-1',
  title: 'Netflix',
  category: 'OTT & Subscriptions' as const,
  expiryDate: new Date('2027-05-10T00:00:00.000Z'),
  serviceName: 'Netflix',
  planName: 'Premium',
  subscriptionAmount: '649.99',
  billingCycle: 'Monthly' as const,
};

test('saves and loads OTT reminder fields', async () => {
  storage.clear();

  await saveReminders([ottReminder]);
  const [loaded] = await loadReminders();

  assert.equal(loaded.serviceName, 'Netflix');
  assert.equal(loaded.planName, 'Premium');
  assert.equal(loaded.subscriptionAmount, '649.99');
  assert.equal(loaded.billingCycle, 'Monthly');
  assert.equal(loaded.expiryDate.toISOString(), ottReminder.expiryDate.toISOString());
});

test('loads existing insurance and PUC reminders without OTT fields', async () => {
  storage.set(REMINDER_STORAGE_KEY, JSON.stringify([
    {
      id: 'insurance-1',
      title: 'Car insurance',
      category: 'Vehicle Insurance',
      expiryDate: '2027-06-01T00:00:00.000Z',
    },
    {
      id: 'puc-1',
      title: 'Vehicle PUC',
      category: 'PUC',
      expiryDate: '2027-07-01T00:00:00.000Z',
    },
  ]));

  const loaded = await loadReminders();

  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].category, 'Vehicle Insurance');
  assert.equal(loaded[1].category, 'PUC');
  assert.equal(loaded[0].serviceName, undefined);
  assert.equal(loaded[1].billingCycle, undefined);
});

test('persists edited OTT details', async () => {
  storage.clear();
  await saveReminders([ottReminder]);

  const loaded = await loadReminders();
  const edited = {
    ...loaded[0],
    serviceName: 'Netflix Premium',
    title: 'Netflix Premium',
    planName: 'Standard',
    subscriptionAmount: '799.50',
    billingCycle: 'Yearly' as const,
  };
  await saveReminders([edited]);

  const [reloaded] = await loadReminders();
  assert.equal(reloaded.serviceName, 'Netflix Premium');
  assert.equal(reloaded.planName, 'Standard');
  assert.equal(reloaded.subscriptionAmount, '799.50');
  assert.equal(reloaded.billingCycle, 'Yearly');
});

test('safely loads OTT reminders with missing or malformed optional fields', async () => {
  storage.set(REMINDER_STORAGE_KEY, JSON.stringify([
    {
      id: 'ott-missing',
      title: 'Spotify',
      category: 'OTT & Subscriptions',
      expiryDate: '2027-08-01T00:00:00.000Z',
    },
    {
      id: 'ott-invalid',
      title: 'YouTube Premium',
      category: 'OTT & Subscriptions',
      expiryDate: '2027-09-01T00:00:00.000Z',
      serviceName: 42,
      planName: [],
      subscriptionAmount: {},
      billingCycle: 'Weekly',
    },
  ]));

  const loaded = await loadReminders();

  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].serviceName, undefined);
  assert.equal(loaded[0].subscriptionAmount, undefined);
  assert.equal(loaded[1].title, 'YouTube Premium');
  assert.equal(loaded[1].serviceName, undefined);
  assert.equal(loaded[1].planName, undefined);
  assert.equal(loaded[1].subscriptionAmount, undefined);
  assert.equal(loaded[1].billingCycle, undefined);
});
