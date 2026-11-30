// Extras → Characters: every collectable investigator, to browse.
//
// Built for a long list: a search box, sorting (by name, by overall grade, or by any one stat), and a
// grid of small tiles (name, overall grade, their stats as letters). Tap a tile and the panel above
// shows them in full: their figure turning on a stand (when they have a model) and a bar per stat.
// The data is game/cards/characters.js.
import { CHARACTERS, STATS, GRADES, GRADE_COLOURS, gradeValue, overallGrade, overallValue, bestStats } from '../game/cards/characters.js';
import { showCharacter } from '../render/characterPreview.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const gradeTag = (g, cls = '') => `<span class="chv-grade ${cls}" style="--g:${GRADE_COLOURS[g] ?? '#777'}">${esc(g)}</span>`;

const ui = { pick: null, sort: 'name', query: '' };

const SORTS = [
  { id: 'name', label: 'Name' },
  { id: 'overall', label: 'Overall grade' },
  ...STATS.map((s) => ({ id: s.id, label: s.label })),
];
function sorted(list) {
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (ui.sort === 'name') return [...list].sort(byName);
  if (ui.sort === 'overall') return [...list].sort((a, b) => overallValue(b) - overallValue(a) || byName(a, b));
  return [...list].sort((a, b) => gradeValue(b.stats[ui.sort]) - gradeValue(a.stats[ui.sort]) || overallValue(b) - overallValue(a) || byName(a, b));
}

export function characterViewerHTML() {
  return `<button class="screen-back" data-back>‹ Back</button><h2 class="screen-title">Characters</h2>` +
    `<div class="chv-detail" id="chvDetail"></div>` +
    `<div class="chv-tools">` +
      `<input type="search" id="chvSearch" class="screen-select chv-search" placeholder="Search" autocomplete="off" />` +
      `<select id="chvSort" class="screen-select chv-sort" aria-label="Sort by">${SORTS.map((s) => `<option value="${s.id}">${s.id === 'name' || s.id === 'overall' ? '' : 'Best at '}${esc(s.label)}</option>`).join('')}</select>` +
    `</div>` +
    `<p class="screen-note chv-count" id="chvCount"></p>` +
    `<div class="chv-grid" id="chvGrid"></div>` +
    `<p class="screen-note chv-legend">Grades, worst to best: ${GRADES.map((g) => gradeTag(g)).join(' ')}</p>`;
}

function detailHTML(c) {
  const best = new Set(bestStats(c).map((s) => s.id));
  return `<div class="chv-stage" id="chvStage"><span class="chv-stage-note" id="chvStageNote"></span></div>` +
    `<div class="chv-info">` +
      `<div class="chv-head"><b class="chv-name">${esc(c.name)}</b>${gradeTag(overallGrade(c), 'big')}</div>` +
      `<p class="chv-sub">Overall ${esc(overallGrade(c))} · best at ${bestStats(c).map((s) => esc(s.label)).join(' & ')}</p>` +
      `<ul class="chv-stats">${STATS.map((s) => {
        const g = c.stats[s.id];
        const w = ((gradeValue(g) + 1) / GRADES.length) * 100;
        return `<li class="${best.has(s.id) ? 'best' : ''}"><span class="chv-stat">${s.icon} ${esc(s.label)}</span>` +
          `<span class="chv-bar"><i style="width:${w}%;--g:${GRADE_COLOURS[g]}"></i></span>${gradeTag(g)}</li>`;
      }).join('')}</ul>` +
    `</div>`;
}

export function wireCharacterViewer(el) {
  const det = el.querySelector('#chvDetail');
  const grid = el.querySelector('#chvGrid');
  const search = el.querySelector('#chvSearch');
  const sort = el.querySelector('#chvSort');
  sort.value = ui.sort;
  search.value = ui.query;
  if (!CHARACTERS.some((c) => c.id === ui.pick)) ui.pick = CHARACTERS[0]?.id ?? null;

  const drawDetail = () => {
    const c = CHARACTERS.find((x) => x.id === ui.pick);
    if (!c) { det.innerHTML = '<p class="cd-empty">Tap a character below.</p>'; return; }
    det.innerHTML = detailHTML(c);
    const note = det.querySelector('#chvStageNote');
    showCharacter(det.querySelector('#chvStage'), c.model ?? null, (s) => {
      note.textContent = s === 'loading' ? 'Loading…' : s === 'none' ? 'No figure yet' : '';
    });
  };
  const drawGrid = () => {
    const q = ui.query.trim().toLowerCase();
    const list = sorted(CHARACTERS.filter((c) => !q || c.name.toLowerCase().includes(q)));
    el.querySelector('#chvCount').textContent = q ? `${list.length} of ${CHARACTERS.length}` : `${CHARACTERS.length} character${CHARACTERS.length === 1 ? '' : 's'}`;
    grid.innerHTML = list.length ? list.map((c) => `<button type="button" class="chv-tile${c.id === ui.pick ? ' picked' : ''}" data-id="${esc(c.id)}">` +
      `<span class="chv-tile-head"><b>${esc(c.name)}</b>${gradeTag(overallGrade(c))}</span>` +
      `<span class="chv-mini">${STATS.map((s) => `<span title="${esc(s.label)}" class="${ui.sort === s.id ? 'on' : ''}"><small>${s.icon}</small>${gradeTag(c.stats[s.id], 'mini')}</span>`).join('')}</span>` +
      `</button>`).join('') : '<p class="screen-note">Nobody by that name.</p>';
    grid.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => {
      if (ui.pick === b.dataset.id) return;
      ui.pick = b.dataset.id;
      grid.querySelectorAll('[data-id]').forEach((x) => x.classList.toggle('picked', x === b));
      drawDetail();
      det.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }; });
  };
  search.addEventListener('input', () => { ui.query = search.value; drawGrid(); });
  sort.addEventListener('change', () => { ui.sort = sort.value; drawGrid(); });
  drawDetail();
  drawGrid();
}
