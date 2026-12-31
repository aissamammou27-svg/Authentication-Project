import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import User from '../backend/User.js';
import { createApp } from '../backend/app.js';

const secret = randomBytes(48).toString('hex');
const origin = 'http://localhost:5173';
const api = request(createApp({ secret, origin }));
const user = { name: 'Dana', email: 'dana@example.test', password: randomBytes(20).toString('hex') };
const register = data => api.post('/api/auth/register').send(data);
const login = data => api.post('/api/auth/login').send(data);
let database;

before(async () => {
  database = await MongoMemoryServer.create({ binary: { version: '8.3.16' } });
  await mongoose.connect(database.getUri());
  await User.init();
});
after(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

test('register returns only public fields and stores a bcrypt hash', async () => {
  const { body } = await register(user).expect(201);
  const saved = await User.findById(body.id).select('+password');
  assert.deepEqual(body, { id: saved.id, name: user.name, email: user.email });
  assert.notEqual(saved.password, user.password);
  assert.ok(await bcrypt.compare(user.password, saved.password));
  assert.equal((await User.findById(body.id)).password, undefined);
});

test('duplicates are case insensitive', async () => {
  await register({ ...user, email: user.email.toUpperCase() }).expect(409);
});

test('invalid credentials and unknown email use the same 400 response', async () => {
  const wrong = await login({ ...user, password: 'incorrect password' }).expect(400);
  const missing = await login({ ...user, email: 'other@example.test' }).expect(400);
  assert.deepEqual(wrong.body, missing.body);
});

test('login signs a short-lived token and /me returns the correct profile', async () => {
  const { body } = await login(user).expect(200);
  const claims = jwt.verify(body.token, secret, { algorithms: ['HS256'] });
  assert.equal(claims.sub, body.user.id);
  assert.equal(claims.exp - claims.iat, 900);
  assert.equal(body.user.password, undefined);
  await api.get('/api/auth/me').set('Authorization', 'Bearer ' + body.token).expect(200, body.user);
});

test('missing and expired sessions are rejected', async () => {
  await api.get('/api/auth/me').expect(401);
  const expired = jwt.sign({}, secret, { expiresIn: -1 });
  await api.get('/api/auth/me').set('Authorization', 'Bearer ' + expired).expect(401);
});

test('required fields, email format and malformed JSON', async () => {
  for (const fields of [{}, { name: '  ' }, { email: 'bad' }, { password: '' }]) {
    await register(Object.keys(fields).length ? { ...user, ...fields } : {}).expect(400);
  }
  await api.post('/api/auth/login').type('json').send('{').expect(400, { error: 'Invalid request.' });
});

test('CORS grants only the configured browser origin', async () => {
  for (const site of [origin, 'https://other.example']) {
    const response = await api.options('/api/auth/login').set('Origin', site)
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(response.headers['access-control-allow-origin'], origin);
  }
});

test('rejects short passwords and oversized multibyte passwords', async () => {
  await register({ ...user, password: 'short' }).expect(400);
  const oversized = { ...user, password: 'é'.repeat(37) };
  await register(oversized).expect(400);
  await login(oversized).expect(400);
});

test('the shared attempt limit returns 429 after 20 requests', async () => {
  const limited = request(createApp({ secret, origin }));
  for (let n = 0; n < 20; n++) {
    await limited.post('/api/auth/login').send({}).expect(400);
  }
  await limited.post('/api/auth/register').send(user).expect(429);
});
