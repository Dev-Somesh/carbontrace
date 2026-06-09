'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * In-memory store for footprint entries.
 * In production, replace with a database (PostgreSQL, MongoDB, etc.)
 * Keyed by userId → array of entries
 */
const store = new Map();

/**
 * Get all entries for a user
 * @param {string} userId
 * @returns {Array}
 */
function getEntries(userId) {
  return store.get(userId) || [];
}

/**
 * Add one or more entries for a user
 * @param {string} userId
 * @param {Array} entries
 * @param {string} period
 * @returns {Array} The newly created entry records
 */
function addEntries(userId, entries, period = 'month') {
  if (!store.has(userId)) {
    store.set(userId, []);
  }

  const userEntries = store.get(userId);
  const now = new Date().toISOString();

  const created = entries.map(entry => ({
    id: uuidv4(),
    userId,
    ...entry,
    period,
    created_at: entry.date || now
  }));

  userEntries.push(...created);
  return created;
}

/**
 * Delete a specific entry by id for a user
 * @param {string} userId
 * @param {string} entryId
 * @returns {boolean} true if deleted, false if not found
 */
function deleteEntry(userId, entryId) {
  const entries = store.get(userId);
  if (!entries) return false;

  const index = entries.findIndex(e => e.id === entryId);
  if (index === -1) return false;

  entries.splice(index, 1);
  return true;
}

/**
 * Get entries filtered by date range
 * @param {string} userId
 * @param {string|null} startDate - ISO date string
 * @param {string|null} endDate - ISO date string
 * @returns {Array}
 */
function getEntriesInRange(userId, startDate, endDate) {
  const entries = getEntries(userId);
  return entries.filter(e => {
    const date = new Date(e.created_at);
    if (startDate && date < new Date(startDate)) return false;
    if (endDate && date > new Date(endDate)) return false;
    return true;
  });
}

/**
 * Get all distinct userIds (for admin/stats purposes)
 * @returns {Array}
 */
function getUserCount() {
  return store.size;
}

/**
 * Clear all data for a user (useful for testing or user reset)
 * @param {string} userId
 */
function clearUserData(userId) {
  store.delete(userId);
}

module.exports = {
  getEntries,
  addEntries,
  deleteEntry,
  getEntriesInRange,
  getUserCount,
  clearUserData
};
