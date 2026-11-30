import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret =
  process.env.JWT_SECRET ||
  (nodeEnv === 'production' ? '' : 'dev-only-insecure-secret-change-in-production-32chars');

if (nodeEnv === 'production' && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}

const port = Number.parseInt(process.env.PORT || '3000', 10);
const cityLat = Number.parseFloat(process.env.CITY_LAT || '43.8563');
const cityLng = Number.parseFloat(process.env.CITY_LNG || '18.4131');
const cityZoom = Number.parseInt(process.env.CITY_ZOOM || '13', 10);

export const config = Object.freeze({
  port: Number.isFinite(port) ? port : 3000,
  nodeEnv,
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://civicpulse:civicpulse@localhost:5432/civicpulse',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret,
  cookieName: process.env.COOKIE_NAME || 'civicpulse_token',
  demoMode: process.env.DEMO_MODE !== 'false',
  city: Object.freeze({
    name: process.env.CITY_NAME || 'Sarajevo',
    lat: Number.isFinite(cityLat) ? cityLat : 43.8563,
    lng: Number.isFinite(cityLng) ? cityLng : 18.4131,
    zoom: Number.isFinite(cityZoom) ? cityZoom : 13,
  }),
});
