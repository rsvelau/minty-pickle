// How each clue is found: what whoever turned it up does, and what it does (docs/EVIDENCE_ART.md, "Finding it"; designer,
// 2026-12-30: "every evidence type should have one or more character animations for when they discover it"). Several to a
// clue are taken in turn. A clue with none yet is simply there.
//   clip, lead    what they play, and how many seconds of Walk come first ([in full, short])
//   walk          'along' the wall it's on, from their left; 'back' along it, from their right; or 'up' to it
//   gear          an Equipment card whose prop they have in hand (it has to be loaded first)
//   act           findActs.js; shot: eventSights.js SHOTS
//   off           metres from it they stop at, nearest first (the first with clear floor to walk in on)
//   beside        metres to the right of the thing itself they stop (0: in front of it), best first
//   room          metres clear where they stop: ahead, behind, left, right
//   view          nothing may stand between them and it
//   pace          metres a second they come at, if not PACE
//   most          seconds it may last in full, if longer than the others (7.5): the designer's own scenes
//   area          only for a clue seen from there ('indoor', 'outdoor')
// Nothing here may differ by monster: it knows only the clue and the space (tests/findScenes.test.js).
export const FIND = 'find';

const LIGHT = 'powerful-flashlight';
export const FINDS = {
  PA: [{ id: 'paws', visual: 'pawprints', clip: 'Find_Paws', lead: [1.8, 0.6], walk: 'up', act: 'findPaws', shot: 'find-trail', gear: LIGHT, off: [0.62], beside: [-0.2], room: [1, 0.6, 0.4, 0.4], words: {},
    what: 'They follow the prints, and kneel to put a hand over one: it is far bigger. In front of them, another presses itself into the ground' }],
  CM: [{ id: 'claws', visual: 'lockedClaws', clip: 'Find_Claws', lead: [1.5, 0.5], walk: 'up', act: 'findClaws', shot: 'find-door', gear: LIGHT, off: [0.62], beside: [0.14], room: [0, 0.7, 0.3, 0.3], words: {},
    what: 'They put their fingers in the gouges. Beside their hand, four more drag themselves down the wood' }],
  GL: [{ id: 'glass-out', visual: 'glassOut', area: 'outdoor', clip: 'Find_Glass_Out', lead: [1.7, 0.6], walk: 'along', act: 'findGlass', shot: 'find-glass-out', gear: LIGHT, off: [1.5, 1.9, 2.3], beside: [0.45, 0.9, 1.3], words: {},
    what: 'They look in through the hole. The last splinter falls out of the frame and smashes; and they see that all of it lies out here' },
  { id: 'glass-in', visual: 'glassOut', area: 'indoor', clip: 'Find_Glass_In', lead: [1.7, 0.6], walk: 'along', act: 'findGlass', shot: 'find-glass-in', gear: LIGHT, off: [0.8, 1.1, 1.4, 1.8, 2.3, 2.8], beside: [0.45, 0.9, 1.3, -0.45, -0.9], view: true, words: {},
    what: 'They lean to the hole. The last splinter falls away outside, and their light goes after it, over all the rest' }],
  EY: [{ id: 'eyes', visual: 'eyeshine', clip: 'Find_Eyes', lead: [2.1, 0.8], walk: 'along', act: 'findEyes', shot: 'find-window', gear: LIGHT, off: [1.25, 1.6, 2, 2.5, 3.1], beside: [0, 0.4, 0.8, 1.3], words: {},
    what: 'They walk past a window gone dark. Something in it watches them; they turn on it, and it draws back' }],
  WT: [{ id: 'drag', visual: 'dragMarks', clip: 'Find_Drag', lead: [1.8, 0.6], walk: 'up', act: 'findDrag', shot: 'find-trail', gear: LIGHT, off: [0.5], beside: [-0.16], room: [1, 0.6, 0.4, 0.4], words: {},
    what: 'They kneel by the shoe and put a hand in the furrow. The water comes up over their fingers, all along it. They back off, and shine the light down to the water' }],
  CK: [{ id: 'clocks', visual: 'stoppedClocks', clip: 'Find_Clocks', lead: [1.4, 0.5], walk: 'up', act: 'findClocks', shot: 'find-clocks', gear: LIGHT, off: [0.5, 0.8, 1.2], beside: [0], room: [0, 0.7, 0.3, 0.3], words: {},
    what: 'They put an ear to the clock, and hear nothing. They look at their watch: it has stopped as well. Then the clock strikes' }],
  OF: [{ id: 'shrine', visual: 'lickedBowl', clip: 'Find_Shrine', lead: [1.4, 0.5], walk: 'up', act: 'findShrine', shot: 'find-shrine', gear: LIGHT, off: [0.75, 0.95, 1.15], beside: [0, 0.25, -0.25], room: [0.3, 0.4, 0.35, 0.35], words: {},
    what: 'In a dark corner the light goes from corner to corner, finds a shrine, and sinks to what was set out before it: rows of bowls, licked clean and gone to dust, and the last of them never touched. The candles are burning' }],
  IR: [{ id: 'mirrors', visual: 'turnedMirrors', clip: 'Find_Mirrors', lead: [1.4, 0.5], walk: 'up', act: 'findMirrors', shot: 'find-mirrors', gear: LIGHT, off: [0.62, 0.7], beside: [0], room: [0.1, 0.4, 0.35, 0.35], words: {},
    what: 'They take one of the mirrors by its edge and turn it round. The glass is black, and scratched out where their face should be. They let go, and it turns its back again' }],
  FL: [{ id: 'flies', visual: 'sealedFlies', clip: 'Find_Flies', lead: [1.4, 0.5], walk: 'up', act: 'findFlies', shot: 'find-flies', gear: LIGHT, off: [0.72], beside: [0.1], room: [0, 0.8, 0.4, 0.4], words: {},
    what: 'The door is dark, and it is moving. They put a hand out, and it all comes off the door at them. They cover their face and beat at it; the flies scatter into the dark; and the light finds what they were on, and the empty roll of tape on the floor by it' }],
  US: [{ id: 'shadow', visual: 'ownerlessShadow', clip: 'Find_Shadow', lead: [1.2, 0.5], walk: 'up', act: 'findShadow', shot: 'find-shadow', most: 8.2, off: [0.72, 0.8], beside: [0], room: [0.2, 1.1, 0.35, 0.45], words: {},
    what: 'A dark room. They light an old lantern: there is an arm\'s shadow on the wall. They raise the flame to its head, in profile. The flame goes out, and comes on, and the head is looking at them. They drop the lantern, back away, and go' }],
  CS: [{ id: 'frost', visual: 'frostHands', clip: 'Find_Frost', lead: [1.3, 0.5], walk: 'up', act: 'findFrost', shot: 'find-frost', gear: LIGHT, off: [0.53, 0.57], beside: [0], room: [0, 0.6, 0.25, 0.35], words: {},
    what: 'A clean window, but for one print of a hand and a little frost round it. They put their fingers to it, unwilling; and the frost runs out over all the glass, full of hands, as they pull theirs away' }],
  BA: [{ id: 'barricade', visual: 'emptyBarricade', clip: 'Find_Barricade', lead: [0.9, 0.4], walk: 'along', act: 'findBarricade', shot: 'find-wardrobe', gear: LIGHT, off: [0.55], beside: [-0.52], room: [0.3, 0.3, 0.2, 0.2], words: {},
    what: 'All the furniture in the room, against its door. They put a shoulder to the wardrobe and send it over; it comes down with a crash, and one of its doors comes off. They open the door it was keeping. The other side of it is scored and gouged, and whole pieces of it are gone' }],
  LH: [{ id: 'repeat', visual: 'repeatingDoor', clip: 'Find_Repeat', lead: [1.2, 0.4], walk: 'up', act: 'findRepeat', shot: 'find-repeat', gear: LIGHT, off: [0.85], beside: [-0.12], room: [0.4, 0.8, 0.3, 0.3], words: {},
    what: 'They open the door on the same room again, and somebody standing in it with their back turned. They brace for it, and so does the one in there, and the one beyond. The farthest room goes dark, and the next, and the door slams of itself. They snatch it open: only the ordinary room' }],
  TB: [{ id: 'knots', visual: 'knottedSheets', clip: 'Find_Knots', lead: [1.5, 0.5], walk: 'up', act: 'findKnots', shot: 'find-mattress', gear: LIGHT, off: [0.37], beside: [0, 0.1, -0.1], room: [0.1, 0.7, 0.35, 0.35], words: {},
    what: 'They kneel by the mattress and lift one of the cuffs braided out of the sheets. It draws shut on their wrist, and every braid on the bed with it. They tear loose; and the light finds how deep the mattress is crushed in' }],
  GS: [{ id: 'soil', visual: 'graveSoil', clip: 'Find_Soil', lead: [1.4, 0.5], walk: 'up', act: 'findSoil', shot: 'find-soil', gear: LIGHT, off: [0.5], beside: [-0.16], room: [1, 0.6, 0.4, 0.4], words: {},
    what: 'The light follows the earth to a hole burst up through the floor. They kneel at the edge and shine it down: an old coffin, broken open from inside, and empty. The board under their hand gives, the earth runs in after it, and they scramble back' }],
  PL: [{ id: 'lights', visual: 'marshLights', clip: 'Find_Lights', lead: [1.6, 0.6], walk: 'up', act: 'findLights', shot: 'find-marsh', gear: LIGHT, off: [0.62], beside: [-0.12], room: [1, 0.7, 0.4, 0.4], words: {},
    what: 'They put a hand out to one of the lights. It draws off; they take a step after it, and there is no ground there: they go in to the thigh. All the lights go out. They haul themselves back, and shine their own down through the broken weed: on the bottom lies a flashlight, still on' }],
  RF: [{ id: 'roots', visual: 'overnightRoots', clip: 'Find_Roots', lead: [1.9, 0.7], pace: 0.78, walk: 'up', act: 'findRoots', shot: 'find-roots', gear: LIGHT, off: [0.5, 0.35, 0.65], beside: [0, 0.15, -0.15], room: [0.3, 0.7, 0.35, 0.35], words: {},
    what: 'They trudge on in the dark, and put their flashlight on what is ahead: roots, up through the floor. Their light goes out along one of them to its end. It is still growing, a few centimetres at a time' }],
  CH: [{ id: 'shoe', visual: 'childShoe', clip: 'Find_Shoe', lead: [1.7, 0.6], walk: 'up', act: 'findShoe', shot: 'find-shoe', gear: LIGHT, off: [0.58], beside: [0.2], room: [1, 0.6, 0.4, 0.4], words: {},
    what: 'They follow a child\'s tracks, and kneel where they stop: one small shoe, and its laces are still tied. They raise the light, and there are others, old ones, all pointing the same way. They look again, and they are all still standing there' }],
  HR: [{ id: 'hair', visual: 'wetHair', clip: 'Find_Hair', lead: [1.5, 0.5], walk: 'back', act: 'findHair', shot: 'find-hair', gear: LIGHT, off: [0.6], beside: [0.14], room: [0, 0.8, 0.4, 0.3], words: {},
    what: 'They reach for the knob with their eyes and their light on the rest of the room, and close their hand on wet hair. They snatch it back, step away, and put the light on the door' }],
  PB: [{ id: 'nobody', visual: 'woundlessBlood', clip: 'Find_Nobody', lead: [1.5, 0.5], walk: 'up', act: 'findNobody', shot: 'find-nobody', gear: LIGHT, off: [0.44], beside: [-0.16], room: [0.6, 0.6, 0.4, 0.4], words: {},
    what: 'A great pool of blood, a drier patch in it in the rough shape of a person, and the smear of them hauled off by the feet, that gives out. They kneel, and hold a hand over where a hand lay. A drop lands on the back of it. They shine their light up: there is nothing there; and out of nothing, another drop gathers, and falls' }],
  BN: [{ id: 'bones', visual: 'pickedBones', clip: 'Find_Bones', lead: [1.5, 0.5], walk: 'up', act: 'findBones', shot: 'find-bones', gear: LIGHT, off: [0.45], beside: [0], room: [0.4, 0.5, 0.35, 0.35], words: {},
    what: 'They come in, and stop, and put the light to their feet: a bone, gnawed white. Up from that, another, and a third; and then the heap of them: ribs, a spine, skulls. The skull at the top of it rocks, and is still' }],
  BU: [{ id: 'scorch', visual: 'scorchedRoom', clip: 'Find_Scorch', lead: [1.5, 0.5], walk: 'up', act: 'findScorch', shot: 'find-scorch', gear: LIGHT, off: [0.62, 0.7], beside: [-0.3], room: [0.2, 0.5, 0.35, 0.35], words: {},
    what: 'The light follows a black burn along the wall, to the corner, and back. They hold a hand near it: it is still hot. The paper under their hand lets go, and rolls down off the wall, and there is a hole burned through behind it, with old wires in it' }],
  CP: [{ id: 'tread', visual: 'crackedPavement', clip: 'Find_Tread', lead: [1.5, 0.5], walk: 'up', act: 'findTread', shot: 'find-tread', gear: LIGHT, off: [0], beside: [0], room: [0.2, 1.2, 0.35, 0.35], words: {},
    what: 'They come up a line of hollows crushed into the road. One of them came down on a bicycle, and its front wheel is still turning. They kneel, and stop it with a hand. In the quiet the road cracks, out of the hollow and under them; they get back, and put their light on where the line goes' }],
  HF: [{ id: 'hooves', visual: 'hoofprints', clip: 'Find_Hooves', lead: [2.2, 0.6], walk: 'up', act: 'findHooves', shot: 'find-hooves', gear: LIGHT, most: 8.2, off: [0.95], beside: [0.62], room: [0.2, 1.2, 0.35, 0.35], words: {},
    what: 'They follow a line of hoofprints back, to find where it comes from. It comes from a wall. Their light goes along the foot of it, left and right, and back over the prints: there is nothing else. Then it goes up. The prints come down the wall, one after another, from over the top' }],
  WD: [{ id: 'wards', visual: 'tornWards', clip: 'Find_Wards', lead: [1.5, 0.5], walk: 'up', act: 'findWards', shot: 'find-wards', gear: LIGHT, off: [1.0], beside: [0], room: [0.3, 1.0, 0.35, 0.35], words: {},
    what: 'Charms, all over the floor; letters, where they hung. One is left. They put a hand out to it, and it lifts off the door by itself, with no wind, and strains on its cord at the dark behind them. They turn round with the light: there is nothing there. It drops, and knocks on the door' }],
  SM: [{ id: 'engine', visual: 'heapedEngine', clip: 'Find_Engine', lead: [1.5, 0.5], walk: 'up', act: 'findEngine', shot: 'find-engine', gear: LIGHT, off: [0.47], beside: [0], room: [0.5, 1.4, 0.5, 0.5], words: {},
    what: 'A car with its hood up and its lamps on. They lean in over the side of it with the light: there is no engine in it. It is beside them, out on the road, in heaps: pistons with pistons, belts with belts, bolts with bolts. They put a hand out to the nearest. The top one slides down, and their hand comes back wet, and red' }],
  VN: [{ id: 'posters', visual: 'missingPosters', clip: 'Find_Posters', lead: [1.5, 0.5], walk: 'along', act: 'findPosters', shot: 'find-posters', gear: LIGHT, off: [-3.08 + 0.62], beside: [-0.5], room: [0, 0.9, 0.35, 0.35], words: {},
    what: 'They come along the boards with the light: faces, brown with age, and then less so. The newest is wet still, and hangs half off. They lift it flat, to see who it is. It is them. They snatch their hand away, it falls over again, and they turn to the street with the light' }],
  SC: [{ id: 'burn', visual: 'coldBurn', clip: 'Find_Burn', lead: [1.5, 0.5], walk: 'up', act: 'findBurn', shot: 'find-burn', gear: LIGHT, off: [0.44], beside: [-0.14], room: [0.3, 0.6, 0.35, 0.35], words: {},
    what: 'Somebody is sitting in a chair with their back to them, smoke going up. They put a hand on it, and lean over to see: there is nobody, only a hole burned through it, and ash. They start back, and their light falls on the feet' }],
  SY: [{ id: 'sky', visual: 'skyTorn', clip: 'Find_Sky', lead: [1.5, 0.5], walk: 'up', act: 'findSky', shot: 'find-sky', gear: LIGHT, off: [0.5], beside: [-0.16], room: [0.4, 0.6, 0.4, 0.4], words: {},
    what: 'A piece of the roof, down in the room, in the moonlight. They take hold of the scrap on its nail, to see what it is, and it curls up round their fingers. They snatch their hand away; and look up, and the light with them: a hole through to the sky, its beams bent upward. They get out from under it' }],
  HL: [{ id: 'hollow', visual: 'hollowShape', clip: 'Find_Hollow', lead: [1.5, 0.6], walk: 'up', act: 'findHollow', shot: 'find-bed', gear: LIGHT, off: [0.2, 0.35], beside: [0, 0.12, -0.12], room: [0.1, 0.6, 0.35, 0.35], words: {},
    what: 'They touch the sleeper’s shoulder to wake them, and it dents like paper. They draw the covers down: it is split down the back like a cocoon. They put the light to it, and the whole shell shines, empty; they pull away, and it folds in on itself' }],
};
// (A Lair, found: cards/evidence.js LAIRS.)
export const LAIR_FINDS = {
  TS: [{ id: 'changed', visual: 'changedHands', clip: 'Find_Changed', lead: [1.7, 0.6], walk: 'up', act: 'findChanged', shot: 'find-changed', gear: LIGHT, off: [0.58], beside: [-0.16], room: [1, 0.6, 0.4, 0.4], words: {},
    what: 'Folded clothes, and a pair of shoes; and somebody\'s hands, crawling away from them. They follow them with the light, and the fingers are longer in each. They kneel, and lay their own hand in one: it covers the palm, no more; and the floor is warm. They snatch it back, and the light goes on ahead, to the last of them, and the dark past it' }],
};
export const findSights = (code, area = null) => (FINDS[code] ?? LAIR_FINDS[code] ?? []).filter((s) => !area || !s.area || s.area === area);
export const findSight = (id) => [FINDS, LAIR_FINDS].flatMap((f) => Object.values(f).flat()).find((s) => s.id === id) ?? null;
export const findFor = (kind, code, seed = 0, area = null) => { const all = kind === 'observation' || (kind === 'lair' && LAIR_FINDS[code]) ? findSights(code, area) : []; return all[Math.abs(seed | 0) % Math.max(1, all.length)] ?? null; };
export const findClip = (sight, short) => (short ? `${sight.clip}_Short` : sight.clip);
// How fast they walk (metres a second), and for how long.
export const PACE = 1.15;
export const paceOf = (sight) => sight.pace ?? PACE;
export const leadOf = (sight, short) => sight.lead[short ? 1 : 0];
// Where they may stop for it: x metres to the right of the middle of what it's on, z back from it (render/discoveries.js
// stage()), the best first; `worse`: by how much each is worse. On a trail: short of one of its prints.
export function stopsFor(sight, show) {
  if (show.prints) return show.prints.map(([along, right], k) => ({ x: right + sight.beside[0], z: sight.off[0] - along, print: k, wall: false, worse: k * 0.6 }));
  const mid = (show.hand ?? show.hole ?? show.spots[2])[0];
  return sight.off.flatMap((z, i) => sight.beside.map((dx, j) => ({ x: mid + dx, z: z + (show.out > 0 && show.hand ? show.out : 0), worse: j * 0.3 + (z - sight.off[0]) * 0.4 + i * 0.01 })));
}
