// Write what tools/blender/set_kit.py made into public/models/manifest.json: "buildings" (video-store.glb: videoStore)
// and "pieces" (pack-*.glb: the kinds of each pack).
//   node tools/blender/pieces_manifest.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const models = new URL('../../public/models/', import.meta.url), at = new URL('manifest.json', models);
const pieces = {}, buildings = { diner: 'props/diner.glb', gasStation: 'props/gas-station.glb' };
for (const f of readdirSync(new URL('props/', models)).filter((n) => /\.glb$/.test(n)).sort()) {
  const buf = readFileSync(new URL(`props/${f}`, models));
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  if (!f.startsWith('pack-')) {
    if (json.nodes.some((n) => n.extras?.halos)) buildings[f.slice(0, -4).replace(/-(.)/g, (_, c) => c.toUpperCase())] = `props/${f}`;
    continue;
  }
  pieces[f.slice(5, -4)] = { file: `props/${f}`, kinds: json.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name) };
}
let text = readFileSync(at, 'utf8').replace(/,?\s*"pieces": \{[\s\S]*?\n {2}\}(?=,?\n)/, '');
const block = Object.entries(pieces).map(([p, v]) => `    ${JSON.stringify(p)}: { "file": ${JSON.stringify(v.file)}, "kinds": ${JSON.stringify(v.kinds)} }`).join(',\n');
text = text.replace(/\n {2}"skillClips"/, `\n  "pieces": {\n${block}\n  },\n  "skillClips"`);
text = text.replace(/"buildings": \{[\s\S]*?\n {2}\}/, `"buildings": {\n${Object.entries(buildings).map(([k, v]) => `    "${k}": "${v}"`).join(',\n')}\n  }`);
JSON.parse(text);
writeFileSync(at, text);
console.log(Object.entries(pieces).map(([p, v]) => `${p}: ${v.kinds.length}`).join(', '));
