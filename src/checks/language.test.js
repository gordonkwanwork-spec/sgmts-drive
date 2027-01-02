// One language at a time: every message the game can say has both, and the split never leaves a trace of the other.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {both,chinese,nameStations} from '../language.js';
import {STOPS} from '../alignment.js';
nameStations(STOPS);const HAN=/[\u3400-\u9fff]/,src=readFileSync(new URL('../experience.js',import.meta.url),'utf8');
assert.deepEqual(both('Stop before opening doors / 請先停車'),{en:'Stop before opening doors',zh:'請先停車'});assert.deepEqual(both('尚餘 TIME LEFT'),{zh:'尚餘',en:'TIME LEFT'});
assert.deepEqual(both('Press I for the route map · 按 I 查看路線圖'),{en:'Press I for the route map',zh:'按 I 查看路線圖'});
assert.equal(chinese('Good stop · +99 · Hung Shui Kiu'),'停站準確 +99 · 洪水橋');assert.equal(chinese('Cruise stops at the STOP board · 120 m · then open the doors'),'巡航自動停站 · 120 米 · 停定後開門');
// Plain messages in the source: each one that is English only needs its Chinese.
const said=[...src.matchAll(/(?:toast|[^.\w]p|[^.\w]m)\((?:[^()'`]*\?)?'((?:[^'\\]|\\.)+)'/g)].map(m=>m[1]).filter(s=>/[a-z]{3}/.test(s)&&s.includes(' '));
const missing=[...new Set(said)].filter(s=>{const {en,zh}=both(s);return !zh&&!chinese(en)&&!/[ “]$/.test(s);});// one that ends open goes on with a name: PATTERNS
for(const s of said){const {en}=both(s);if(en)assert(!HAN.test(en),'Chinese left in the English: '+s);}
assert.deepEqual(missing,[]);console.log('Language: '+new Set(said).size+' messages in both languages.');
