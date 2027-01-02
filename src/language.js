// One language at a time: English or 中文 (Menu → Settings). The interface is written in both, side by side ("車門 Doors", "Stop first / 請先停車", a
// title with a small one under it); this shows the one chosen. It follows what the game writes later too, so no message has to know about it.
// English-only messages have their Chinese in language-zh.js. Signs, screens and people in the street stay as they are in Hong Kong: bilingual.
import {readSetting,writeSetting} from './settings.js';
import {EXACT,PATTERNS,ENGLISH} from './language-zh.js';
const HAN=/[\u3400-\u9fff]/,LATIN=/[A-Za-z]{2}|\b[A-Za-z]\b/;
let current=(readSetting('sgmts-language')??(/^zh/i.test(globalThis.navigator?.language??'')?'zh':'en'))==='zh'?'zh':'en',stations=new Map();
const heard=new Set();
export const language=()=>current;
export const say=(en,zh)=>current==='zh'?zh:en;
export const onLanguage=f=>heard.add(f);
export const nameStations=stops=>{stations=new Map(stops.map(s=>[s.name,s.zh]));};
const place=s=>stations.get(s)??s;
const calm=s=>s===s.toUpperCase()&&/[A-Z]{3}/.test(s)&&!/SGMTS|\d/.test(s)?s[0]+s.slice(1).toLowerCase():s;// RESUME → Resume: it is the title now, not its echo

// → {en, zh}, either of which may be missing.
export function both(text){
 const s=text.trim();if(!HAN.test(s))return {en:s};
 if(!LATIN.test(s.replace(/\b(ART|SGMTS|[A-Z]\d+|[A-Z])\b/g,'')))return {zh:s};
 const parts=s.split(' / ');
 if(parts.length===2&&HAN.test(parts[0])!==HAN.test(parts[1]))return HAN.test(parts[0])?{zh:parts[0],en:parts[1]}:{en:parts[0],zh:parts[1]};
 if(parts.length===2&&!HAN.test(parts[0]))return {en:parts[0],zh:parts[1]};
 const bits=s.split(' · ');
 if(bits.length>1&&bits.every(b=>!HAN.test(b)||!LATIN.test(b.replace(/\b[A-Z]\b/g,'')/* a key's letter */)))return {en:bits.filter(b=>!HAN.test(b)).join(' · '),zh:bits.filter(b=>HAN.test(b)||!LATIN.test(b)).join(' · ')};
 let m=s.match(/^([^A-Za-z]*[\u3400-\u9fff][^A-Za-z]*?)\s+([A-Za-z(][^\u3400-\u9fff]*)$/);if(m)return {zh:m[1],en:m[2]};
 m=s.match(/^([^\u3400-\u9fff]*[A-Za-z][^\u3400-\u9fff]*?)\s+([\u3400-\u9fff][^A-Za-z]*)$/);if(m)return {en:m[1],zh:m[2]};
 return {en:s,zh:s};
}
export function chinese(en){
 if(EXACT[en])return EXACT[en];
 for(const [re,to] of PATTERNS){const m=en.match(re);if(m)return typeof to==='function'?to(m,place,chinese):to.replace(/\$(\d)/g,(_,i)=>m[i]??'');}
 return stations.get(en);
}
export function local(text){
 if(!text||!LATIN.test(text)&&!HAN.test(text))return text;
 const {en,zh}=both(text);
 return current==='zh'?(en&&chinese(en))||zh||en:en?calm(zh?en:en):ENGLISH[zh]??zh;
}

// ---- The page ----
const SKIP='script,style,canvas,svg,kbd,textarea,#perf-stats,#control-room,#town-bar,[data-as-is]';
const source=new WeakMap(),written=new WeakMap(),pairs=new WeakMap();
const words=n=>n.nodeType===3?n.data.trim():n.nodeType===1&&/^(B|I|SMALL|SPAN|EM|STRONG)$/.test(n.nodeName)&&n.childNodes.length===1&&n.firstChild.nodeType===3?n.firstChild.data.trim():'';
const textOf=n=>n.nodeType===3?n:n.firstChild;
// A title and its echo in the other language: the first place keeps the words, the second goes.
function pair(el){
 if(pairs.has(el))return;const said=[...el.childNodes].filter(n=>LATIN.test(words(n))||HAN.test(words(n)));if(said.length!==2)return;
 const [a,b]=said,x=words(a),y=words(b);if(HAN.test(x)===HAN.test(y)||LATIN.test(x)===LATIN.test(y)||/\d/.test(x+y))return;
 const p={at:textOf(a),en:HAN.test(x)?y:x,zh:HAN.test(x)?x:y};pairs.set(el,p);source.set(p.at,null);if(b.nodeType===1)b.remove();else b.data='';return p;
}
const write=(n,t)=>{if(n.data!==t){written.set(n,t);n.data=t;}};
function put(n){
 if(n.parentNode?.closest?.(SKIP))return;
 const p=pairs.get(n.parentNode)??pairs.get(n.parentNode?.parentNode);if(p?.at===n&&source.get(n)===null){write(n,current==='zh'?chinese(calm(p.en))??p.zh:calm(p.en));return;}
 if(written.get(n)!==n.data||!source.has(n))source.set(n,n.data);// new words from the game
 const s=source.get(n);if(s===null)return;const t=local(s);if(t!==undefined&&t!==s.trim())write(n,s.replace(s.trim(),()=>t));else write(n,s);
}
const LABELS=['aria-label','title','placeholder'],labels=new WeakMap();
function label(el){for(const k of LABELS){if(!el.hasAttribute(k))continue;const m=labels.get(el)??labels.set(el,{}).get(el),now=el.getAttribute(k);if(!m[k]||m[k].shown!==now)m[k]={from:now};const t=local(m[k].from)??now;m[k].shown=t;if(t!==now)el.setAttribute(k,t);}}
function visit(root){
 if(root.nodeType===3){put(root);return;}if(root.nodeType!==1||root.closest(SKIP))return;
 for(const el of [root,...root.querySelectorAll('*')]){if(el.closest(SKIP))continue;pair(el);label(el);for(const n of [...el.childNodes])if(n.nodeType===3)put(n);}
}
export function setLanguage(l){current=l==='zh'?'zh':'en';writeSetting('sgmts-language',current);document.documentElement.lang=current==='zh'?'zh-HK':'en';visit(document.body);for(const f of heard)f(current);}
export function followLanguage(){
 document.documentElement.lang=current==='zh'?'zh-HK':'en';visit(document.body);
 new MutationObserver(list=>{for(const m of list){if(m.type==='characterData'){if(written.get(m.target)!==m.target.data)put(m.target);}else if(m.type==='attributes'){if(!m.target.closest(SKIP))label(m.target);}else for(const n of m.addedNodes)visit(n);}})
  .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:LABELS});
}
