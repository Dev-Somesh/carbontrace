'use strict';

const { EMISSION_FACTORS, BENCHMARKS, REDUCTION_TIPS } = require('../data/emissionFactors');

/**
 * Calculate CO2 emissions for a single activity entry
 * @param {string} category - Main category (transport, energy, food, shopping, waste)
 * @param {string} type - Specific activity type
 * @param {number} quantity - Amount consumed
 * @returns {{ kg_co2e: number, factor: number, unit: string }}
 */
function calculateEntryEmissions(category, type, quantity) {
  const categoryFactors = EMISSION_FACTORS[category];
  if (!categoryFactors) {
    throw new Error(`Unknown category: ${category}`);
  }

  const activityFactor = categoryFactors[type];
  if (!activityFactor) {
    throw new Error(`Unknown activity type: ${type} in category: ${category}`);
  }

  const kg_co2e = parseFloat((activityFactor.factor * quantity).toFixed(4));

  return {
    kg_co2e,
    factor: activityFactor.factor,
    unit: activityFactor.unit,
    label: activityFactor.label,
    icon: activityFactor.icon || '📊'
  };
}

/**
 * Calculate total footprint from an array of activity entries
 * @param {Array} entries - Array of { category, type, quantity }
 * @returns {{ total_kg: number, by_category: Object, entries_detail: Array }}
 */
function calculateTotalFootprint(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { total_kg: 0, by_category: {}, entries_detail: [] };
  }

  const by_category = {};
  const entries_detail = [];
  let total_kg = 0;

  for (const entry of entries) {
    const { category, type, quantity } = entry;
    const result = calculateEntryEmissions(category, type, quantity);

    total_kg += result.kg_co2e;

    if (!by_category[category]) {
      by_category[category] = 0;
    }
    by_category[category] = parseFloat((by_category[category] + result.kg_co2e).toFixed(4));

    entries_detail.push({
      ...entry,
      ...result,
      percentage: 0  // filled in below
    });
  }

  total_kg = parseFloat(total_kg.toFixed(4));

  // Add percentage share per entry
  for (const detail of entries_detail) {
    detail.percentage = total_kg > 0
      ? parseFloat(((detail.kg_co2e / total_kg) * 100).toFixed(1))
      : 0;
  }

  // Round category totals
  for (const cat of Object.keys(by_category)) {
    by_category[cat] = parseFloat(by_category[cat].toFixed(2));
  }

  return { total_kg, by_category, entries_detail };
}

/**
 * Generate personalised insights based on footprint data
 * @param {number} total_kg - Total emissions in kg CO2e
 * @param {Object} by_category - Emissions per category
 * @param {string} period - 'day', 'week', 'month', 'year'
 * @returns {Object} insights object
 */
function generateInsights(total_kg, by_category, period = 'month') {
  // Normalise everything to monthly for comparison
  const multipliers = { day: 30, week: 4.33, month: 1, year: 1 / 12 };
  const toMonthly = multipliers[period] || 1;
  const monthly_kg = total_kg * toMonthly;
  const annual_kg = monthly_kg * 12;

  // Comparison benchmarks
  const vs_india = ((annual_kg / BENCHMARKS.india_average_annual_kg) * 100).toFixed(0);
  const vs_global = ((annual_kg / BENCHMARKS.global_average_annual_kg) * 100).toFixed(0);
  const vs_paris = ((annual_kg / BENCHMARKS.paris_target_annual_kg) * 100).toFixed(0);

  // Find biggest contributor
  let topCategory = null;
  let topValue = 0;
  for (const [cat, val] of Object.entries(by_category)) {
    if (val > topValue) {
      topValue = val;
      topCategory = cat;
    }
  }

  // Generate tips for the top category
  const tips = topCategory ? (REDUCTION_TIPS[topCategory] || []).slice(0, 3) : [];

  // Sustainability rating
  let rating, rating_label;
  if (annual_kg <= BENCHMARKS.sustainable_target_annual_kg) {
    rating = 'A+'; rating_label = 'Excellent – below sustainable target';
  } else if (annual_kg <= BENCHMARKS.india_average_annual_kg) {
    rating = 'A'; rating_label = 'Great – below India average';
  } else if (annual_kg <= BENCHMARKS.paris_target_annual_kg) {
    rating = 'B'; rating_label = 'Good – within Paris Agreement targets';
  } else if (annual_kg <= BENCHMARKS.global_average_annual_kg) {
    rating = 'C'; rating_label = 'Average – below global average';
  } else if (annual_kg <= BENCHMARKS.eu_average_annual_kg) {
    rating = 'D'; rating_label = 'Above average – room to improve';
  } else {
    rating = 'E'; rating_label = 'High – significant reduction needed';
  }

  // Equivalences to make numbers tangible
  const equivalences = buildEquivalences(annual_kg);

  return {
    period,
    total_kg,
    annual_projected_kg: parseFloat(annual_kg.toFixed(1)),
    monthly_kg: parseFloat(monthly_kg.toFixed(1)),
    rating,
    rating_label,
    comparison: {
      vs_india_percent: parseInt(vs_india),
      vs_global_percent: parseInt(vs_global),
      vs_paris_target_percent: parseInt(vs_paris),
      india_average_kg: BENCHMARKS.india_average_annual_kg,
      global_average_kg: BENCHMARKS.global_average_annual_kg,
      paris_target_kg: BENCHMARKS.paris_target_annual_kg
    },
    top_category: topCategory,
    top_category_kg: topValue,
    recommended_tips: tips,
    equivalences
  };
}

/**
 * Build tangible real-world equivalences for a CO2 amount
 * @param {number} annual_kg
 * @returns {Array}
 */
function buildEquivalences(annual_kg) {
  return [
    {
      icon: '🌳',
      label: 'Trees needed to absorb this annually',
      value: Math.ceil(annual_kg / 21),
      unit: 'trees'
    },
    {
      icon: '🚗',
      label: 'Equivalent km driven in a petrol car',
      value: Math.round(annual_kg / 0.192),
      unit: 'km'
    },
    {
      icon: '📱',
      label: 'Equivalent smartphones charged',
      value: Math.round(annual_kg / 0.008),
      unit: 'charges'
    },
    {
      icon: '✈️',
      label: 'Equivalent short-haul flights',
      value: Math.round(annual_kg / (0.255 * 1500)),
      unit: 'flights'
    }
  ];
}

/**
 * Get all valid categories and types
 */
function getActivityCatalog() {
  const catalog = {};
  for (const [category, types] of Object.entries(EMISSION_FACTORS)) {
    catalog[category] = Object.entries(types).map(([type, data]) => ({
      type,
      label: data.label,
      unit: data.unit,
      factor: data.factor,
      description: data.description || data.label,
      icon: data.icon || '📊'
    }));
  }
  return catalog;
}

/**
 * Get personalised reduction plan
 * @param {Object} by_category - Current emissions by category
 * @param {string} ambition - 'low', 'medium', 'high'
 * @returns {Array} Ordered list of recommended actions
 */
function getReductionPlan(by_category, ambition = 'medium') {
  const difficultyFilter = {
    low: ['easy'],
    medium: ['easy', 'medium'],
    high: ['easy', 'medium', 'hard']
  }[ambition] || ['easy', 'medium'];

  const plan = [];

  // Sort categories by emissions (highest first)
  const sortedCategories = Object.entries(by_category)
    .sort(([, a], [, b]) => b - a)
    .map(([cat]) => cat);

  for (const cat of sortedCategories) {
    const catTips = (REDUCTION_TIPS[cat] || [])
      .filter(t => difficultyFilter.includes(t.difficulty))
      .slice(0, 2);

    for (const tip of catTips) {
      plan.push({ category: cat, ...tip });
    }
  }

  return plan.slice(0, 8); // Return top 8 actions
}

module.exports = {
  calculateEntryEmissions,
  calculateTotalFootprint,
  generateInsights,
  getActivityCatalog,
  getReductionPlan,
  buildEquivalences
};
