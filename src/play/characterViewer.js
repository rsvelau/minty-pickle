// Extras → Characters: every collectable investigator, to browse.
//
// Built for a long list: a table, one row per character (name, overall grade, a column per stat). Tap
// a column's heading to sort by it (again to flip the order); the row under the headings filters each
// column to a minimum grade ("B+": B or better), so you can ask for, say, everyone with Arcane A or
// better and Speed C or better; and a search box finds names. Tap a row and the panel above shows them
// in full: their figure turning on a stand (when they have a model) and a bar per stat.
// The roster on this device (game/roster.js, play/rosterStore.js): your investigators (at most 30), and the
// Graveyard, those who fell on a mission and weren't revived.
import { STATS, GRADES, GRADE_COLOURS, gradeValue, bestStats, powerLevel } from '../game/cards/characters.js';
import { getRoster, saveRoster } from './rosterStore.js';
import { currentProfile } from './profileStore.js';
import { ROSTER_MAX, retire, addToRoster, injured } from '../game/roster.js';
import { generateSurvivor } from '../game/cards/survivors.js';
import { starLabel } from '../game/cards/monsters.js';
import { DEV } from '../app/edition.js';
import { toast } from '../app/files.js';
import { showCharacter } from '../render/characterPreview.js';
import { statIcon, matHTML } from './cardText.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const gradeTag = (g, cls = '') => `<span class="chv-grade ${cls}" style="--g:${GRADE_COLOURS[g] ?? '#777'}">${esc(g)}</span>`;

const ui = { pick: null, sort: 'name', dir: 1, query: '', min: {}, tab: 'roster' };
// Who's listed: the roster, or the Graveyard.
const LIST = () => (ui.tab === 'graveyard' ? getRoster().graveyard : getRoster().characters);   // min: column -> lowest grade value shown

// The columns: name, overall, then each stat.
const COLS = [
  { id: 'name', label: 'Name', short: 'Name' },
  { id: 'overall', label: 'Power rating', short: 'Pwr' },
  ...STATS.map((s) => ({ id: s.id, label: s.label, short: s.label.slice(0, 3), icon: statIcon(s.id) })),
];
const valueOf = (c, col) => (col === 'overall' ? powerLevel(c).score : gradeValue(c.stats[col]));
function rows() {
  const q = ui.query.trim().toLowerCase();
  const list = LIST().filter((c) => (!q || c.name.toLowerCase().includes(q))
    && Object.entries(ui.min).every(([col, v]) => v == null || (col === 'overall' ? gradeValue(powerLevel(c).rating) : valueOf(c, col)) >= v));
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (ui.sort === 'name') return list.sort((a, b) => ui.dir * byName(a, b));
  return list.sort((a, b) => ui.dir * (valueOf(b, ui.sort) - valueOf(a, ui.sort)) || powerLevel(b).score - powerLevel(a).score || byName(a, b));
}

export function characterViewerHTML() {
  const r = getRoster();
  return `<button class="screen-back" data-back>‹ Back</button><h2 class="screen-title">Characters</h2>` +
    `<div class="seg chv-tabs" id="chvTabs"><button data-tab="roster" class="${ui.tab === 'roster' ? 'on' : ''}">Roster <small>${r.characters.length}/${ROSTER_MAX}</small></button>` +
    `<button data-tab="graveyard" class="${ui.tab === 'graveyard' ? 'on' : ''}">Graveyard <small>${r.graveyard.length}</small></button></div>` +
    `<div class="chv-detail" id="chvDetail"></div>` +
    `<div class="chv-tools">` +
      `<input type="search" id="chvSearch" class="screen-select chv-search" placeholder="Search names" autocomplete="off" />` +
      `<button type="button" class="chv-clear" id="chvClear">Clear filters</button>` +
    `</div>` +
    `<p class="screen-note chv-count" id="chvCount"></p>` +
    `<div class="chv-table-wrap"><table class="chv-table" id="chvTable">` +
      `<thead><tr>${COLS.map((c) => `<th data-col="${c.id}" title="Sort by ${esc(c.label)}" aria-sort="none">` +
        `${c.icon ? `<span class="chv-ic">${c.icon}</span>` : ''}<span>${esc(c.short)}</span><i class="chv-arrow"></i></th>`).join('')}</tr>` +
      `<tr class="chv-filters">${COLS.map((c) => (c.id === 'name' ? '<th><span class="chv-min-label">Min</span></th>'
        : `<th><select data-min="${c.id}" aria-label="Lowest ${esc(c.label)} grade"><option value="">Any</option>` +
          `${GRADES.slice(1).map((g, k) => `<option value="${k + 1}">${g}${g === 'SS' ? '' : '+'}</option>`).join('')}</select></th>`)).join('')}</tr></thead>` +
      `<tbody id="chvRows"></tbody></table></div>` +
    (DEV ? `<div class="chv-dev"><span class="chv-min-label">Dev</span>${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="ghost" data-dev-add="${n}">+ ${'★'.repeat(n)}</button>`).join('')}` +
      `<button type="button" class="ghost" data-dev="heal">Heal and cheer everyone</button></div>` : '') +
    `<p class="screen-note chv-legend">Grades, worst to best: ${GRADES.map((g) => gradeTag(g)).join(' ')}. Tap a heading to sort; the Min row keeps only those at that grade or better.</p>`;
}

// How they are between games (game/roster.js): hurt, Demoralized, fallen and waiting on a revival.
const TRACKS = { P: 'Physical', M: 'Mental', S: 'Spiritual' };
function statusText(c) {
  const out = [];
  if (c.down) out.push('Fell in the last game: revive or bury');
  if (c.demoralized > 0) out.push(`Demoralized: sits out ${c.demoralized} more game${c.demoralized === 1 ? '' : 's'}`);
  if (injured(c)) out.push(`Hurt: ${Object.entries(c.injuries).filter(([, v]) => v > 0).map(([t, v]) => `${TRACKS[t]} ${v}`).join(', ')} (a tier heals per game sat out)`);
  return out;
}
const statusIcons = (c) => `${c.down ? ' <span class="chv-st" title="Fallen">✝</span>' : ''}${c.demoralized > 0 ? ` <span class="chv-st" title="Demoralized: ${c.demoralized} games">☁${c.demoralized}</span>` : ''}${injured(c) ? ' <span class="chv-st" title="Hurt">✚</span>' : ''}`;

function detailHTML(c) {
  return `<div class="chv-stage${c.fallen ? ' fallen' : ''}" id="chvStage"><span class="chv-stage-note" id="chvStageNote"></span></div>` +
    `<div class="chv-info">` +
      `<div class="chv-head"><b class="chv-name">${esc(c.name)}</b>${gradeTag(powerLevel(c).rating, 'big')}</div>` +
      `<p class="chv-sub">${c.fallen ? `Fell ${esc(new Date(c.fallen.at).toLocaleDateString())}${c.fallen.monster ? ` to the ${esc(c.fallen.monster)}` : ''} · ` : ''}` +
        `${c.starter ? 'One of the first four · ' : c.survivor ? `Saved from a ${starLabel(c.survivor.stars || 1)} hunt · ` : ''}Best at ${bestStats(c).map((s) => esc(s.label)).join(' & ')}</p>` +
      (c.fallen ? '' : statusText(c).map((t) => `<p class="chv-status">${esc(t)}</p>`).join('')) +
      matHTML(c) +
      (ui.tab === 'roster' ? `<div class="chv-actions"><button type="button" class="ghost" data-chv="rename">Rename</button>` +
        `<button type="button" class="ghost" data-chv="retire"${c.down || currentProfile().active?.characters?.includes(c.id) ? ' disabled title="Not while they are in a game or waiting on a revival"' : ''}>Retire</button></div>` : '') +
    `</div>`;
}

export function wireCharacterViewer(el) {
  const det = el.querySelector('#chvDetail');
  const body = el.querySelector('#chvRows');
  const search = el.querySelector('#chvSearch');
  search.value = ui.query;
  if (!LIST().some((c) => c.id === ui.pick)) ui.pick = LIST()[0]?.id ?? null;

  const drawDetail = () => {
    const c = LIST().find((x) => x.id === ui.pick);
    if (!c) { det.innerHTML = `<p class="cd-empty">${ui.tab === 'graveyard' ? 'No one has fallen. May it stay that way.' : 'Tap a character below.'}</p>`; return; }
    det.innerHTML = detailHTML(c);
    det.querySelector('[data-chv="rename"]')?.addEventListener('click', () => {
      const name = window.prompt('Rename', c.name);
      if (!name || !name.trim()) return;
      c.name = name.replace(/\s+/g, ' ').trim().slice(0, 60);
      c.short = c.name;
      saveRoster(); drawDetail(); drawRows();
    });
    det.querySelector('[data-chv="retire"]')?.addEventListener('click', (ev) => {
      const b = ev.currentTarget;
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = `Retire ${c.short ?? c.name} for good?`; b.classList.add('danger'); return; }
      retire(getRoster(), c.id);
      saveRoster();
      toast(`${c.name} retires.`);
      ui.pick = LIST()[0]?.id ?? null;
      redrawAll();
    });
    const note = det.querySelector('#chvStageNote');
    showCharacter(det.querySelector('#chvStage'), c.model ?? null, (s) => {
      note.textContent = s === 'loading' ? 'Loading…' : s === 'none' ? 'No figure yet' : '';
    });
  };
  const drawRows = () => {
    const list = rows();
    const filtered = !!ui.query.trim() || Object.values(ui.min).some((v) => v != null);
    const all = LIST().length;
    el.querySelector('#chvCount').textContent = filtered ? `${list.length} of ${all} characters` : ui.tab === 'graveyard' ? `${all} fallen` : `${all} of ${ROSTER_MAX} on the roster`;
    el.querySelector('#chvClear').disabled = !filtered;
    el.querySelectorAll('#chvTable th[data-col]').forEach((th) => {
      const on = th.dataset.col === ui.sort;
      th.classList.toggle('on', on);
      // Name sorts A→Z first; grades best first ("descending").
      th.setAttribute('aria-sort', !on ? 'none' : (ui.sort === 'name') === (ui.dir === 1) ? 'ascending' : 'descending');
      th.querySelector('.chv-arrow').textContent = on ? (ui.dir === 1 ? (ui.sort === 'name' ? '▲' : '▼') : (ui.sort === 'name' ? '▼' : '▲')) : '';
    });
    el.querySelectorAll('#chvTable [data-min]').forEach((sel) => sel.classList.toggle('set', ui.min[sel.dataset.min] != null));
    body.innerHTML = list.length ? list.map((c) => `<tr data-id="${esc(c.id)}" class="${c.id === ui.pick ? 'picked' : ''}" tabindex="0">` +
      `<th scope="row">${esc(c.name)}${statusIcons(c)}</th><td class="${ui.sort === 'overall' ? 'on' : ''}">${gradeTag(powerLevel(c).rating)}</td>` +
      `${STATS.map((s) => `<td class="${ui.sort === s.id ? 'on' : ''}">${gradeTag(c.stats[s.id])}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${COLS.length}" class="chv-none">No characters match.</td></tr>`;
    body.querySelectorAll('tr[data-id]').forEach((tr) => {
      const pick = () => {
        if (ui.pick === tr.dataset.id) return;
        ui.pick = tr.dataset.id;
        body.querySelectorAll('tr[data-id]').forEach((x) => x.classList.toggle('picked', x === tr));
        drawDetail();
        det.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      tr.onclick = pick;
      tr.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
    });
  };
  el.querySelectorAll('#chvTable th[data-col]').forEach((th) => { th.onclick = () => {
    if (ui.sort === th.dataset.col) ui.dir = -ui.dir; else { ui.sort = th.dataset.col; ui.dir = 1; }
    drawRows();
  }; });
  el.querySelectorAll('#chvTable [data-min]').forEach((sel) => {
    sel.value = ui.min[sel.dataset.min] ?? '';
    sel.onchange = () => { ui.min[sel.dataset.min] = sel.value === '' ? null : Number(sel.value); drawRows(); };
  });
  el.querySelector('#chvClear').onclick = () => {
    ui.min = {}; ui.query = ''; search.value = '';
    el.querySelectorAll('#chvTable [data-min]').forEach((sel) => { sel.value = ''; });
    drawRows();
  };
  search.addEventListener('input', () => { ui.query = search.value; drawRows(); });
  el.querySelectorAll('#chvTabs [data-tab]').forEach((b) => { b.onclick = () => {
    ui.tab = b.dataset.tab;
    ui.pick = LIST()[0]?.id ?? null;
    el.querySelectorAll('#chvTabs [data-tab]').forEach((x) => x.classList.toggle('on', x === b));
    drawDetail();
    drawRows();
  }; });
  const redrawAll = () => {
    const r = getRoster();
    el.querySelector('#chvTabs [data-tab="roster"] small').textContent = `${r.characters.length}/${ROSTER_MAX}`;
    el.querySelector('#chvTabs [data-tab="graveyard"] small').textContent = r.graveyard.length;
    drawDetail(); drawRows();
  };
  el.querySelectorAll('[data-dev-add]').forEach((b) => b.addEventListener('click', () => {
    const c = generateSurvivor((Math.random() * 2 ** 32) >>> 0, Number(b.dataset.devAdd));
    const r = addToRoster(getRoster(), c);
    if (!r.ok) { toast(r.error); return; }
    saveRoster(); ui.pick = c.id; redrawAll();
  }));
  el.querySelector('[data-dev="heal"]')?.addEventListener('click', () => {
    for (const c of getRoster().characters) { delete c.injuries; delete c.demoralized; }
    saveRoster(); redrawAll();
  });
  drawDetail();
  drawRows();
}
