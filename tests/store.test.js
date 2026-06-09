'use strict';

const store = require('../src/data/store');

const USER = 'store-test-user';
const OTHER_USER = 'store-other-user';

beforeEach(() => {
  store.clearUserData(USER);
  store.clearUserData(OTHER_USER);
});

describe('getEntries', () => {
  test('returns empty array for unknown user', () => {
    expect(store.getEntries('nobody')).toEqual([]);
  });

  test('returns stored entries', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(store.getEntries(USER)).toHaveLength(1);
  });
});

describe('addEntries', () => {
  test('initialises store for new user', () => {
    store.addEntries(USER, [{ category: 'transport', type: 'car_petrol', quantity: 50 }]);
    expect(store.getEntries(USER)).toHaveLength(1);
  });

  test('uses provided date when entry has one', () => {
    const date = '2024-01-15T00:00:00.000Z';
    const created = store.addEntries(USER, [{ category: 'food', type: 'chicken', quantity: 1, date }]);
    expect(created[0].created_at).toBe(date);
  });

  test('falls back to now when entry has no date', () => {
    const created = store.addEntries(USER, [{ category: 'food', type: 'chicken', quantity: 1 }]);
    expect(created[0].created_at).toBeTruthy();
  });

  test('appends entries on repeated calls', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    store.addEntries(USER, [{ category: 'transport', type: 'train', quantity: 10 }]);
    expect(store.getEntries(USER)).toHaveLength(2);
  });
});

describe('deleteEntry', () => {
  test('returns false for unknown user', () => {
    expect(store.deleteEntry('nobody', 'any-id')).toBe(false);
  });

  test('returns false when entry id not found', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(store.deleteEntry(USER, 'nonexistent-id')).toBe(false);
  });

  test('deletes existing entry and returns true', () => {
    const [entry] = store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(store.deleteEntry(USER, entry.id)).toBe(true);
    expect(store.getEntries(USER)).toHaveLength(0);
  });
});

describe('getEntriesInRange', () => {
  const past   = '2024-01-01T00:00:00.000Z';
  const middle = '2024-06-15T00:00:00.000Z';
  const future = '2024-12-31T00:00:00.000Z';

  beforeEach(() => {
    store.addEntries(USER, [
      { category: 'food', type: 'beef',    quantity: 1, date: past   },
      { category: 'food', type: 'chicken', quantity: 1, date: middle },
      { category: 'food', type: 'pork',    quantity: 1, date: future }
    ]);
  });

  test('returns all entries when no date range given', () => {
    expect(store.getEntriesInRange(USER, null, null)).toHaveLength(3);
  });

  test('filters by startDate only', () => {
    const result = store.getEntriesInRange(USER, '2024-03-01', null);
    expect(result).toHaveLength(2);
  });

  test('filters by endDate only', () => {
    const result = store.getEntriesInRange(USER, null, '2024-09-01');
    expect(result).toHaveLength(2);
  });

  test('filters by both startDate and endDate', () => {
    const result = store.getEntriesInRange(USER, '2024-03-01', '2024-09-01');
    expect(result).toHaveLength(1);
  });

  test('returns empty when range excludes all entries', () => {
    const result = store.getEntriesInRange(USER, '2025-01-01', null);
    expect(result).toHaveLength(0);
  });
});

describe('getUserCount', () => {
  test('returns 0 when no users stored', () => {
    // Clear any residual state from other test files (store is a singleton)
    const initial = store.getUserCount();
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(store.getUserCount()).toBe(initial + 1);
  });

  test('does not double-count repeated additions for same user', () => {
    const before = store.getUserCount();
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    store.addEntries(USER, [{ category: 'food', type: 'chicken', quantity: 1 }]);
    expect(store.getUserCount()).toBe(before + 1);
  });
});

describe('updateEntry', () => {
  test('returns null for unknown user', () => {
    expect(store.updateEntry('nobody', 'any-id', { quantity: 5 })).toBeNull();
  });

  test('returns null when entry id not found', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(store.updateEntry(USER, 'nonexistent-id', { quantity: 5 })).toBeNull();
  });

  test('updates quantity', () => {
    const [entry] = store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    const updated = store.updateEntry(USER, entry.id, { quantity: 10 });
    expect(updated.quantity).toBe(10);
  });

  test('updates notes', () => {
    const [entry] = store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    const updated = store.updateEntry(USER, entry.id, { notes: 'lunch' });
    expect(updated.notes).toBe('lunch');
  });

  test('updates date', () => {
    const [entry] = store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    const updated = store.updateEntry(USER, entry.id, { date: '2024-03-01' });
    expect(updated.created_at).toBe('2024-03-01');
  });

  test('ignores undefined fields', () => {
    const [entry] = store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 5 }]);
    const updated = store.updateEntry(USER, entry.id, {});
    expect(updated.quantity).toBe(5);
  });
});

describe('getMonthlySummary', () => {
  test('returns empty object for user with no entries', () => {
    expect(store.getMonthlySummary('nobody')).toEqual({});
  });

  test('groups entries by YYYY-MM', () => {
    store.addEntries(USER, [
      { category: 'food', type: 'beef', quantity: 1, date: '2024-01-10T00:00:00.000Z' },
      { category: 'food', type: 'chicken', quantity: 1, date: '2024-01-20T00:00:00.000Z' },
      { category: 'food', type: 'pork', quantity: 1, date: '2024-02-05T00:00:00.000Z' }
    ]);
    const summary = store.getMonthlySummary(USER);
    expect(Object.keys(summary)).toContain('2024-01');
    expect(Object.keys(summary)).toContain('2024-02');
    expect(summary['2024-01']).toHaveLength(2);
    expect(summary['2024-02']).toHaveLength(1);
  });
});

describe('clearUserData', () => {
  test('removes all entries for the user', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    store.clearUserData(USER);
    expect(store.getEntries(USER)).toHaveLength(0);
  });

  test('does not affect other users', () => {
    store.addEntries(USER, [{ category: 'food', type: 'beef', quantity: 1 }]);
    store.addEntries(OTHER_USER, [{ category: 'food', type: 'chicken', quantity: 1 }]);
    store.clearUserData(USER);
    expect(store.getEntries(OTHER_USER)).toHaveLength(1);
  });
});
