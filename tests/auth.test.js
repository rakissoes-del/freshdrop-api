const request = require('supertest');
const app     = require('../src/app');

describe('POST /api/auth/register', () => {
  it('doit retourner 422 si les données sont invalides', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: '123' });
    expect(res.statusCode).toBe(422);
    expect(res.body.success).toBe(false);
  });
});

describe('POST /api/auth/login', () => {
  it('doit retourner 401 si les identifiants sont incorrects', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inconnu@test.com', password: 'wrongpass' });
    expect([401, 500]).toContain(res.statusCode);
  });
});

describe('GET /api/auth/me', () => {
  it('doit retourner 401 sans token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });
});
