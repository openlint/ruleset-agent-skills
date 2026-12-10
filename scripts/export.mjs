// Writes the built ruleset(s) as plain Spectral-style YAML and JSON, so the rules can be read
// (and run by Spectral/vacuum/OpenLint) without reading TypeScript. Generated: do not edit the output.
// Usage: node scripts/export.mjs [--check]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(path.resolve('package.json'));
const check = process.argv.includes('--check');
const Y = require('yaml');
const dump = o => Y.stringify(o, { lineWidth: 0, aliasDuplicateObjects: false });
const core = require('@openlint/openlint-functions');
const fmts = require('@openlint/openlint-formats');
const coreNames = new Map(Object.entries(core).filter(([, v]) => typeof v === 'function').map(([k, v]) => [v, k]));
const fmtNames = new Map(Object.entries(fmts).filter(([, v]) => typeof v === 'function').map(([k, v]) => [v, k]));
const mod = m => (m && m.default) || m;
// Custom functions: any module under dist/**/functions/ is named after its file, which is the name
// Spectral's functionsDir convention uses.
const customNames = new Map();
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
for (const f of walk('dist').filter(f => f.split(path.sep).includes('functions') && f.endsWith('.js')))
  customNames.set(mod(require(path.resolve(f))), [path.basename(f, '.js'), path.dirname(f)]);
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// Entry points: the package root, plus any ruleset subpath exports.
const entries = [['ruleset', pkg.main]];
for (const [k, v] of Object.entries(pkg.exports || {}))
  if (k !== '.' && v && v.default) entries.push([k.slice(2), v.default]);
const loaded = entries.map(([name, file]) => [name, mod(require(path.resolve(file)))]);
const fileOf = new Map(loaded.map(([n, rs]) => [rs, n]));

let custom = new Set(); let funcDir;
function ser(v, key) {
  if (typeof v === 'function') {
    if (fmtNames.has(v)) return fmtNames.get(v);
    if (coreNames.has(v)) return coreNames.get(v);
    const c = customNames.get(v);
    if (!c) throw new Error(`function ${v.name || '(anonymous)'} is not a core function and not in a functions/ directory`);
    custom.add(c[0]); funcDir = c[1]; return c[0];
  }
  if (Array.isArray(v)) {
    const a = v.map(x => ser(x));
    // Stock Spectral has no oas3_2; oas3 means every OpenAPI 3 version, which is what all three together say.
    if (['oas3_0', 'oas3_1', 'oas3_2'].every(f => a.includes(f)))
      return ['oas3', ...a.filter(f => !['oas3_0', 'oas3_1', 'oas3_2'].includes(f))];
    return a;
  }
  if (v && typeof v === 'object') {
    if (fileOf.has(v) && key === 'extends-item') return `./${fileOf.get(v)}.yaml`;
    const o = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = ser(x);
    return o;
  }
  return v;
}

const out = {};
for (const [name, rs] of loaded) {
  custom = new Set();
  const doc = { '#': 'GENERATED from the TypeScript in src/ by scripts/export.mjs. Do not edit.' };
  for (const [k, v] of Object.entries(rs)) {
    if (k === 'extends') doc.extends = v.map(e => Array.isArray(e) ? [ser(e[0], 'extends-item'), e[1]] : ser(e, 'extends-item'));
    else doc[k] = ser(v);
  }
  if (custom.size) { doc.functionsDir = path.relative('generated', funcDir); doc.functions = [...custom].sort(); }
  const { '#': note, ...body } = doc;
  out[`${name}.yaml`] = `# ${note}\n` + dump(body);
  out[`${name}.json`] = JSON.stringify(body, null, 2) + '\n';
}
const dir = 'generated';
let stale = [];
for (const [f, text] of Object.entries(out)) {
  const p = path.join(dir, f);
  if (check) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) stale.push(p); }
  else { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(p, text); }
}
if (check && stale.length) { console.error('Out of date (run npm run export):\n' + stale.join('\n')); process.exit(1); }
console.log(check ? 'generated/ is up to date' : `wrote ${Object.keys(out).length} files to ${dir}/`);
