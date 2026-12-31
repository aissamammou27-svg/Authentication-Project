import 'dotenv/config';
import mongoose from 'mongoose';
import User from './User.js';
import { createApp } from './app.js';

try {
  const app = createApp({ secret: process.env.JWT_SECRET, origin: process.env.CLIENT_ORIGIN });
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  await User.init();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log('Listening on port ' + port));
} catch {
  console.error('Check MongoDB and your private .env settings.');
  process.exit(1);
}
