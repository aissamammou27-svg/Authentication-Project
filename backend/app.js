import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import validator from 'validator';
import { resolve } from 'node:path';
import User from './User.js';

function profile(user) {
  return { id: user.id, name: user.name, email: user.email };
}

export function createApp({ secret, origin }) {
  if (!secret || secret.length < 32) throw new Error('Configure a strong JWT_SECRET');
  const app = express();
  app.use(helmet({ strictTransportSecurity: false, contentSecurityPolicy: {
    directives: { upgradeInsecureRequests: null }
  } }));
  app.use(cors({ origin: origin || false }));
  app.use(express.json({ limit: '8kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Validate input types before passing values to Mongoose.
  function credentials(req, res, next) {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !validator.isEmail(email.trim()) ||
        typeof password !== 'string' || !password.trim()) {
      return res.status(400).json({ error: 'Enter a valid email and password.' });
    }
    req.email = email.trim().toLowerCase();
    next();
  }

  app.post('/api/auth/register', credentials, async (req, res) => {
    const { name, password } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ error: 'Enter a name of up to 100 characters.' });
    }
    if (await User.exists({ email: req.email })) {
      return res.status(409).json({ error: 'Email already registered.' });
    }
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: req.email, password: hash });
    res.status(201).json(profile(user));
  });

  app.post('/api/auth/login', credentials, async (req, res) => {
    const user = await User.findOne({ email: req.email }).select('+password');
    if (!user || !await bcrypt.compare(req.body.password, user.password)) {
      return res.status(400).json({ error: 'Incorrect email or password.' });
    }
    const token = jwt.sign({}, secret, {
      algorithm: 'HS256', subject: user.id, expiresIn: '15m'
    });
    res.json({ token, user: profile(user) });
  });

  // Revalidate the session when React loads the account page.
  app.get('/api/auth/me', async (req, res) => {
    let claims;
    try {
      const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
      claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch {
      return res.status(401).json({ error: 'Sign in again.' });
    }
    const user = await User.findById(claims.sub);
    if (!user) return res.status(401).json({ error: 'Sign in again.' });
    res.json(profile(user));
  });

  app.use(express.static(resolve('dist')));
  app.get(['/', '/login', '/register', '/account'], (req, res) => {
    res.sendFile(resolve('dist/index.html'));
  });

  app.use((err, req, res, next) => {
    // The unique index also protects simultaneous registrations.
    if (err.code === 11000) return res.status(409).json({ error: 'Email already registered.' });
    if (err.status === 400) return res.status(400).json({ error: 'Invalid request.' });
    if (err.status === 413) return res.status(413).json({ error: 'Request too large.' });
    res.status(500).json({ error: 'Please try again later.' });
  });
  return app;
}
