'use strict';

const Joi = require('joi');
const { EMISSION_FACTORS } = require('../data/emissionFactors');

// Build valid category/type combos dynamically from data
const validCategories = Object.keys(EMISSION_FACTORS);
const validTypes = {};
for (const [cat, types] of Object.entries(EMISSION_FACTORS)) {
  validTypes[cat] = Object.keys(types);
}

/**
 * Joi schema for a single activity entry
 */
const activityEntrySchema = Joi.object({
  category: Joi.string().valid(...validCategories).required()
    .messages({ 'any.only': `category must be one of: ${validCategories.join(', ')}` }),
  type: Joi.string().required(),
  quantity: Joi.number().min(0).max(100000).required()
    .messages({ 'number.min': 'quantity cannot be negative', 'number.max': 'quantity is unrealistically large' }),
  date: Joi.string().isoDate().optional(),
  notes: Joi.string().max(500).optional().allow('')
});

/**
 * Schema for footprint calculation (batch)
 */
const footprintSchema = Joi.object({
  entries: Joi.array().items(activityEntrySchema).min(1).max(100).required(),
  period: Joi.string().valid('day', 'week', 'month', 'year').default('month')
});

/**
 * Schema for updating mutable fields of a tracked entry (PUT)
 */
const updateEntrySchema = Joi.object({
  quantity: Joi.number().min(0).max(100000).optional(),
  notes:    Joi.string().max(500).optional().allow(''),
  date:     Joi.string().isoDate().optional()
}).min(1).messages({ 'object.min': 'Provide at least one field to update (quantity, notes, date)' });

/**
 * Schema for reduction plan request
 */
const reductionPlanSchema = Joi.object({
  by_category: Joi.object().pattern(
    Joi.string().valid(...validCategories),
    Joi.number().min(0)
  ).min(1).required(),
  ambition: Joi.string().valid('low', 'medium', 'high').default('medium')
});

/**
 * Cross-validate that type belongs to declared category
 */
function validateCategoryTypePair(entry) {
  const { category, type } = entry;
  const allowed = validTypes[category];
  if (allowed && !allowed.includes(type)) {
    return `type "${type}" is not valid for category "${category}". Valid types: ${allowed.join(', ')}`;
  }
  return null;
}

/**
 * Middleware factory — validates req.body against a Joi schema
 */
function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const messages = error.details.map(d => d.message);
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: messages
      });
    }

    // Extra cross-field validation for entries
    if (value.entries) {
      const crossErrors = [];
      for (const entry of value.entries) {
        const err = validateCategoryTypePair(entry);
        if (err) crossErrors.push(err);
      }
      if (crossErrors.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: crossErrors
        });
      }
    }

    req.validatedBody = value;
    next();
  };
}

module.exports = {
  validate,
  footprintSchema,
  reductionPlanSchema,
  updateEntrySchema,
  activityEntrySchema,
  validateCategoryTypePair
};
