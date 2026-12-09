import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiRoot = resolve(__dirname, '..');
const sourcePath = resolve(apiRoot, 'prisma/schema.prisma');
const targetPath = resolve(apiRoot, 'prisma/schema.production.prisma');

const source = readFileSync(sourcePath, 'utf8');
const production = source.replace(
  /provider\s*=\s*"sqlite"/,
  'provider = "postgresql"',
);

writeFileSync(
  targetPath,
  `// Auto-generated from schema.prisma — run: node scripts/build-production-schema.mjs\n${production}`,
  'utf8',
);

console.log(`Wrote ${targetPath}`);
