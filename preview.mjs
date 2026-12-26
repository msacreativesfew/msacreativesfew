import { readFile, writeFile } from 'node:fs/promises';
const md = await readFile('README.md', 'utf8');
const files = [...new Set([...md.matchAll(/profile\/cards\/[\w-]+\.svg/g)].map(m => m[0]))];
const uri = {};
for (const f of files) uri[f] = 'data:image/svg+xml;base64,' + (await readFile(f)).toString('base64');
const column = mode => md.replace(/<!--.*?-->/, '')
  .replace(/<source[^>]*>/g, '')
  .replace(/profile\/cards\/([\w-]+)-light\.svg/g, (_, n) => uri[`profile/cards/${n}-${mode}.svg`]);
await writeFile('preview.html', `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>README preview</title>
<style>body{margin:0;font-family:system-ui}section{padding:24px 12px}.dark{background:#0d1117}.light{background:#fff}p{max-width:846px;margin:auto;line-height:1.5}img{max-width:100%;vertical-align:top}</style>
<section class="dark">${column('dark')}</section><section class="light">${column('light')}</section>`);
console.log('Open preview.html');
