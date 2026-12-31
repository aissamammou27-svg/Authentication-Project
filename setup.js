import { randomBytes } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';

// Generate credentials locally. Never overwrite an existing configuration.
if (!existsSync('.env')) {
  writeFileSync('.env', [
    'MONGO_URI=mongodb://127.0.0.1:27017/authentication_project',
    'JWT_SECRET=' + randomBytes(48).toString('hex'),
    'PORT=3000',
    'CLIENT_ORIGIN=http://localhost:5173',
    ''
  ].join('\n'), { flag: 'wx', mode: 0o600 });
}
