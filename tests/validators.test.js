'use strict';

const { validateCategoryTypePair } = require('../src/utils/validators');

describe('validateCategoryTypePair', () => {
  test('returns null for valid pair', () => {
    const result = validateCategoryTypePair({ category: 'transport', type: 'car_petrol' });
    expect(result).toBeNull();
  });

  test('returns error string for invalid type in valid category', () => {
    const result = validateCategoryTypePair({ category: 'transport', type: 'teleporter' });
    expect(typeof result).toBe('string');
    expect(result).toContain('teleporter');
  });

  test('returns null for unknown category (Joi handles this)', () => {
    // Unknown category passes through — Joi catches it upstream
    const result = validateCategoryTypePair({ category: 'unknown', type: 'anything' });
    expect(result).toBeNull();
  });

  test('validates food types correctly', () => {
    expect(validateCategoryTypePair({ category: 'food', type: 'beef' })).toBeNull();
    expect(validateCategoryTypePair({ category: 'food', type: 'unicorn_meat' })).not.toBeNull();
  });

  test('validates energy types correctly', () => {
    expect(validateCategoryTypePair({ category: 'energy', type: 'electricity' })).toBeNull();
    expect(validateCategoryTypePair({ category: 'energy', type: 'nuclear_fusion' })).not.toBeNull();
  });
});
