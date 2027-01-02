// Extras → Card viewer: every card in the game, to browse.
//
// The collection (designer, 2026-12-20; game/collection.js): a card shows only once the team has met it (a monster
// once identified); the rest are face-down tiles, counted on each tab. Mindsets are in the Events' record. The dev
// edition can show them all.
//
// Tabs by deck (Equipment, Monsters, Events, Mindsets, Alchemy, Evidence).
// Each deck is a grid of collapsed tiles; tap one and it shows in full in the
// panel above (the same pattern as Scouting and Care Packages). Equipment
// tiles and cards carry their rarity frame (cards/equipment.js RARITIES).
import { EQUIPMENT_CARDS, RARITIES, rarityOf } from '../game/cards/equipment.js';
import { MONSTER_CARDS, starsText } from '../game/cards/monsters.js';
import { EVENT_DECK, MINDSET_CARDS, EVENT_CATEGORIES } from '../game/cards/events.js';
import { OBSERVATIONS, LAIRS, ATTACK_TYPES } from '../game/cards/evidence.js';
import { RECIPES } from '../game/obolcraft.js';
import { tileHTML, cardDetailHTML, rarStyle, guideDetails, obolHTML } from './panels.js';
import { copiesOf, DECKS as GAME_DECKS } from '../game/decks.js';
import { setCount } from './deckBuilder.js';
import { gameConfig } from './playView.js';
import { DEV } from '../app/edition.js';
import { currentProfile } from './profileStore.js';
import { isSeen } from '../game/collection.js';
import { unlockedRecipes } from '../game/home/base.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NONE = { cards: [], attack: null };   // (no evidence found: the Field Guide's view of a monster)

const EVIDENCE = [
  ...Object.entries(ATTACK_TYPES).map(([code, t]) => ({ id: `attack-${code}`, kind: 'attack', code, name: `${t.label} attack`, colour: t.colour })),
  ...Object.entries(OBSERVATIONS).map(([code, o]) => ({ id: `obs-${code}`, kind: 'observation', code, name: o.label, text: o.text })),
  ...Object.entries(LAIRS).map(([code, l]) => ({ id: `lair-${code}`, kind: 'lair', code, name: l.label, text: l.text })),
];
const OBOL_LABEL = { attack: 'Attack', event: 'Event', equipment: 'Equipment', evidence: 'Evidence', any: 'Any' };

// Each deck: its cards, a tile and the full card.
const DECKS = {
  equipment: {
    label: 'Equipment', cards: EQUIPMENT_CARDS,
    tile: (c) => tileHTML(c), frame: (c) => rarStyle(c),
    full: (c) => cardDetailHTML(c),
  },
  monsters: {
    label: 'Monsters', cards: [...MONSTER_CARDS].sort((a, b) => a.stars - b.stars || a.name.localeCompare(b.name)),
    tile: (c) => `<b class="ct-name">${esc(c.name)}</b><span class="cv-stars">${starsText(c.stars)}</span>`,
    full: (c) => `<b class="cd-name">${esc(c.name)}</b><p class="cv-meta">${starsText(c.stars)} · ${esc(c.traits.join(', '))}</p>${guideDetails(c, NONE, true)}`,
  },
  events: {
    label: 'Events', cards: [...EVENT_DECK].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),
    tile: (c) => `<b class="ct-name">${esc(c.name)}</b><span class="cv-kind">${esc(EVENT_CATEGORIES[c.category]?.label)}</span>`,
    full: (c) => `<b class="cd-name">${esc(c.name)}</b><p class="cv-meta">${esc(EVENT_CATEGORIES[c.category]?.label)} · ${esc(EVENT_CATEGORIES[c.category]?.note)}${c.lasting ? ' · Lasting' : ''}</p>` +
      `<p class="cv-text">${esc(c.text)}</p>${c.afterMidnight ? `<p class="cv-text cv-mid"><b>After midnight:</b> ${esc(c.afterMidnight)}</p>` : ''}`,
  },
  mindsets: {
    label: 'Mindsets', cards: MINDSET_CARDS,
    tile: (c) => `<b class="ct-name">${esc(c.name)}</b><span class="cv-kind">Mindset</span>`,
    full: (c) => `<b class="cd-name">${esc(c.name)}</b><p class="cv-meta">Mindset · yours until another replaces it</p><p class="cv-text">${esc(c.text)}</p>`,
  },
  obolcraft: {
    label: 'Alchemy', cards: RECIPES.map((r) => ({ ...r, name: r.name ?? r.text })),
    tile: (c) => `<span class="cv-obols">${c.cost.map((t) => (t === 'any' ? '<span class="cv-any">◉</span>' : obolHTML(t))).join('')}</span>${c.brew ? `<b class="ct-name">${esc(c.name)}</b><span class="cv-kind">${c.grade ? `Alchemy ${c.grade}` : 'Any Alchemy'}</span>` : `<span class="cv-small">${esc(c.text)}</span>`}`,
    full: (c) => `<b class="cd-name">${esc(c.name)}</b><p class="cv-meta">Alchemy recipe${c.brew ? ` · ${c.kind} · ${c.grade ? `needs Alchemy ${c.grade}` : 'anyone can brew it'}` : ''}</p>${c.brew ? `<p class="cv-meta">${knowers(c.id)}</p><p class="cv-text">${esc(c.text)}.</p>` : ''}<p class="cv-text">Costs ${c.cost.length} Obols: ` +
      `${c.cost.map((t) => OBOL_LABEL[t] ?? t).join(', ')} <span class="cv-obols">${c.cost.map((t) => (t === 'any' ? '<span class="cv-any">◉</span>' : obolHTML(t))).join('')}</span></p>`,
  },
  evidence: {
    label: 'Evidence', cards: EVIDENCE,
    tile: (c) => `<b class="ct-name">${esc(c.name)}</b><span class="cv-kind">${c.kind === 'attack' ? 'Attack' : c.kind === 'lair' ? 'Lair' : 'Observation'}</span>`,
    full: (c) => {
      const fits = MONSTER_CARDS.filter((m) => (c.kind === 'attack' ? m.evidence.attack === c.code : c.kind === 'lair' ? m.evidence.lair === c.code : m.evidence.observations.includes(c.code)));
      return `<b class="cd-name"${c.colour ? ` style="color:${c.colour}"` : ''}>${esc(c.name)}</b><p class="cv-meta">Evidence · ${c.kind === 'attack' ? 'the Attack card' : c.kind === 'lair' ? 'the Lair' : 'an Observation'}</p>` +
        (c.text ? `<p class="cv-text"><i>${esc(c.text)}</i></p>` : '') +
        `<p class="cv-text">${fits.length ? `Points to: ${fits.map((m) => esc(m.name)).join(', ')}.` : 'No monster in the game leaves this yet.'}</p>`;
    },
  },
};

// Who on the roster knows a brew (cards/recipes.js).
const knowers = (id) => { const who = (currentProfile()?.roster?.characters ?? []).filter((c) => c.recipes?.includes(id)).map((c) => c.name); return who.length ? `Known by ${esc(who.join(', '))}` : 'No one on your roster knows it yet'; };
const ui = { deck: 'equipment', pick: null, all: false };
// Which record a deck's cards are in (profile.seen), and the cards the profile has met now. The Armory's and the
// hunters' pieces, and the recipes the Apothecary has, count as met.
const SEEN_OF = { equipment: 'equipment', monsters: 'monsters', events: 'events', mindsets: 'events', obolcraft: 'recipes', evidence: 'evidence' };
function metNow(deck, c) {
  if (ui.all) return true;
  if (c.brew) return true;   // the brews: always shown, with the grade to aim for
  const prof = currentProfile();
  if (isSeen(prof, SEEN_OF[deck], c.id)) return true;
  if (deck === 'equipment') return (prof.home?.armory ?? []).some((a) => a.cardId === c.id) || Object.values(prof.home?.equipped ?? {}).some((a) => a?.cardId === c.id);
  if (deck === 'obolcraft') { try { return (unlockedRecipes(prof.home, prof.roster) ?? []).includes(c.id); } catch { return false; } }
  return false;
}
const unknownTile = '<b class="ct-name">?</b><span class="cv-kind">Not met yet</span>';

// On/off (developer edition): the decks new games deal from (the same setting as Settings → Cards in the game,
// config.deckCounts). Off = 0 copies; on = 1 copy (or the copies Settings gave it). Alchemy and Evidence aren't decks.
const toggles = (deck) => DEV && !!GAME_DECKS[deck];
const isOn = (deck, id) => copiesOf(gameConfig, deck, id) > 0;
function setOn(deck, id, on) { if (on !== isOn(deck, id)) setCount(deck, id, on ? 1 : 0); }

// The page (inside the title screen's openScreen), and its wiring.
export function cardViewerHTML() {
  return `<button class="screen-back" data-back>‹ Back</button><h2 class="screen-title">Card viewer</h2>` +
    `<div class="seg cv-tabs" id="cvTabs">${Object.entries(DECKS).map(([id, d]) => `<button data-deck="${id}"><span>${esc(d.label)}</span><small>${d.cards.filter((c) => metNow(id, c)).length}/${d.cards.length}</small></button>`).join('')}</div>` +
    (DEV ? '<label class="cv-all"><input type="checkbox" id="cvAll"> Dev: show cards not met yet</label>' : '') +
    `<div class="card-detail cv-detail" id="cvDetail"></div>` +
    `<div class="cv-bulk" id="cvBulk"></div>` +
    `<div class="cv-grid" id="cvGrid"></div>` +
    `<p class="screen-note cv-legend">Equipment rarity is the colour of the card’s frame: ${Object.values(RARITIES).map((r) => `<span class="cv-rar" style="--rarity:${r.colour}"></span>${esc(r.label)}`).join(' ')}. Stronger teams see rarer cards more often (the play deck).</p>`;
}
export function wireCardViewer(el) {
  const render = () => {
    const d = DECKS[ui.deck];
    el.querySelectorAll('#cvTabs [data-deck]').forEach((b) => b.classList.toggle('on', b.dataset.deck === ui.deck));
    const sel = d.cards.find((c) => c.id === ui.pick && metNow(ui.deck, c)) ?? null;
    const det = el.querySelector('#cvDetail');
    const met = d.cards.filter((c) => metNow(ui.deck, c)).length;
    det.innerHTML = sel ? d.full(sel) : `<p class="cd-empty">${met ? 'Tap a card below to see it here.' : 'None met yet.'} ${met < d.cards.length ? `${d.cards.length - met} still face down: they turn up as the team meets them${ui.deck === 'monsters' ? ' (a monster once it is identified)' : ''}.` : ''}</p>`;
    el.querySelectorAll('#cvTabs [data-deck] small').forEach((x) => { const id = x.parentElement.dataset.deck; x.textContent = `${DECKS[id].cards.filter((c) => metNow(id, c)).length}/${DECKS[id].cards.length}`; });
    det.classList.toggle('empty', !sel);
    det.classList.toggle('rar', !!sel && ui.deck === 'equipment');
    det.style.setProperty('--rarity', sel && ui.deck === 'equipment' ? rarityOf(sel).colour : '');
    const grid = el.querySelector('#cvGrid');
    const tog = toggles(ui.deck);
    const bulk = el.querySelector('#cvBulk');
    const nOn = tog ? d.cards.filter((c) => isOn(ui.deck, c.id)).length : 0;
    bulk.innerHTML = tog ? `<span>${nOn} of ${d.cards.length} in new games</span><button type="button" data-all="1">All on</button><button type="button" data-all="0">All off</button>` : '';
    bulk.hidden = !tog;
    bulk.querySelectorAll('[data-all]').forEach((b) => { b.onclick = () => { for (const c of d.cards) setOn(ui.deck, c.id, b.dataset.all === '1'); render(); }; });
    grid.innerHTML = d.cards.map((c) => {
      const off = tog && !isOn(ui.deck, c.id);
      if (!metNow(ui.deck, c)) return `<button type="button" class="card-tile cv-tile cv-unknown" disabled>${unknownTile}</button>`;
      const tile = `<button type="button" class="card-tile cv-tile${d.frame ? ' rar' : ''}${c.id === ui.pick ? ' picked' : ''}${off ? ' off' : ''}" data-id="${esc(c.id)}"${d.frame ? d.frame(c) : ''}>${d.tile(c)}</button>`;
      return tog ? `<div class="cv-cell">${tile}<label class="cv-on" title="In new games"><input type="checkbox" data-on="${esc(c.id)}"${off ? '' : ' checked'}>${off ? 'Off' : 'On'}</label></div>` : tile;
    }).join('');
    grid.querySelectorAll('[data-on]').forEach((b) => { b.onchange = () => { setOn(ui.deck, b.dataset.on, b.checked); render(); }; });
    grid.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => {
      ui.pick = ui.pick === b.dataset.id ? null : b.dataset.id;
      render();
      if (ui.pick) det.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }; });
  };
  el.querySelectorAll('#cvTabs [data-deck]').forEach((b) => { b.onclick = () => { ui.deck = b.dataset.deck; ui.pick = null; render(); }; });
  const all = el.querySelector('#cvAll');
  if (all) { all.checked = ui.all; all.onchange = () => { ui.all = all.checked; render(); }; }
  render();
}
