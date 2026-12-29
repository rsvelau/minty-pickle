// When the phone takes the board's graphics away (the browser's "context lost": usually out of memory, or another app
// wanted them). The menus stay up but the board goes black, so: say so, draw it again as soon as the graphics come
// back, on Low from then on, and offer a reload if they don't. (three.js sends its models and textures again by itself;
// what it can't make again is whatever was drawn on the graphics chip: the hero props' reflections, the shadows.)
// The loss is also reported: app/errorReport.js.
import { renderer, applyQuality, lowForNow, markShadows, qualityName, scene, wake } from '../render/scene.js';
import { redrawHeroEnv } from '../render/heroProps.js';
import { toast } from './files.js';
import { watchGraphics } from './graphicsWatch.js';

export function init() {
  const box = document.createElement('div');
  box.id = 'gfxLost';
  box.hidden = true;
  box.setAttribute('role', 'status');
  box.innerHTML = '<p></p><button type="button">Reload the game</button>';
  const text = box.querySelector('p'), button = box.querySelector('button');
  button.addEventListener('click', () => { lowForNow(true); location.reload(); });   // (leaving the page saves the night: gameShell.js)
  document.body.appendChild(box);
  watchGraphics({
    canvas: renderer.domElement,   // (three's own listeners were added first, so it's ready to draw when restore runs)
    doc: document,
    show: (state) => {
      box.hidden = !state;
      button.hidden = state !== 'stuck';
      text.textContent = state === 'stuck' ? "The graphics haven't come back." : 'Restoring graphics…';
    },
    restore: () => {
      redrawHeroEnv(renderer, scene);
      const lowered = qualityName !== 'low';
      if (lowered) { lowForNow(true); applyQuality('low'); }
      markShadows();
      wake();
      if (lowered) toast('Graphics restored, on Low quality for now.');
    },
  });
}
