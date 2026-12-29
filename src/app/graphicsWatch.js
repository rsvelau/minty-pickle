// Watching for lost graphics, apart from the page and the board (used by app/graphicsLoss.js; tests/graphicsLoss.test.js).
export const WAIT = 6000;   // ms on screen before offering a reload

// show('waiting' | 'stuck' | null).
// While the page is in the background nothing is given back, so that time doesn't count.
export function watchGraphics({ canvas, doc, show, restore, wait = WAIT }) {
  let lost = false, timer = 0;
  const count = () => {
    clearTimeout(timer);
    if (lost && !doc.hidden) timer = setTimeout(() => show('stuck'), wait);
  };
  canvas.addEventListener('webglcontextlost', () => { lost = true; show('waiting'); count(); });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    clearTimeout(timer);
    try { restore(); show(null); } catch (e) { console.error(e); show('stuck'); }
  });
  doc.addEventListener('visibilitychange', count);
}
