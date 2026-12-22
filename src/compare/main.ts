import './compare.css';
import { RESULT_HOLD_MS } from './shared/config';
import { mulberry32 } from './shared/rng';
import { randomGrid, SlotEngine } from './shared/engine';
import { StatsMeter } from './shared/stats';
import { WebGLSlot } from './webgl/WebGLSlot';
import { PixiSlot } from './pixi/PixiSlot';

const root = document.querySelector<HTMLDivElement>('#compare');
if (!root) throw new Error('#compare element not found');
root.classList.add('compare-root');

root.innerHTML = `
  <nav class="game-switch">
    <a href="./compare.html" class="active">Mini Slot</a>
    <a href="./planes.html">Plane Race</a>
  </nav>

  <header class="compare-header">
    <h1>Mini Slot — Raw WebGL1 vs PixiJS v8</h1>
    <p class="subtitle">5×3 барабана · 1 печеливша линия (среден ред) · autoplay · един и същ резултат за двете версии</p>
  </header>

  <section class="stage">
    <div class="tech-switch">
      <button class="tech-btn active" data-tech="webgl" type="button">Raw WebGL1</button>
      <button class="tech-btn" data-tech="pixi" type="button">PixiJS v8</button>
      <button class="fullscreen-btn" id="fullscreen-btn" type="button">⛶ Fullscreen</button>
    </div>
    <div class="canvas-area">
      <div class="canvas-wrap">
        <div class="renderer-view active" id="webgl-view"></div>
        <div class="renderer-view" id="pixi-view"></div>
      </div>
    </div>
    <div class="stats" id="stats">
      <span>Renderer <b data-k="tech">Raw WebGL1</b></span>
      <span>FPS <b data-k="fps">–</b></span>
      <span>CPU <b data-k="ms">–</b></span>
      <span>Draw calls <b data-k="calls">–</b></span>
    </div>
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

const webglView = document.querySelector<HTMLDivElement>('#webgl-view')!;
const pixiView = document.querySelector<HTMLDivElement>('#pixi-view')!;
const statsEl = document.querySelector<HTMLDivElement>('#stats')!;
const techBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.tech-btn'));
const balanceEl = document.querySelector<HTMLElement>('#balance')!;
const betEl = document.querySelector<HTMLElement>('#bet')!;
const winEl = document.querySelector<HTMLElement>('#win')!;
const spinBtn = document.querySelector<HTMLButtonElement>('#spin-btn')!;
const autoBtn = document.querySelector<HTMLButtonElement>('#auto-btn')!;
const fullscreenBtn = document.querySelector<HTMLButtonElement>('#fullscreen-btn')!;
const canvasWrap = document.querySelector<HTMLDivElement>('.canvas-wrap')!;

const engine = new SlotEngine(12345);
const initialGrid = randomGrid(mulberry32(7));

const webglStats = new StatsMeter();
const pixiStats = new StatsMeter();

const webglSlot = new WebGLSlot();
const webglWin = document.createElement('div');
webglWin.className = 'win-banner';
webglView.append(webglSlot.canvas, webglWin);

const pixiSlot = new PixiSlot(pixiStats);

let tech: 'webgl' | 'pixi' = 'webgl';

function setTech(next: 'webgl' | 'pixi'): void {
  tech = next;
  webglView.classList.toggle('active', tech === 'webgl');
  pixiView.classList.toggle('active', tech === 'pixi');
  techBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.tech === tech));
  updateStatsDom();
}

function updateStatsDom(): void {
  const stats = tech === 'webgl' ? webglStats : pixiStats;
  statsEl.querySelector('[data-k="tech"]')!.textContent = tech === 'webgl' ? 'Raw WebGL1' : 'PixiJS v8';
  statsEl.querySelector('[data-k="fps"]')!.textContent = `${Math.round(stats.fps)}`;
  statsEl.querySelector('[data-k="ms"]')!.textContent = `${stats.cpuMs.toFixed(2)} ms`;
  statsEl.querySelector('[data-k="calls"]')!.textContent = `${stats.drawCalls}`;
}

function updateHud(): void {
  balanceEl.textContent = `${engine.balance}`;
  betEl.textContent = `${engine.bet}`;
}

async function boot(): Promise<void> {
  await Promise.all([webglSlot.init(initialGrid), pixiSlot.init(initialGrid)]);
  pixiView.appendChild(pixiSlot.app.canvas);

  techBtns.forEach((btn) => {
    btn.addEventListener('click', () => setTech(btn.dataset.tech === 'pixi' ? 'pixi' : 'webgl'));
  });
  setTech(tech);

  const syncFullscreen = () => {
    const on =
      !!document.fullscreenElement || document.documentElement.classList.contains('pseudo-fullscreen');
    document.documentElement.classList.toggle('is-fullscreen', on);
    fullscreenBtn.textContent = on ? '✕ Exit fullscreen' : '⛶ Fullscreen';
  };
  fullscreenBtn.addEventListener('click', () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (document.documentElement.classList.contains('pseudo-fullscreen')) {
      document.documentElement.classList.remove('pseudo-fullscreen');
      syncFullscreen();
      return;
    }
    document.documentElement.requestFullscreen().catch(() => {
      document.documentElement.classList.add('pseudo-fullscreen');
      syncFullscreen();
    });
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && document.documentElement.classList.contains('pseudo-fullscreen')) {
      document.documentElement.classList.remove('pseudo-fullscreen');
      syncFullscreen();
    }
  });

  const resizeObserver = new ResizeObserver((entries) => {
    const width = entries[0]?.contentRect.width ?? 0;
    if (width > 0) webglSlot.resize(width);
  });
  resizeObserver.observe(canvasWrap);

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

    if (tech === 'webgl') {
      const t0 = performance.now();
      webglSlot.render();
      webglStats.frame(dt, performance.now() - t0, webglSlot.drawCalls);
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);

  window.setInterval(() => {
    updateStatsDom();
  }, 300);
}

boot().catch((err: unknown) => {
  console.error(err);
  root.innerHTML = `<pre class="fatal">${String(err)}</pre>`;
});
