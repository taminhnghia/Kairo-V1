const fs = require('node:fs');
const path = require('node:path');

const src = path.resolve(__dirname, '..', 'dist');
const dst = path.resolve(__dirname, 'dist');

if (!fs.existsSync(src)) {
  console.error('[Kairo Desktop] Missing ../dist directory. Run "npm run build" in project root first.');
  process.exit(1);
}

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log('[Kairo Desktop] Copied web dist/ -> electron/dist/ successfully.');
