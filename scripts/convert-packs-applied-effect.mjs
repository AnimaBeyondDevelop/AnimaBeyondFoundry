/**
 * Converts legacy `resistanceEffect` / `resistance` data of compendium sources
 * (`src/packs/**\/*.json`) into the structured `appliedEffect` model, reusing the same
 * logic as the in-world migration (`20-applied-external-effect.js`), so items imported
 * from the compendia are already up to date.
 *
 * Usage:
 *   node scripts/convert-packs-applied-effect.mjs          # rewrite files
 *   node scripts/convert-packs-applied-effect.mjs --dry    # only report
 *
 * It only touches `spell`, `psychicPower` and `entityPower` documents that still have
 * legacy data, and keeps the original file indentation / line endings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// System modules read a few Foundry globals at import time; stub the minimum.
globalThis.game ??= { system: { id: 'animabf' } };

const { Migration23AppliedExternalEffect: migration } = await import(
  '../src/module/migration/migrations/20-applied-external-effect.js'
);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packsDir = path.join(root, 'src', 'packs');
const dry = process.argv.includes('--dry');

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.endsWith('.json')) yield full;
  }
}

function hasLegacy(doc) {
  const text = JSON.stringify(doc.system ?? {});
  return text.includes('"resistanceEffect"') || /"resistance":\s*\{/.test(text);
}

let scanned = 0;
let converted = 0;
let skippedFormat = 0;

for (const file of walk(packsDir)) {
  const raw = fs.readFileSync(file, 'utf8');
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    continue;
  }
  if (!doc || typeof doc !== 'object' || !migration.filterItems(doc)) continue;
  scanned++;
  if (!hasLegacy(doc)) continue;

  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const indent = /^\{\r?\n( +)"/.exec(raw)?.[1]?.length ?? 2;
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\n$/, '');
  if (JSON.stringify(doc, null, indent) !== normalized) {
    console.warn(`format differs after round-trip, skipping: ${path.relative(root, file)}`);
    skippedFormat++;
    continue;
  }

  const result = await migration.updateItem(doc);
  const next = result ?? doc;

  let out = JSON.stringify(next, null, indent);
  if (eol === '\r\n') out = out.replace(/\n/g, '\r\n');
  if (raw.endsWith(eol)) out += eol;

  if (!dry) fs.writeFileSync(file, out);
  converted++;
}

console.log(
  `${dry ? '[dry] ' : ''}scanned ${scanned} item docs, converted ${converted}, skipped ${skippedFormat}`
);
