import 'dotenv/config';
import os from 'node:os';

function getNetworkIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    if (name.startsWith('docker') || name.startsWith('br-') || name.startsWith('veth')) continue;
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

const PORT = parseInt(process.env.PORT || '3500', 10);
const ENV = process.env.NODE_ENV || 'development';

const DEFAULT_ADMIN_PASSWORD = 'changeme';
const DEFAULT_COOKIE_SECRET = 'dev-secret-change-me';
const DEFAULT_CUISINE_PIN = '1234';

const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
const cookieSecret = process.env.COOKIE_SECRET || DEFAULT_COOKIE_SECRET;
const cuisinePin = (process.env.CUISINE_PIN || DEFAULT_CUISINE_PIN).trim();

if (ENV === 'production') {
  const problems = [];
  if (adminPassword === DEFAULT_ADMIN_PASSWORD) problems.push('ADMIN_PASSWORD is still the default');
  if (cookieSecret === DEFAULT_COOKIE_SECRET) problems.push('COOKIE_SECRET is still the default');
  if (cookieSecret.length < 32) problems.push('COOKIE_SECRET must be at least 32 characters');
  if (cuisinePin === DEFAULT_CUISINE_PIN) problems.push('CUISINE_PIN is still the default');
  if (problems.length) {
    console.error('\n[config] Refusing to start in production:\n  - ' + problems.join('\n  - ') + '\n');
    process.exit(1);
  }
}

export const config = {
  port: PORT,
  env: ENV,
  restaurantName: process.env.RESTAURANT_NAME || 'Fast Food',
  nombreTables: parseInt(process.env.NOMBRE_TABLES || '20', 10),
  baseUrl: process.env.BASE_URL || `http://${getNetworkIP()}:${PORT}`,
  adminPassword,
  cuisinePin,
  cookieSecret,
  networkIp: getNetworkIP(),
};
