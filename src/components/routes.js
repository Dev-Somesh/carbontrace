'use strict';

const express = require('express');
const router = express.Router();

const calculator = require('../utils/calculator');
const { validate, footprintSchema, reductionPlanSchema, updateEntrySchema } = require('../utils/validators');
const store = require('../data/store');

const USER_ID_RE = /^[a-zA-Z0-9-_]{3,64}$/;

function validateUserId(userId, res) {
  if (!USER_ID_RE.test(userId)) {
    res.status(400).json({ success: false, error: 'userId must be 3–64 alphanumeric characters (hyphens and underscores allowed)' });
    return false;
  }
  return true;
}

// ─── Catalog ─────────────────────────────────────────────────────────────────

/**
 * GET /api/catalog
 * Returns all valid activity categories, types, emission factors, and units.
 */
router.get('/catalog', (req, res) => {
  try {
    const catalog = calculator.getActivityCatalog();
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
    const footprint = calculator.calculateTotalFootprint(entries);
    const insights = calculator.generateInsights(footprint.total_kg, footprint.by_category, period);

    res.json({
      success: true,
      data: { ...footprint, insights }
    });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message || 'Calculation failed' });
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
    return res.status(400).json({ success: false, error: 'category, type, and quantity are required' });
  }

  if (typeof quantity !== 'number' || quantity < 0) {
    return res.status(400).json({ success: false, error: 'quantity must be a non-negative number' });
  }

  try {
    const result = calculator.calculateEntryEmissions(category, type, quantity);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message });
  }
});

// ─── Tracking ─────────────────────────────────────────────────────────────────

/**
 * POST /api/track/:userId
 * Persist footprint entries for a user and return cumulative insights.
 */
router.post('/track/:userId', validate(footprintSchema), (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId } = req.params;
  const { entries, period } = req.validatedBody;

  try {
    const saved = store.addEntries(userId, entries, period);
    const allEntries = store.getEntries(userId);

    const footprint = calculator.calculateTotalFootprint(
      allEntries.map(e => ({ category: e.category, type: e.type, quantity: e.quantity }))
    );
    const insights = calculator.generateInsights(footprint.total_kg, footprint.by_category, 'month');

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
 * Query params: ?start=ISO&end=ISO for date filtering
 */
router.get('/track/:userId', (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId } = req.params;
  const { start, end } = req.query;

  try {
    const entries = (start || end)
      ? store.getEntriesInRange(userId, start || null, end || null)
      : store.getEntries(userId);

    if (entries.length === 0) {
      return res.json({ success: true, data: { entries: [], total_kg: 0, by_category: {}, insights: null } });
    }

    const footprint = calculator.calculateTotalFootprint(
      entries.map(e => ({ category: e.category, type: e.type, quantity: e.quantity }))
    );
    const insights = calculator.generateInsights(footprint.total_kg, footprint.by_category, 'month');

    res.json({
      success: true,
      data: {
        entries: entries.map(({ userId: _uid, ...rest }) => rest),
        ...footprint,
        insights
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve data' });
  }
});

/**
 * PUT /api/track/:userId/:entryId
 * Update mutable fields (quantity, notes, date) of a tracked entry.
 */
router.put('/track/:userId/:entryId', validate(updateEntrySchema), (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId, entryId } = req.params;

  const updated = store.updateEntry(userId, entryId, req.validatedBody);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Entry not found' });
  }

  res.json({ success: true, data: updated });
});

/**
 * DELETE /api/track/:userId/:entryId
 * Remove a specific tracked entry.
 */
router.delete('/track/:userId/:entryId', (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId, entryId } = req.params;

  const deleted = store.deleteEntry(userId, entryId);
  if (!deleted) {
    return res.status(404).json({ success: false, error: 'Entry not found' });
  }

  res.json({ success: true, message: 'Entry deleted' });
});

// ─── Summary & Export ─────────────────────────────────────────────────────────

/**
 * GET /api/track/:userId/summary
 * Monthly breakdown of tracked emissions with per-month totals.
 */
router.get('/track/:userId/summary', (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId } = req.params;

  try {
    const monthlyData = store.getMonthlySummary(userId);
    const months = Object.entries(monthlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, entries]) => {
        const footprint = calculator.calculateTotalFootprint(
          entries.map(e => ({ category: e.category, type: e.type, quantity: e.quantity }))
        );
        return { month, entry_count: entries.length, ...footprint };
      });

    res.json({ success: true, data: { months, total_months: months.length } });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate summary' });
  }
});

/**
 * GET /api/track/:userId/export
 * Download all tracked entries as a CSV file.
 */
router.get('/track/:userId/export', (req, res) => {
  if (!validateUserId(req.params.userId, res)) return;
  const { userId } = req.params;

  try {
    const entries = store.getEntries(userId);
    const lines = ['id,category,type,quantity,period,kg_co2e,created_at'];

    for (const e of entries) {
      let kg_co2e = 0;
      try {
        kg_co2e = calculator.calculateEntryEmissions(e.category, e.type, e.quantity).kg_co2e;
      } catch (_) { /* unknown type — emit 0 */ }

      lines.push([e.id, e.category, e.type, e.quantity, e.period || '', kg_co2e, e.created_at].join(','));
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="carbontrace-${userId}.csv"`);
    res.send(lines.join('\n'));
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to export data' });
  }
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
    const insights = calculator.generateInsights(total_kg, by_category, period || 'month');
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
    const plan = calculator.getReductionPlan(by_category, ambition);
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
