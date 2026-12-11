import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { connectDB } from './config/db.js';
import { configureCloudinary, isCloudinaryConfigured } from './config/cloudinary.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';
import { seed } from './scripts/seed.js';
import Service from './models/Service.js';
import Admin from './models/Admin.js';
import WebsiteSettings from './models/WebsiteSettings.js';
import Gallery from './models/Gallery.js';
import SEOSettings from './models/SEOSettings.js';

const app = express();
app.set('trust proxy', 1);

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.aquaakenterprises.com',
  'https://aquaakenterprises.com',
  'https://ak-ro-cleaning.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
];

const envOrigins = [process.env.CLIENT_URL, process.env.SITE_URL]
  .filter(Boolean)
  .flatMap((v) => v.split(','))
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]);
const vercelPreviewPattern = /^https:\/\/ak-ro-cleaning(?:-[a-z0-9-]+)?\.vercel\.app$/;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      const normalized = origin.trim().replace(/\/$/, '');
      if (allowedOrigins.has(normalized) || vercelPreviewPattern.test(normalized)) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));
app.use('/images', express.static(path.resolve('public/images')));

app.get('/', (_req, res) =>
  res.json({ success: true, name: 'Aqua Ak Enterprises API', status: 'ok', time: new Date().toISOString() })
);
app.get('/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));
app.use('/api', routes);
app.use(routes);
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
  if (isCloudinaryConfigured()) configureCloudinary();
  else console.warn('Cloudinary is not configured: image uploads will fail until CLOUDINARY_* env vars are set.');
  await connectDB();
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPass = process.env.ADMIN_PASSWORD || '';
    if (adminEmail && adminPass) {
      const existingCount = await Admin.countDocuments();
      if (existingCount === 0) {
        await Admin.create({
          name: process.env.ADMIN_NAME || 'Aqua Ak Enterprises Admin',
          email: adminEmail,
          password: adminPass,
          role: 'superadmin',
        });
        console.log(`Created admin account ${adminEmail}`);
      } else if (process.env.SYNC_ADMIN_PASSWORD === 'true') {
        const admin = await Admin.findOne({ email: adminEmail });
        if (admin) {
          admin.password = adminPass;
          await admin.save();
          console.log(`Synced password for admin ${adminEmail}`);
        }
      }
    }
  } catch (err) {
    console.warn('Admin sync notice:', err.message);
  }

  try {
    await WebsiteSettings.updateOne(
      { key: 'main', $or: [{ 'about.image.url': /1582213782179/ }, { 'about.image.url': /1581578731548/ }, { 'about.image.url': { $exists: false } }] },
      { $set: { 'about.image.url': '/images/ro-purifier-machine.jpg' } }
    );
    await Service.updateMany(
      { $or: [{ 'image.url': /1582213782179/ }, { 'image.url': /1584467735871/ }] },
      { $set: { 'image.url': '/images/ro-purifier-machine.jpg' } }
    );
    await Gallery.updateMany(
      { $or: [{ 'afterImage.url': /1582213782179/ }, { 'afterImage.url': /1584467735871/ }] },
      { $set: { 'afterImage.url': '/images/ro-purifier-machine.jpg' } }
    );
    await SEOSettings.updateMany(
      { canonicalUrl: /your-site\.vercel\.app/ },
      { $set: { canonicalUrl: '' } }
    );
  } catch (_err) {
    /* ignore */
  }

  try {
    const serviceCount = await Service.countDocuments();
    const hasImages = await Service.findOne({ 'image.url': { $exists: true, $ne: '' } });
    if (serviceCount === 0 || !hasImages || process.env.FORCE_SEED === 'true') {
      console.log('Database missing rich seed data/images. Running seed...');
      await seed(false);
    }
  } catch (err) {
    console.warn('Auto-seed check error:', err.message);
  }
  app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
