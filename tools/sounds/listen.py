#!/usr/bin/env python3
# The listening page (every sound and take, at the game's loudness, with a verdict to copy back):
#   python3 tools/sounds/listen.py <out dir>     then publish <out dir>
import base64, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); out = sys.argv[1]
man = json.load(open(os.path.join(ROOT, 'public/sounds/manifest.json')))
own = {'ui-tap': .7, 'footstep': .55, 'monster-step': .7}
GROUPS = [
 ('Monsters', 'monster-howl monster-roar monster-attack monster-step monster-appears monster-defeated swarm'),
 ('Blows and wounds', 'hit hit-weak blocked hurt injury death'),
 ('Attack Obols: Physical', 'atk-tug atk-yank atk-fling atk-chair atk-bins atk-land-floor atk-land-ground atk-drag-floor atk-drag-leaves atk-budge-wood atk-slide-wood atk-ram-wood atk-budge-metal atk-slide-metal atk-ram-metal atk-guard atk-gasp'),
 ('Attack Obols: Mental', 'atk-ear atk-inside atk-knuckles atk-clamp atk-sway atk-spin atk-press atk-release atk-mumble atk-mark'),
 ('Attack Obols: Spiritual and the rest', 'atk-draught atk-shiver atk-through atk-lift atk-weigh atk-leaves atk-part atk-boom atk-ground atk-ground-big'),
 ('Weapons and skills', 'shot reload swing stab throw cast use'),
 ('Table and cards', 'dice-roll dice-slot card coin found evidence craft heal skill-launch ui-tap'),
 ('On foot', 'footstep splash rustle hide walkie spark'),
 ('Doors, traps, truck', 'door-bash blocked-door door-creak bolt hammer trap crate-drop truck truck-cough scribble'),
 ('The town at night', 'siren rotor alarm far-shot scream voices machine-voice heartbeat thunder'),
 ('Midnight and endings', 'midnight-bell clock-strain clock-strike husk-dent husk-fold mirror-turn mirror-knock frost-spread wardrobe-down soil-press soil-gives roots-creep blood-drip rag-curl roof-groan bone-tick ember-breath engine-idle engine-stop engine-catch light-on flies-on flies-rise sheets-shut sheets-tear lamp-light lamp-dip lamp-drop night-warning win lose')]
seen = {n for _, g in GROUPS for n in g.split()}; rest = [n for n in man if n[0] != '_' and n not in seen]
if rest: GROUPS.append(('Others', ' '.join(rest)))
os.makedirs(out, exist_ok=True); data = []
for title, g in GROUPS: data.append([title, [[n, [os.path.basename(f) for f in man[n]['files']], round(man[n]['gain'] * own.get(n, 1), 3)] for n in g.split()]])
pack = {os.path.basename(f): base64.b64encode(open(os.path.join(ROOT, 'public', f), 'rb').read()).decode()
        for _, L in data for n, _f, _g in L for f in man[n]['files']}
json.dump(pack, open(os.path.join(out, 'pack.json'), 'w'), separators=(',', ':'))
open(os.path.join(out, 'index.html'), 'w').write(open(os.path.join(ROOT, 'tools/sounds/listen.html')).read().replace('/*DATA*/[]', json.dumps(data)))
