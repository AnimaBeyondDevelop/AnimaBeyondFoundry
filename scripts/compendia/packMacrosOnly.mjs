import { compilePack } from '@foundryvtt/foundryvtt-cli';

const MODULE_ID = process.cwd();
const yaml = false;
const pack = 'macros';

console.log('Packing ' + pack);
await compilePack(`${MODULE_ID}/src/packs/${pack}`, `${MODULE_ID}/packs/${pack}`, {
  yaml
});
console.log('Done packing macros');
