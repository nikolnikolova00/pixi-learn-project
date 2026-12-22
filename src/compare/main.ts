import './compare.css';
import { RESULT_HOLD_MS } from './shared/config';
import { mulberry32 } from './shared/rng';
import { randomGrid, SlotEngine } from './shared/engine';
import { StatsMeter } from './shared/stats';
import { WebGLSlot } from './webgl/WebGLSlot';
import { PixiSlot } from './pixi/PixiSlot';

const root = document.querySelector<HTMLDivElement>('#compare');
if (!root) throw new Error('#compare element not found');

root.innerHTML = `
  <header class="compare-header">
    <h1>Mini Slot — Raw WebGL1 vs PixiJS v8</h1>
    <p class="subtitle">5×3 барабана · 1 печеливша линия (среден ред) · autoplay · един и същ резултат за двете версии</p>
  </header>

  <section class="panels">
    <article class="panel">
      <h2 class="panel-title">Raw WebGL1 <span class="badge">getContext('webgl')</span></h2>
      <div class="canvas-wrap" id="webgl-wrap"></div>
      <div class="stats" id="webgl-stats">
        <span>FPS <b data-k="fps">–</b></span>
        <span>CPU <b data-k="ms">–</b></span>
        <span>Draw calls <b data-k="calls">–</b></span>
      </div>
    </article>

    <article class="panel">
      <h2 class="panel-title">PixiJS v8 <span class="badge">WebGL2 renderer</span></h2>
      <div class="canvas-wrap" id="pixi-wrap"></div>
      <div class="stats" id="pixi-stats">
        <span>FPS <b data-k="fps">–</b></span>
        <span>CPU <b data-k="ms">–</b></span>
        <span>Draw calls <b data-k="calls">–</b></span>
      </div>
    </article>
  </section>

  <section class="controls">
    <div class="control"><span>Баланс</span><b id="balance">0</b></div>
    <div class="control"><span>Залог</span><b id="bet">0</b></div>
    <div class="control"><span>Печалба</span><b id="win">0</b></div>
    <button class="spin-btn" id="spin-btn" type="button">SPIN</button>
    <button class="auto-btn on" id="auto-btn" type="button">AUTO: ON</button>
  </section>

  <p class="note">
    Paytable (× залог): eggHead ×20 · flowerTop ×15 · helmlok ×10 · skully ×5 — печалба при 3, 4 или 5 еднакви символа
    отляво надясно на средния ред (×1 / ×3 / ×10). При недостигащ баланс се зарежда автоматично (демо).
  </p>
`;

const webglWrap = document.querySelector<HTMLDivElement>('#webgl-wrap')!;
const pixiWrap = document.querySelector<HTMLDivElement>('#pixi-wrap')!;
const webglStatsEl = document.querySelector<HTMLDivElement>('#webgl-stats')!;
const pixiStatsEl = document.querySelector<HTMLDivElement>('#pixi-stats')!;
const balanceEl = document.querySelector<HTMLElement>('#balance')!;
const betEl = document.querySelector<HTMLElement>('#bet')!;
const winEl = document.querySelector<HTMLElement>('#win')!;
const spinBtn = document.querySelector<HTMLButtonElement>('#spin-btn')!;
const autoBtn = document.querySelector<HTMLButtonElement>('#auto-btn')!;

const engine = new SlotEngine(12345);
const initialGrid = randomGrid(mulberry32(7));

const webglStats = new StatsMeter();
const pixiStats = new StatsMeter();

const webglSlot = new WebGLSlot();
const webglWin = document.createElement('div');
webglWin.className = 'win-banner';
webglWrap.append(webglSlot.canvas, webglWin);

const pixiSlot = new PixiSlot(pixiStats);

function updateStatsDom(el: HTMLElement, stats: StatsMeter): void {
  el.querySelector('[data-k="fps"]')!.textContent = `${Math.round(stats.fps)}`;
  el.querySelector('[data-k="ms"]')!.textContent = `${stats.cpuMs.toFixed(2)} ms`;
  el.querySelector('[data-k="calls"]')!.textContent = `${stats.drawCalls}`;
}

function updateHud(): void {
  balanceEl.textContent = `${engine.balance}`;
  betEl.textContent = `${engine.bet}`;
}

async function boot(): Promise<void> {
  await Promise.all([webglSlot.init(initialGrid), pixiSlot.init(initialGrid)]);
  pixiWrap.appendChild(pixiSlot.app.canvas);

  updateHud();

  let spinning = false;
  let autoplay = true;
  let autoTimer = 0;
  let spinsDone = 0;

  const renderAutoButton = () => {
    autoBtn.textContent = autoplay ? 'AUTO: ON' : 'AUTO: OFF';
    autoBtn.classList.toggle('on', autoplay);
  };

  const scheduleNextSpin = () => {
    if (!autoplay) return;
    window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(() => startSpin(), RESULT_HOLD_MS);
  };

  const startSpin = () => {
    window.clearTimeout(autoTimer);
    if (spinning) return;

    if (!engine.canSpin) {
      engine.refill();
    }

    spinning = true;
    spinsDone = 0;
    spinBtn.disabled = true;
    spinBtn.textContent = 'SPINNING…';
    winEl.textContent = '0';
    webglWin.textContent = '';

    const result = engine.spin();
    updateHud();

    const onSlotDone = () => {
      spinsDone++;
      if (spinsDone < 2) return;

      spinning = false;
      winEl.textContent = `${result.winAmount}`;
      webglWin.textContent = result.winAmount > 0 ? `WIN +${result.winAmount}` : '';
      spinBtn.disabled = false;
      spinBtn.textContent = 'SPIN';
      scheduleNextSpin();
    };

    webglSlot.startSpin(result, onSlotDone);
    pixiSlot.startSpin(result, onSlotDone);
  };

  spinBtn.addEventListener('click', () => {
    if (!spinning) startSpin();
  });

  autoBtn.addEventListener('click', () => {
    autoplay = !autoplay;
    renderAutoButton();

    if (autoplay) {
      if (!spinning) startSpin();
    } else {
      window.clearTimeout(autoTimer);
    }
  });

  renderAutoButton();
  startSpin();

  let last = performance.now();

  const frame = (now: number) => {
    const dt = Math.min(now - last, 100);
    last = now;

    webglSlot.update(dt);

    const t0 = performance.now();
    webglSlot.render();
    webglStats.frame(dt, performance.now() - t0, webglSlot.drawCalls);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);

  window.setInterval(() => {
    updateStatsDom(webglStatsEl, webglStats);
    updateStatsDom(pixiStatsEl, pixiStats);
  }, 300);
}

boot().catch((err: unknown) => {
  console.error(err);
  root.innerHTML = `<pre class="fatal">${String(err)}</pre>`;
});
