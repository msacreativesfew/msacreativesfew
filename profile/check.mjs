import { readdir } from 'node:fs/promises';
import sharp from 'sharp';
let bad = 0;
for (const f of await readdir('profile/cards')) {
  try { await sharp(`profile/cards/${f}`).png().toBuffer(); } catch (e) { bad++; console.log(f, e.message); }
}
console.log(bad ? `${bad} invalid` : 'All SVGs are valid');
process.exit(bad ? 1 : 0);
