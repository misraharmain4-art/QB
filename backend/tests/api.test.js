const request = require('supertest');
const app = require('../app');
const ExpiryService = require('../services/ExpiryService');
const { closePool } = require('../config/database');

afterAll(async () => {
  await closePool();
});

describe('QuickBasket API Health & Security', () => {
  test('GET / returns API info 200', async () => {
    const res = await request(app).get('/').set('Accept', 'application/json');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /api/v1/health returns ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('POST /api/v1/auth/register rejects missing fields with 400', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/cart rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/cart');
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/admin/dashboard/kpis rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard/kpis');
    expect(res.status).toBe(401);
  });

  test('POST /api/v1/upload/image rejects unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/v1/upload/image');
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/location/reverse rejects invalid coordinates with 400', async () => {
    const res = await request(app).get('/api/v1/location/reverse?lat=abc&lng=xyz');
    expect(res.status).toBe(400);
  });

  test('POST /api/v1/orders/validate-coupon rejects unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/v1/orders/validate-coupon').send({ coupon_code: 'WELCOME50', subtotal: 300 });
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/expiry/admin/overview rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/expiry/admin/overview');
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/delivery/assignments rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/delivery/assignments');
    expect(res.status).toBe(401);
  });

  test('POST /api/v1/payments/webhook rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .send('not-json');
    expect(res.status).toBe(400);
  });

  test('GET /api/v1/returns/policies returns category return policies', async () => {
    const res = await request(app).get('/api/v1/returns/policies');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.policies)).toBe(true);
  });

  test('GET /api/v1/products/deals/neighborhood returns deals & arrivals', async () => {
    const res = await request(app).get('/api/v1/products/deals/neighborhood');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.zero_waste_deals)).toBe(true);
  });

  test('GET /api/v1/rewards/me rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/rewards/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/household rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/household');
    expect(res.status).toBe(401);
  });
});

describe('ExpiryService classification', () => {
  test('classifies remaining shelf life accurately', () => {
    expect(ExpiryService.classifyDaysLeft(-2)).toBe('expired');
    expect(ExpiryService.classifyDaysLeft(0)).toBe('expiring_today');
    expect(ExpiryService.classifyDaysLeft(3)).toBe('critical');
    expect(ExpiryService.classifyDaysLeft(7)).toBe('critical');
    expect(ExpiryService.classifyDaysLeft(15)).toBe('expiring_soon');
    expect(ExpiryService.classifyDaysLeft(30)).toBe('expiring_soon');
    expect(ExpiryService.classifyDaysLeft(45)).toBe('fresh');
  });
});
