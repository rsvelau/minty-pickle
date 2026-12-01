// Extras → Characters: every collectable investigator, to browse.
//
// Built for a long list: a table, one row per character (name, overall grade, a column per stat). Tap
// a column's heading to sort by it (again to flip the order); the row under the headings filters each
// column to a minimum grade ("B+": B or better), so you can ask for, say, everyone with Arcane A or
// better and Speed C or better; and a search box finds names. Tap a row and the panel above shows them
// in full: their figure turning on a stand (when they have a model) and a bar per stat.
// The data is game/cards/characters.js.
import { CHARACTERS, STATS, GRADES, GRADE_COLOURS, gradeValue, bestStats, powerLevel } from '../game/cards/characters.js';
import { showCharacter } from '../render/characterPreview.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const gradeTag = (g, cls = '') => `<span class="chv-grade ${cls}" style="--g:${GRADE_COLOURS[g] ?? '#777'}">${esc(g)}</span>`;

const ui = { pick: null, sort: 'name', dir: 1, query: '', min: {} };   // min: column -> lowest grade value shown

// The columns: name, overall, then each stat.
const COLS = [
  { id: 'name', label: 'Name', short: 'Name' },
  { id: 'overall', label: 'Power rating', short: 'Pwr' },
  ...STATS.map((s) => ({ id: s.id, label: s.label, short: s.label.slice(0, 3), icon: s.icon })),
];
const valueOf = (c, col) => (col === 'overall' ? powerLevel(c).score : gradeValue(c.stats[col]));
function rows() {
  const q = ui.query.trim().toLowerCase();
  const list = CHARACTERS.filter((c) => (!q || c.name.toLowerCase().includes(q))
    && Object.entries(ui.min).every(([col, v]) => v == null || (col === 'overall' ? gradeValue(powerLevel(c).rating) : valueOf(c, col)) >= v));
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (ui.sort === 'name') return list.sort((a, b) => ui.dir * byName(a, b));
  return list.sort((a, b) => ui.dir * (valueOf(b, ui.sort) - valueOf(a, ui.sort)) || powerLevel(b).score - powerLevel(a).score || byName(a, b));
}

export function characterViewerHTML() {
  return `<button class="screen-back" data-back>‹ Back</button><h2 class="screen-title">Characters</h2>` +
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
    `<p class="screen-note chv-legend">Grades, worst to best: ${GRADES.map((g) => gradeTag(g)).join(' ')}. Tap a heading to sort; the Min row keeps only those at that grade or better.</p>`;
}

function detailHTML(c) {
  const best = new Set(bestStats(c).map((s) => s.id));
  return `<div class="chv-stage" id="chvStage"><span class="chv-stage-note" id="chvStageNote"></span></div>` +
    `<div class="chv-info">` +
      `<div class="chv-head"><b class="chv-name">${esc(c.name)}</b>${gradeTag(powerLevel(c).rating, 'big')}</div>` +
      `<p class="chv-sub">Power ${esc(powerLevel(c).rating)} (${powerLevel(c).score} points) · Luck ${powerLevel(c).luck} a game · best at ${bestStats(c).map((s) => esc(s.label)).join(' & ')}</p>` +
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
  const body = el.querySelector('#chvRows');
  const search = el.querySelector('#chvSearch');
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
  const drawRows = () => {
    const list = rows();
    const filtered = !!ui.query.trim() || Object.values(ui.min).some((v) => v != null);
    el.querySelector('#chvCount').textContent = filtered ? `${list.length} of ${CHARACTERS.length} characters` : `${CHARACTERS.length} character${CHARACTERS.length === 1 ? '' : 's'}`;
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
      `<th scope="row">${esc(c.name)}</th><td class="${ui.sort === 'overall' ? 'on' : ''}">${gradeTag(powerLevel(c).rating)}</td>` +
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
  drawDetail();
  drawRows();
}
