'use strict';

const request = require('supertest');
const app = require('../src/app');

describe('GET /api/health', () => {
  it('returns 200 with ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
  });
});

describe('GET /api/catalog', () => {
  it('returns all categories', async () => {
    const res = await request(app).get('/api/catalog');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('transport');
    expect(res.body.data).toHaveProperty('food');
    expect(res.body.meta.categories.length).toBeGreaterThan(0);
  });
});

describe('POST /api/calculate', () => {
  const validPayload = {
    entries: [
      { category: 'transport', type: 'car_petrol', quantity: 100 },
      { category: 'food', type: 'beef', quantity: 2 }
    ],
    period: 'month'
  };

  it('calculates footprint for valid entries', async () => {
    const res = await request(app).post('/api/calculate').send(validPayload);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total_kg).toBeGreaterThan(0);
    expect(res.body.data.insights).toBeDefined();
  });

  it('returns rating in insights', async () => {
    const res = await request(app).post('/api/calculate').send(validPayload);
    const { rating } = res.body.data.insights;
    expect(['A+', 'A', 'B', 'C', 'D', 'E']).toContain(rating);
  });

  it('returns 400 for missing entries', async () => {
    const res = await request(app).post('/api/calculate').send({ period: 'month' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for empty entries array', async () => {
    const res = await request(app).post('/api/calculate').send({ entries: [], period: 'month' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid category', async () => {
    const res = await request(app).post('/api/calculate').send({
      entries: [{ category: 'spaceship', type: 'rocket', quantity: 1 }],
      period: 'month'
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('returns 400 for invalid type within valid category', async () => {
    const res = await request(app).post('/api/calculate').send({
      entries: [{ category: 'transport', type: 'teleporter', quantity: 1 }],
      period: 'month'
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 for negative quantity', async () => {
    const res = await request(app).post('/api/calculate').send({
      entries: [{ category: 'transport', type: 'car_petrol', quantity: -5 }],
      period: 'month'
    });
    expect(res.status).toBe(400);
  });

  it('rejects oversized requests (too many entries)', async () => {
    const entries = Array(101).fill({ category: 'transport', type: 'car_petrol', quantity: 1 });
    const res = await request(app).post('/api/calculate').send({ entries, period: 'month' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/calculate/single', () => {
  it('returns single activity emissions', async () => {
    const res = await request(app).post('/api/calculate/single').send({
      category: 'food', type: 'beef', quantity: 1
    });
    expect(res.status).toBe(200);
    expect(res.body.data.kg_co2e).toBeCloseTo(27, 0);
  });

  it('returns 400 for missing fields', async () => {
    const res = await request(app).post('/api/calculate/single').send({ category: 'food' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for negative quantity', async () => {
    const res = await request(app).post('/api/calculate/single').send({
      category: 'food', type: 'beef', quantity: -1
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when quantity is a string', async () => {
    const res = await request(app).post('/api/calculate/single').send({
      category: 'food', type: 'beef', quantity: 'many'
    });
    expect(res.status).toBe(400);
  });

  it('returns 422 for unknown category or type', async () => {
    const res = await request(app).post('/api/calculate/single').send({
      category: 'spaceship', type: 'rocket', quantity: 1
    });
    expect(res.status).toBe(422);
  });
});

describe('POST /api/track/:userId', () => {
  it('saves entries and returns insights', async () => {
    const res = await request(app).post('/api/track/testuser123').send({
      entries: [{ category: 'transport', type: 'train', quantity: 50 }],
      period: 'month'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.entries_added).toBe(1);
    expect(res.body.data.entry_ids).toHaveLength(1);
  });

  it('rejects invalid userId', async () => {
    const res = await request(app).post('/api/track/!!bad!!').send({
      entries: [{ category: 'transport', type: 'train', quantity: 50 }],
      period: 'month'
    });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/track/:userId', () => {
  it('returns empty state for new user', async () => {
    const res = await request(app).get('/api/track/newuserxyz999');
    expect(res.status).toBe(200);
    expect(res.body.data.entries).toHaveLength(0);
  });

  it('returns saved entries for existing user', async () => {
    const userId = 'existing-test-user-456';
    await request(app).post(`/api/track/${userId}`).send({
      entries: [{ category: 'energy', type: 'electricity', quantity: 200 }],
      period: 'month'
    });

    const res = await request(app).get(`/api/track/${userId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.entries.length).toBeGreaterThan(0);
  });

  it('returns 400 for invalid userId format', async () => {
    const res = await request(app).get('/api/track/!!bad!!');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('filters entries by date range when start/end provided', async () => {
    const userId = 'range-test-user';
    await request(app).post(`/api/track/${userId}`).send({
      entries: [{ category: 'transport', type: 'train', quantity: 20 }],
      period: 'month'
    });

    const res = await request(app).get(`/api/track/${userId}?start=2020-01-01&end=2030-01-01`);
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/track/:userId/:entryId', () => {
  it('deletes an existing entry', async () => {
    const userId = 'delete-test-user';
    const postRes = await request(app).post(`/api/track/${userId}`).send({
      entries: [{ category: 'food', type: 'chicken', quantity: 1 }],
      period: 'month'
    });

    const entryId = postRes.body.data.entry_ids[0];
    const delRes = await request(app).delete(`/api/track/${userId}/${entryId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);
  });

  it('returns 404 for non-existent entry', async () => {
    const res = await request(app).delete('/api/track/someuser/nonexistent-id-999');
    expect(res.status).toBe(404);
  });

  it('returns 400 for invalid userId format', async () => {
    const res = await request(app).delete('/api/track/!!bad!!/some-entry-id');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe('POST /api/insights', () => {
  it('returns insights for provided footprint data', async () => {
    const res = await request(app).post('/api/insights').send({
      total_kg: 300,
      by_category: { transport: 200, food: 100 },
      period: 'month'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.rating).toBeDefined();
    expect(res.body.data.equivalences).toBeDefined();
  });

  it('returns 400 for missing total_kg', async () => {
    const res = await request(app).post('/api/insights').send({
      by_category: { transport: 200 }
    });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/plan', () => {
  it('returns action plan for given category data', async () => {
    const res = await request(app).post('/api/plan').send({
      by_category: { transport: 200, food: 100 },
      ambition: 'medium'
    });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.actions)).toBe(true);
    expect(res.body.data.actions.length).toBeGreaterThan(0);
  });

  it('respects ambition level', async () => {
    const res = await request(app).post('/api/plan').send({
      by_category: { transport: 200 },
      ambition: 'low'
    });
    expect(res.status).toBe(200);
    for (const action of res.body.data.actions) {
      expect(action.difficulty).toBe('easy');
    }
  });

  it('returns 400 for missing by_category', async () => {
    const res = await request(app).post('/api/plan').send({ ambition: 'medium' });
    expect(res.status).toBe(400);
  });
});

describe('Security headers', () => {
  it('sets X-Content-Type-Options header', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('sets X-Frame-Options header', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-frame-options']).toBeDefined();
  });
});

describe('404 handling', () => {
  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
