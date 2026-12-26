# Package a build for publishing as a claude.ai artifact: the page (a whole HTML document) and its assets.
#
#   npx vite build && python3 tools/mksite.py dev <out dir>              (the dev edition, from dist/)
#   npm run -s build:player && python3 tools/mksite.py player <out dir>  (the player edition, from dist-player/)
#
# Writes <out dir>/index.html, <out dir>/assets/, <out dir>/sounds/ and <out dir>/models/, and prints the asset names (the JS name changes
# every build). Artifacts don't serve .glb files, so each model is wrapped as <name>.glb.json ({"glb": base64}) and
# the manifest names those. Publish THIS manifest, never public/models/manifest.json: with that one every model
# fails to load and the game quietly shows its old code-drawn figures and buildings (it happened, 2026-12-23).
import base64, json, re, os, shutil, sys
edition, out = sys.argv[1], sys.argv[2]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dist = os.path.join(root, 'dist-player' if edition == 'player' else 'dist')
shutil.rmtree(os.path.join(out, 'assets'), ignore_errors=True)
shutil.copytree(os.path.join(dist, 'assets'), os.path.join(out, 'assets'))
h = open(os.path.join(dist, 'index.html')).read()
head = re.search(r'<head>(.*?)</head>', h, re.S).group(1)
body = re.search(r'<body>(.*?)</body>', h, re.S).group(1)
head = re.sub(r'\s*<meta charset[^>]*>|\s*<meta name="viewport"[^>]*>', '', head)
if edition == 'player': head = head.replace('<title>Board Grid Planner', '<title>Midnight Shift')
# The document round the page: doctype, viewport (without it phones lay the game out at desktop width) and base styles.
# The publishing tool used to add exactly this; publish_files serves index.html as it is (2026-12-26).
SHELL = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
         '<style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style>'
         '</head><body>\n')
open(os.path.join(out, 'index.html'), 'w').write(SHELL + head.strip() + '\n' + body.strip() + '\n\n</body></html>')
print(sorted(os.listdir(os.path.join(out, 'assets'))))

models, outm = os.path.join(root, 'public', 'models'), os.path.join(out, 'models')
if os.path.islink(outm): os.unlink(outm)
shutil.rmtree(outm, ignore_errors=True)
for d, _, files in os.walk(models):
    for f in files:
        if not f.endswith('.glb'): continue
        to = os.path.join(outm, os.path.relpath(os.path.join(d, f), models) + '.json')
        os.makedirs(os.path.dirname(to), exist_ok=True)
        glb = base64.b64encode(open(os.path.join(d, f), 'rb').read()).decode()
        open(to, 'w').write(json.dumps({'glb': glb}, separators=(',', ':')))
manifest = re.sub(r'\.glb"', '.glb.json"', open(os.path.join(models, 'manifest.json')).read())
missing = [f for f in re.findall(r'"([^"]+\.glb\.json)"', manifest) if not os.path.exists(os.path.join(outm, f))]
if missing: sys.exit('In the manifest but not in public/models: ' + ', '.join(missing))
open(os.path.join(outm, 'manifest.json'), 'w').write(manifest)

# The sounds (docs/SOUND.md): every file in one, sounds/pack.json ({"sounds/made/shot-1.mp3": base64}), which the
# manifest names, so a change to the sounds is always the same two files to publish.
snd, outs = os.path.join(root, 'public', 'sounds'), os.path.join(out, 'sounds')
shutil.rmtree(outs, ignore_errors=True)
os.makedirs(outs)
pack = {}
for d, _, files in os.walk(snd):
    for f in sorted(files):
        if f == 'manifest.json': continue
        p = os.path.join(d, f)
        pack[os.path.relpath(p, os.path.dirname(snd))] = base64.b64encode(open(p, 'rb').read()).decode()
open(os.path.join(outs, 'pack.json'), 'w').write(json.dumps(pack, separators=(',', ':')))
m = json.load(open(os.path.join(snd, 'manifest.json')))
open(os.path.join(outs, 'manifest.json'), 'w').write(json.dumps({'_pack': 'sounds/pack.json', **m}))
