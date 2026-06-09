'use strict';

const express = require('express');
const router = express.Router();

const {
  calculateTotalFootprint,
  generateInsights,
  getActivityCatalog,
  getReductionPlan,
  calculateEntryEmissions
} = require('../utils/calculator');

const { validate, footprintSchema, reductionPlanSchema } = require('../utils/validators');
const store = require('../data/store');

// ─── Catalog ─────────────────────────────────────────────────────────────────

/**
 * GET /api/catalog
 * Returns all valid activity categories, types, emission factors, and units.
 */
router.get('/catalog', (req, res) => {
  try {
    const catalog = getActivityCatalog();
    res.json({
      success: true,
      data: catalog,
      meta: {
        categories: Object.keys(catalog),
        total_types: Object.values(catalog).reduce((sum, arr) => sum + arr.length, 0)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to load catalog' });
  }
});

// ─── Footprint Calculation ────────────────────────────────────────────────────

/**
 * POST /api/calculate
 * Calculates carbon footprint from a list of activity entries.
 * Does NOT persist data — use /api/track for persistent tracking.
 *
 * Body: { entries: [{category, type, quantity}], period: 'month' }
 */
router.post('/calculate', validate(footprintSchema), (req, res) => {
  try {
    const { entries, period } = req.validatedBody;
    const footprint = calculateTotalFootprint(entries);
    const insights = generateInsights(footprint.total_kg, footprint.by_category, period);

    res.json({
      success: true,
      data: {
        ...footprint,
        insights
      }
    });
  } catch (err) {
    res.status(422).json({
      success: false,
      error: err.message || 'Calculation failed'
    });
  }
});

/**
 * POST /api/calculate/single
 * Calculate emissions for a single activity (quick lookup)
 * Body: { category, type, quantity }
 */
router.post('/calculate/single', (req, res) => {
  const { category, type, quantity } = req.body || {};

  if (!category || !type || quantity === undefined) {
    return res.status(400).json({
      success: false,
      error: 'category, type, and quantity are required'
    });
  }

  if (typeof quantity !== 'number' || quantity < 0) {
    return res.status(400).json({
      success: false,
      error: 'quantity must be a non-negative number'
    });
  }

  try {
    const result = calculateEntryEmissions(category, type, quantity);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message });
  }
});

// ─── Tracking ─────────────────────────────────────────────────────────────────

/**
 * POST /api/track/:userId
 * Persist footprint entries for a user and return insights.
 */
router.post('/track/:userId', validate(footprintSchema), (req, res) => {
  const { userId } = req.params;
  const { entries, period } = req.validatedBody;

  // Sanitise userId — alphanumeric + hyphens only
  if (!/^[a-zA-Z0-9-_]{3,64}$/.test(userId)) {
    return res.status(400).json({
      success: false,
      error: 'userId must be 3–64 alphanumeric characters (hyphens and underscores allowed)'
    });
  }

  try {
    const saved = store.addEntries(userId, entries, period);
    const allEntries = store.getEntries(userId);

    const footprint = calculateTotalFootprint(allEntries.map(e => ({
      category: e.category,
      type: e.type,
      quantity: e.quantity
    })));

    const insights = generateInsights(footprint.total_kg, footprint.by_category, 'month');

    res.status(201).json({
      success: true,
      data: {
        entries_added: saved.length,
        entry_ids: saved.map(e => e.id),
        cumulative_footprint: footprint,
        insights
      }
    });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/track/:userId
 * Retrieve all tracked entries and footprint summary for a user.
 */
router.get('/track/:userId', (req, res) => {
  const { userId } = req.params;
  const { start, end } = req.query;

  if (!/^[a-zA-Z0-9-_]{3,64}$/.test(userId)) {
    return res.status(400).json({ success: false, error: 'Invalid userId format' });
  }

  try {
    const entries = start || end
      ? store.getEntriesInRange(userId, start || null, end || null)
      : store.getEntries(userId);

    if (entries.length === 0) {
      return res.json({
        success: true,
        data: { entries: [], total_kg: 0, by_category: {}, insights: null }
      });
    }

    const footprint = calculateTotalFootprint(entries.map(e => ({
      category: e.category,
      type: e.type,
      quantity: e.quantity
    })));

    const insights = generateInsights(footprint.total_kg, footprint.by_category, 'month');

    res.json({
      success: true,
      data: {
        entries: entries.map(({ userId: _uid, ...rest }) => rest), // strip internal userId
        ...footprint,
        insights
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve data' });
  }
});

/**
 * DELETE /api/track/:userId/:entryId
 * Remove a specific tracked entry.
 */
router.delete('/track/:userId/:entryId', (req, res) => {
  const { userId, entryId } = req.params;

  if (!/^[a-zA-Z0-9-_]{3,64}$/.test(userId)) {
    return res.status(400).json({ success: false, error: 'Invalid userId format' });
  }

  const deleted = store.deleteEntry(userId, entryId);

  if (!deleted) {
    return res.status(404).json({ success: false, error: 'Entry not found' });
  }

  res.json({ success: true, message: 'Entry deleted' });
});

// ─── Insights & Plan ──────────────────────────────────────────────────────────

/**
 * POST /api/insights
 * Generate insights from a footprint summary (without tracking)
 * Body: { total_kg, by_category, period }
 */
router.post('/insights', (req, res) => {
  const { total_kg, by_category, period } = req.body || {};

  if (typeof total_kg !== 'number' || !by_category) {
    return res.status(400).json({
      success: false,
      error: 'total_kg (number) and by_category (object) are required'
    });
  }

  try {
    const insights = generateInsights(total_kg, by_category, period || 'month');
    res.json({ success: true, data: insights });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/plan
 * Get a personalised reduction action plan
 * Body: { by_category, ambition: 'low'|'medium'|'high' }
 */
router.post('/plan', validate(reductionPlanSchema), (req, res) => {
  try {
    const { by_category, ambition } = req.validatedBody;
    const plan = getReductionPlan(by_category, ambition);
    res.json({ success: true, data: { ambition, actions: plan } });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message });
  }
});

// ─── Health ───────────────────────────────────────────────────────────────────

/**
 * GET /api/health
 * Basic health/readiness check
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

module.exports = router;
