/**
 * Node ESM loader that resolves the extensionless relative imports used across `src/`
 * (Vite resolves them, plain Node does not), so maintenance scripts can reuse system code.
 *
 * Usage: node --import ./scripts/utils/extensionless-resolver.mjs <script>
 */
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (!/^\\.{1,2}\\//.test(specifier) || !context.parentURL) throw error;
    for (const suffix of ['.js', '.mjs', '/index.js']) {
      const candidate = new URL(specifier + suffix, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate.href, context);
      }
    }
    throw error;
  }
}
`),
  import.meta.url
);
