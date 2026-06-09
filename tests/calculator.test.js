'use strict';

const {
  calculateEntryEmissions,
  calculateTotalFootprint,
  generateInsights,
  getActivityCatalog,
  getReductionPlan,
  buildEquivalences
} = require('../src/utils/calculator');

describe('calculateEntryEmissions', () => {
  test('calculates petrol car emissions correctly', () => {
    const result = calculateEntryEmissions('transport', 'car_petrol', 100);
    expect(result.kg_co2e).toBeCloseTo(19.2, 1);
    expect(result.unit).toBe('km');
    expect(result.label).toBe('Petrol car');
  });

  test('returns zero for bicycle', () => {
    const result = calculateEntryEmissions('transport', 'bicycle', 50);
    expect(result.kg_co2e).toBe(0);
  });

  test('calculates beef emissions correctly', () => {
    const result = calculateEntryEmissions('food', 'beef', 1);
    expect(result.kg_co2e).toBeCloseTo(27.0, 1);
  });

  test('throws for unknown category', () => {
    expect(() => calculateEntryEmissions('spaceship', 'rocket', 1)).toThrow('Unknown category');
  });

  test('throws for unknown type in valid category', () => {
    expect(() => calculateEntryEmissions('transport', 'teleporter', 1)).toThrow('Unknown activity type');
  });

  test('handles zero quantity', () => {
    const result = calculateEntryEmissions('energy', 'electricity', 0);
    expect(result.kg_co2e).toBe(0);
  });

  test('returns negative value for recycled waste (carbon saving)', () => {
    const result = calculateEntryEmissions('waste', 'recycled', 10);
    expect(result.kg_co2e).toBeLessThan(0);
  });
});

describe('calculateTotalFootprint', () => {
  const sampleEntries = [
    { category: 'transport', type: 'car_petrol', quantity: 200 },
    { category: 'food', type: 'beef', quantity: 2 },
    { category: 'energy', type: 'electricity', quantity: 100 }
  ];

  test('returns correct total', () => {
    const result = calculateTotalFootprint(sampleEntries);
    expect(result.total_kg).toBeGreaterThan(0);
    expect(typeof result.total_kg).toBe('number');
  });

  test('groups by category correctly', () => {
    const result = calculateTotalFootprint(sampleEntries);
    expect(result.by_category).toHaveProperty('transport');
    expect(result.by_category).toHaveProperty('food');
    expect(result.by_category).toHaveProperty('energy');
  });

  test('percentage sums to ~100', () => {
    const result = calculateTotalFootprint(sampleEntries);
    const total = result.entries_detail.reduce((s, e) => s + e.percentage, 0);
    expect(total).toBeCloseTo(100, 0);
  });

  test('returns empty result for empty array', () => {
    const result = calculateTotalFootprint([]);
    expect(result.total_kg).toBe(0);
    expect(result.entries_detail).toHaveLength(0);
  });

  test('handles single entry', () => {
    const result = calculateTotalFootprint([{ category: 'food', type: 'beef', quantity: 1 }]);
    expect(result.entries_detail[0].percentage).toBe(100);
  });
});

describe('generateInsights', () => {
  test('generates rating for high emitter', () => {
    const insights = generateInsights(1000, { transport: 800, food: 200 }, 'month');
    expect(insights.rating).toBeTruthy();
    expect(['A+', 'A', 'B', 'C', 'D', 'E']).toContain(insights.rating);
  });

  test('low emitter gets good rating', () => {
    const insights = generateInsights(10, { transport: 5, food: 5 }, 'month');
    expect(['A+', 'A', 'B']).toContain(insights.rating);
  });

  test('includes comparison benchmarks', () => {
    const insights = generateInsights(200, { transport: 200 }, 'month');
    expect(insights.comparison).toHaveProperty('vs_india_percent');
    expect(insights.comparison).toHaveProperty('vs_global_percent');
    expect(insights.comparison).toHaveProperty('vs_paris_target_percent');
  });

  test('projects annual from monthly', () => {
    const insights = generateInsights(100, { transport: 100 }, 'month');
    expect(insights.annual_projected_kg).toBeCloseTo(1200, 0);
  });

  test('identifies top category', () => {
    const insights = generateInsights(300, { food: 250, transport: 50 }, 'month');
    expect(insights.top_category).toBe('food');
  });

  test('includes equivalences', () => {
    const insights = generateInsights(200, { energy: 200 }, 'month');
    expect(Array.isArray(insights.equivalences)).toBe(true);
    expect(insights.equivalences.length).toBeGreaterThan(0);
  });

  test('handles day period normalisation', () => {
    const insights = generateInsights(5, { transport: 5 }, 'day');
    expect(insights.annual_projected_kg).toBeGreaterThan(0);
  });

  test('handles year period normalisation', () => {
    // 100 kg/year → monthly = 100/12, annual = 100/12 * 12 = 100
    const insights = generateInsights(100, { transport: 100 }, 'year');
    expect(insights.annual_projected_kg).toBeCloseTo(100, 0);
  });

  test('falls back to multiplier 1 for unknown period', () => {
    const insights = generateInsights(100, { transport: 100 }, 'decade');
    expect(insights.annual_projected_kg).toBeGreaterThan(0);
  });

  test('B rating for emissions within Paris target but above India average', () => {
    // annual 2160 kg: > india_average (1900) but <= paris_target (2300)
    const insights = generateInsights(180, { transport: 180 }, 'month');
    expect(insights.rating).toBe('B');
  });

  test('D rating for emissions above global average but within EU average', () => {
    // annual 6000 kg: > global_average (4700) but <= eu_average (7000)
    const insights = generateInsights(500, { transport: 500 }, 'month');
    expect(insights.rating).toBe('D');
  });

  test('handles empty by_category with no tips', () => {
    const insights = generateInsights(50, {}, 'month');
    expect(insights.top_category).toBeNull();
    expect(insights.recommended_tips).toHaveLength(0);
  });
});

describe('getActivityCatalog', () => {
  test('returns catalog with all main categories', () => {
    const catalog = getActivityCatalog();
    expect(catalog).toHaveProperty('transport');
    expect(catalog).toHaveProperty('food');
    expect(catalog).toHaveProperty('energy');
    expect(catalog).toHaveProperty('shopping');
    expect(catalog).toHaveProperty('waste');
  });

  test('each type has required fields', () => {
    const catalog = getActivityCatalog();
    for (const types of Object.values(catalog)) {
      for (const t of types) {
        expect(t).toHaveProperty('type');
        expect(t).toHaveProperty('label');
        expect(t).toHaveProperty('unit');
        expect(t).toHaveProperty('factor');
      }
    }
  });
});

describe('getReductionPlan', () => {
  const mockByCategory = { transport: 150, food: 80, energy: 40 };

  test('returns array of actions', () => {
    const plan = getReductionPlan(mockByCategory, 'medium');
    expect(Array.isArray(plan)).toBe(true);
    expect(plan.length).toBeGreaterThan(0);
  });

  test('easy ambition filters to easy tips only', () => {
    const plan = getReductionPlan(mockByCategory, 'low');
    for (const action of plan) {
      expect(action.difficulty).toBe('easy');
    }
  });

  test('hard ambition includes all difficulties', () => {
    const plan = getReductionPlan(mockByCategory, 'high');
    const diffs = plan.map(a => a.difficulty);
    expect(diffs).toContain('easy');
  });

  test('returns max 8 actions', () => {
    const plan = getReductionPlan(mockByCategory, 'high');
    expect(plan.length).toBeLessThanOrEqual(8);
  });

  test('unknown ambition falls back to medium filter', () => {
    const plan = getReductionPlan(mockByCategory, 'extreme');
    expect(Array.isArray(plan)).toBe(true);
    for (const action of plan) {
      expect(['easy', 'medium']).toContain(action.difficulty);
    }
  });
});

describe('buildEquivalences', () => {
  test('returns array with expected equivalences', () => {
    const equiv = buildEquivalences(2400);
    expect(Array.isArray(equiv)).toBe(true);
    expect(equiv.length).toBeGreaterThan(0);
  });

  test('trees value is positive integer', () => {
    const equiv = buildEquivalences(2400);
    const trees = equiv.find(e => e.unit === 'trees');
    expect(trees.value).toBeGreaterThan(0);
    expect(Number.isInteger(trees.value)).toBe(true);
  });
});
