'use strict';

// Entry point CommonJS danh cho DirectAdmin / cPanel (Phusion Passenger) & Node.js Hosting
process.chdir(__dirname);
process.env.NODE_ENV = 'production';

try {
  require('dotenv/config');
} catch (_) {
  // dotenv la tuy chon, bo qua neu khong dung .env
}

const fs = require('node:fs');
const path = require('node:path');

// Dam bao thu muc data/ luon ton tai de luu file SQLite
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Kiem tra phien ban Node.js (>= 22.5 de su dung node:sqlite tich hop)
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 5)) {
  console.error(
    `[Lien Doi THCS Hau Giang] Yeu cau Node.js >= 22.5 (phien ban hien tai: v${process.versions.node}). Vui long chon Node.js 22 trong DirectAdmin -> Setup Node.js App.`
  );
  process.exit(1);
}

async function boot() {
  const bundledServerPath = path.join(__dirname, 'server.bundle.cjs');
  let createApp;

  if (fs.existsSync(bundledServerPath)) {
    ({ createApp } = require(bundledServerPath));
  } else {
    ({ createApp } = await import('./server.ts'));
  }

  const app = await createApp({ mountVite: false });
  const port = process.env.PORT || 3000;

  app.listen(port, () => {
    console.log(`Lien Doi THCS Hau Giang dang hoat dong (port: ${port})`);
  });
}

boot().catch((err) => {
  console.error('[Lien Doi THCS Hau Giang] Loi khoi dong ung dung:', err);
  process.exit(1);
});
