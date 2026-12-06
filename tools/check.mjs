import { readFile, readdir, stat } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { marketMarkup } from '../src/market.mjs';
const load=p=>readFile(p,'utf8');
const files=await readdir('src');
const html = await load('src/index.html');
assert.ok(html.includes('noindex,nofollow'));
for(const name of files.filter(n=>n.endsWith('.html'))){
  const input=await load('src/'+name);
  assert.ok(/<html lang="en">/.test(input));
  const ids=[...input.matchAll(/\bid="([^"]+)"/g)].map(r=>r[1]);
  assert.equal(ids.length,new Set(ids).size,'Duplicate ids in '+name);
  for(const [,target] of input.matchAll(/\bhref="#([^"]+)"/g))assert.ok(ids.includes(target)||(name==='index.html'&&target==='markets'),name+': missing '+target);
  for(const [,target] of input.matchAll(/\b(?:src|href)="\.\/([^"#]+)(?:#[^"]*)?"/g)){
    assert.ok((await stat('src/'+target)).isFile(),name+': missing file '+target);
  }
  for(const [,target] of input.matchAll(/<a[^>]+href="(https:[^"]+)"[^>]+target="_blank"[^>]*>/g))assert.match(target,/^https:\/\/(t\.me|www\.(instagram|tiktok|tradingview)\.com)\//);
  const blankLinks=[...input.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)];
  for(const [link] of blankLinks)assert.match(link,/\brel="[^"]*noopener/);
}
assert.equal((marketMarkup().match(/role="tab"/g)??[]).length,6);
assert.equal((marketMarkup('it').match(/role="tab"/g)??[]).length,6);
assert.ok(marketMarkup().includes('data may be delayed'));
assert.deepEqual(JSON.parse(await load('src/proof.json')), [], 'Public source must not contain client proof.');
assert.ok((await stat('src/assets/hero-emerald.webp')).size < 180000);
assert.ok(!(await load('src/checkout.html')).includes('name="cardNumber"'));
console.log('Static routes, anchor integrity, six market tabs, source privacy, image size, and no live card inputs passed.');
