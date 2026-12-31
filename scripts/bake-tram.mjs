// Bakes the trackless tram CAD kit into a light game model: hidden underframe parts dropped, everything that never moves merged per car.
//   node scripts/bake-tram.mjs "<Trackless Tram Explained>/three/data" node_modules   ->  public/assets/tram/art.json, art.bin
// Kit axes and rest pose are kept (front is -Y, left is +X), in metres.
import fs from 'node:fs';
import * as T from 'three';
import path from 'node:path';
const { MeshoptSimplifier: S } = await import(path.resolve(process.argv[3], 'meshoptimizer/meshopt_simplifier.module.js')); await S.ready;
const kit = process.argv[2]; if (!kit) throw Error('Give the folder that holds tram.json and tram.bin');
const J = JSON.parse(fs.readFileSync(kit + '/tram.json')), raw = fs.readFileSync(kit + '/tram.bin'), bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);

const DROP = /^(air_spring|damper|spring_tower|knuckle|radius_rod|rod_bracket|caliper|wheel_motor|axle_beam|drive_beam|steer_cylinder|steer_rod|tie_rod|joint_|bellows_|road_|painted_road|magnet_|drt_|control_computer|battery_mount|fire_tray|pitch_bearing|hub_retainer|door_lock|door_arm|door_drive|strap$|drive_wheel_box|antenna|gangway_rail|hub$|extinguisher|door_release|exit_kit)/;
const WHEEL = /^(tyre|rim)$/, LEAF = /^(double_leaf|single_leaf|door_glass|door_seal)$/;
const SHELL = /(_body|_fairing|_band|_glass|^skirt|^windscreen|^windscreen_frame|^bumper|^light|^aircon|^pan_|^charge_box|^battery|^inverter|^power_duct|_underframe|^lidar)$/;   // what a distant tram needs
// metal, roughness, road dust, by CAD material; then by part. Same values as the kit's look.js
const GLOSS = [0, .19, .42], TRIM = [0, .5, .02], SATIN = [0, .42, .35], STEEL = [.95, .26, .03];
const LOOKS = { '304 stainless': STEEL, '42CrMo4 steel': [.85, .38, .35], '6061-T6': [.8, .4, .12], 'Cast iron': [.75, .48, .4], 'Glass-fibre laminate': TRIM, ABS: [0, .34, .02], Rubber: [0, .74, .1], 'Tyre rubber': [0, .82, .55], 'Coated fabric on aluminium': [0, .62, .15], 'Polyester fabric': [0, .8, .02], 'Polyurethane foam on steel': [0, .62, 0], 'Aluminium honeycomb panel': [0, .5, .03], 'Aluminium tread plate': [.35, .48, .1], Polycarbonate: [0, .1, 0] };
const PARTS = [[/^(skirt|bumper|.*_fairing|.*_band|windscreen_frame|.*_body|double_leaf|single_leaf)$/, GLOSS], [/^driver_desk$/, [0, .56, .02]], [/^driver_seat$/, [0, .74, 0]], [/^door_screen$/, TRIM], [/^rim$/, [.9, .3, .35]]];
const GLOW = { ceiling: { '#fffdf2': 1 }, light: { '#fdfcf2': 2 }, door_header: { '#10151a': 3 }, info_screen: { '#10151a': 3 }, driver_desk: { '#10181f': 4 }, cab_monitor: { '#16242e': 6 } };
const byte = v => Math.max(0, Math.min(255, Math.round(v * 255))), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

const groups = new Map(), put = (key, meta) => groups.get(key) || (groups.set(key, { ...meta, pos: [], nrm: [], col: [], look: [], idx: [] }), groups.get(key)), V = new T.Vector3(), N = new T.Matrix3();
function add(g, b, m) {
  const s = J.shapes[b.shape], n = s.nv, q = new Uint16Array(bin, s.pos, n * 3), nr = new Int16Array(bin, s.nrm, n * 3), ix = s.wide ? new Uint32Array(bin, s.idx, s.ni) : new Uint16Array(bin, s.idx, s.ni), face = new Uint16Array(bin, s.face, s.ni / 3);
  const k = PARTS.find(p => p[0].test(b.file))?.[1] || LOOKS[b.material] || SATIN, base = hex(b.color), glow = GLOW[b.file] || {}, seen = new Map(); N.getNormalMatrix(m); const flip = m.determinant() < 0;
  for (let t = 0; t < s.ni / 3; t++) { const tint = s.tint[face[t]], v = [0, 1, 2].map(c => { const i = ix[t * 3 + c], id = i + ':' + (tint || ''); let o = seen.get(id); if (o !== undefined) return o; o = g.pos.length / 3; seen.set(id, o);
      V.set(...[0, 1, 2].map(a => s.lo[a] + q[i * 3 + a] / 65535 * (s.hi[a] - s.lo[a]))).applyMatrix4(m); g.pos.push(V.x / 1000, V.y / 1000, V.z / 1000); V.set(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]).applyMatrix3(N).normalize(); g.nrm.push(V.x, V.y, V.z);
      g.col.push(...(tint ? hex(tint) : base)); const col = tint ? hex(tint) : base, bright = Math.max(...col) - Math.min(...col) > 50; g.look.push(byte(tint && bright ? 0 : k[0]), byte(k[1]), byte(k[2]), tint ? glow[tint] || 0 : 0); return o; }); g.idx.push(...(flip ? [v[0], v[2], v[1]] : v)); }
}
// The lamps go 14 mm proud: simplifying the body moves its skin by a few millimetres and would cover them.
const M = b => { const m = new T.Matrix4().fromArray(b.m); return b.file === 'light' ? m.premultiply(new T.Matrix4().makeTranslation(0, b.car === 2 ? 14 : -14, 0)) : m; }, spots = { wheels: [], leaves: [], seats: [], straps: [] }, box = b => { const s = J.shapes[b.shape]; return new T.Box3(new T.Vector3(...s.lo), new T.Vector3(...s.hi)).applyMatrix4(M(b)); };
for (const b of J.bodies) {
  if (b.car === 5) continue; const twin = b.car === 2;      // the rear cab is the front one turned half round, so only its moving parts are listed
  const glass = /glass$/i.test(b.material), c = box(b).getCenter(new T.Vector3()).multiplyScalar(.001).toArray().map(v => +v.toFixed(4));
  if (b.file === 'strap') { spots.straps.push({ car: b.car, at: c }); continue; } if (b.file === 'seat_insert') spots.seats.push({ car: b.car, at: c, box: /box_seat/.test(b.id) });
  if (DROP.test(b.file)) continue;
  if (WHEEL.test(b.file) || LEAF.test(b.file)) { const key = 'move:' + b.shape, fresh = !groups.has(key), g = put(key, { kind: 'move', file: b.file, glass, bodies: [] }); if (fresh) add(g, b, new T.Matrix4()); g.bodies.push({ car: b.car, chain: b.chain, m: b.m }); continue; }
  if (b.file === 'steering_wheel') { if (!twin) add(put('steering', { kind: 'steering', glass: false }), b, M(b)); continue; }   // turns with the axles
  if (twin) continue; const own = b.chain.filter(n => !/^(front|back)_bend$/.test(J.joints[n].name)); if (own.length && !/disc_turn|hoop|wheel_turn|pan_/.test(J.joints[own[0]].name)) { console.log('left out, it moves:', b.file, J.joints[own[0]].name); continue; }
  add(put(`car:${b.car}:${glass}`, { kind: 'car', car: b.car, glass, far: false }), b, M(b)); if (SHELL.test(b.file) && b.car < 3) add(put(`far:${b.car}`, { kind: 'car', car: b.car, glass: false, far: true }), glass ? { ...b, color: '#14181c', material: 'Polycarbonate' } : b, M(b));
}
// one light strap stands in for the CAD's 6,000-triangle one
{ const g = put('car:strap', { kind: 'strap', glass: false }), ring = new T.TorusGeometry(.085, .011, 5, 3).rotateX(Math.PI / 2).rotateX(Math.PI / 2), belt = new T.BoxGeometry(.028, .006, .36).translate(0, 0, .25); for (const [q, col, look] of [[ring, [238, 122, 38], [0, 96, 0, 0]], [belt, [40, 42, 46], [0, 180, 0, 0]]]) { const o = g.pos.length / 3, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { g.pos.push(p.getX(i), p.getY(i), p.getZ(i)); g.nrm.push(n.getX(i), n.getY(i), n.getZ(i)); g.col.push(...col); g.look.push(...look); } g.idx.push(...[...q.index.array].map(i => i + o)); } }

// fewer triangles where the eye cannot tell: a few millimetres near by, a few centimetres on a distant tram. Unused corners are then dropped
for (const [key, g] of groups) { const far = /^far/.test(key), e = far ? .0035 : /^car:[012]/.test(key) ? .00035 : /tyre/.test(key) ? .012 : /rim/.test(key) ? .010 : /leaf|glass|seal/.test(key) ? .002 : 0; if (!e) continue; const was = g.idx.length / 3, [ix] = S.simplify(new Uint32Array(g.idx), new Float32Array(g.pos), 3, Math.min(g.idx.length, far ? 3000 : 900), e, []), map = new Map(), n = { pos: [], nrm: [], col: [], look: [] }; g.idx = [...ix].map(i => { let o = map.get(i); if (o === undefined) { o = map.size; map.set(i, o); n.pos.push(...g.pos.slice(i * 3, i * 3 + 3)); n.nrm.push(...g.nrm.slice(i * 3, i * 3 + 3)); n.col.push(...g.col.slice(i * 3, i * 3 + 3)); n.look.push(...g.look.slice(i * 4, i * 4 + 4)); } return o; }); Object.assign(g, n); console.log('  simpler', key, was, '->', g.idx.length / 3); }
const parts = [], out = []; let at = 0; const write = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = at; out.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; };
for (const [key, g] of groups) { const n = g.pos.length / 3, lo = [0, 1, 2].map(a => g.pos.reduce((m, v, i) => i % 3 === a ? Math.min(m, v) : m, 1e9)), hi = [0, 1, 2].map(a => g.pos.reduce((m, v, i) => i % 3 === a ? Math.max(m, v) : m, -1e9));
  const q = new Uint16Array(n * 3); for (let i = 0; i < n * 3; i++) { const a = i % 3; q[i] = Math.round((g.pos[i] - lo[a]) / Math.max(1e-6, hi[a] - lo[a]) * 65535); } const nr = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) nr[i * 4 + a] = Math.round(g.nrm[i * 3 + a] * 127); const cl = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) cl[i * 4 + a] = g.col[i * 3 + a];
  const { pos, nrm, col, look, idx, ...meta } = g; parts.push({ key, ...meta, nv: n, ni: idx.length, lo, hi, pos: write(q), nrm: write(nr), col: write(cl), look: write(new Uint8Array(look)), wide: n > 65535, idx: write(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)) }); }
const to = process.argv[4] || 'public/assets/tram'; fs.writeFileSync(to + '/art.bin', Buffer.concat(out)); fs.writeFileSync(to + '/art.json', JSON.stringify({ parts, joints: J.joints, spots: { seats: spots.seats, straps: spots.straps } }));
let near = 0, far = 0; for (const p of parts) { const t = p.ni / 3 * (p.car === 1 ? 2 : p.kind === 'move' ? p.bodies.length : p.kind === 'strap' ? spots.straps.length : 1); p.far ? far += t : near += t; } console.log(parts.length, 'parts; near', near, 'triangles; far', far, 'triangles;', (at / 1e6).toFixed(1), 'MB'); for (const p of parts) console.log(' ', p.key, p.ni / 3, p.bodies?.length || '');
