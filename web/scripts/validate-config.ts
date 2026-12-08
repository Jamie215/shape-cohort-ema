// Usage: pnpm validate-config <file.json> [more files…]
// Checks test configurations or sample API responses against the app schema.
import { readFileSync } from 'node:fs';
import { validateData } from '../src/data/validateData';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: pnpm validate-config <file.json> [more files…]');
  process.exit(2);
}
let failed = false;
for (const file of files) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    console.log(`✗ ${file}: not readable JSON (${(error as Error).message})`);
    failed = true;
    continue;
  }
  const { kind, problems } = validateData(data);
  if (problems.length) {
    failed = true;
    console.log(`✗ ${file} (${kind}):`);
    for (const problem of problems) console.log(`  - ${problem}`);
  } else console.log(`✓ ${file} (${kind}) matches the schema`);
}
process.exit(failed ? 1 : 0);
