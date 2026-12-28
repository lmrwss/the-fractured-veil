// node tools/build.mjs  ->  joins src/ and data/assets.json into index.html (the game) and viewer.html
// (asset checker), and copies sizes and budgets into tools/prep_for_threejs.py
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const spec = JSON.parse(read('data/assets.json')), json = JSON.stringify(spec).replaceAll('</', '<\\/');
const parts = fs.readdirSync(path.join(root, 'src')).sort(), end = '\n</script></body></html>\n';
const join = l => l.map(f => read('src/' + f).replace('/*@data/assets.json@*/', () => json)).join('\n');
fs.writeFileSync(path.join(root, 'index.html'), join(parts) + end);
fs.writeFileSync(path.join(root, 'viewer.html'), join(parts.filter(f => f < '06')) + '\n' + read('tools/viewer.js') + end);

const py = path.join(root, 'tools/prep_for_threejs.py');
if (fs.existsSync(py)) {
  const T = {}, stem = f => path.basename(f, '.glb');
  for (const t of ['CHARACTER_DATA', 'NPC_DATA', 'ENEMY_DATA']) for (const r of Object.values(spec[t])) T[stem(r.file)] = { mode: 'CHARACTER', height: r.heightM, budget: r.triBudget };
  for (const r of Object.values(spec.WEAPON_DATA)) for (const f of [r.file, r.left?.file].filter(Boolean)) T[stem(f)] = { mode: 'WEAPON', length: r.lengthM, grip: r.gripFromBaseM, budget: r.triBudget };
  for (const r of Object.values(spec.ACCESSORY_DATA)) T[stem(r.file)] = { mode: 'ACCESSORY', size: r.sizeM, axis: r.sizeAxis, budget: r.triBudget };
  for (const r of Object.values(spec.ENVIRONMENT_DATA)) T[stem(r.file)] = { mode: 'ENVIRONMENT' };
  const rows = Object.entries(T).map(([k, v]) => `    "${k}": ${JSON.stringify(v)},`).join('\n'), src = fs.readFileSync(py, 'utf8');
  const out = src.replace(/(# TARGETS-BEGIN[^\n]*\n)[\s\S]*?(# TARGETS-END)/, (_, a, b) => `${a}TARGETS = {\n${rows}\n}\n${b}`); if (out !== src) fs.writeFileSync(py, out);
}
console.log('index.html and viewer.html written');
