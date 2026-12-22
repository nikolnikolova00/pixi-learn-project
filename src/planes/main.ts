import './planes.css';
import {
  INITIAL_DELAY_MS,
  PLANE_COUNT,
  PLANES,
  RESULT_HOLD_MS,
  VIDEO_RAIN_URL,
  VIDEO_URL,
} from './shared/config';
import { PlaneRaceEngine, RaceSim } from './shared/race';
import { StatsMeter } from '../compare/shared/stats';
import { WebGLRace } from './webgl/WebGLRace';
import { PixiRace } from './pixi/PixiRace';

const root = document.querySelector<HTMLDivElement>('#planes');
if (!root) throw new Error('#planes element not found');
root.classList.add('compare-root');

root.innerHTML = `
  <nav class="game-switch">
    <a href="./compare.html">Mini Slot</a>
    <a href="./planes.html" class="active">Plane Race</a>
  </nav>

  <header class="compare-header">
    <h1>Plane Race — Raw WebGL1 vs PixiJS v8</h1>
    <p class="subtitle">5 самолета · 4 падат от мълнии · 1 стига финала · избери самолет и гледай</p>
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
        <div class="race-hud" id="race-hud">
          <div class="hud-group">
            <span class="hud-item">Самолети <b data-k="planes">5/5</b></span>
            <span class="hud-item">Мълнии <b data-k="strikes">0</b></span>
            <span class="hud-item">Рунд <b data-k="round">1</b></span>
          </div>
          <div class="hud-group">
            <span class="hud-item hud-coef">Коефициент <b data-k="coef">x1.00</b></span>
          </div>
        </div>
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
    <div class="pick-row" id="pick-row"></div>
    <button class="spin-btn" id="start-btn" type="button">START RACE</button>
    <button class="auto-btn on" id="auto-btn" type="button">AUTO: ON</button>
  </section>

  <section class="controls score-row">
    <div class="control"><span>Pick</span><b id="pick-label">Plane 1</b></div>
    <div class="control"><span>Winner</span><b id="winner-label">–</b></div>
    <div class="control"><span>Result</span><b id="result-label">–</b></div>
    <div class="control"><span>Wins / Races</span><b id="score">0 / 0</b></div>
  </section>

  <p class="note">
    Един и същ план (движение, удар, падане) се изпълнява от двете версии. Фонът е видео с буря (Mixkit #20749)
    и видео с дъжд, добавено с additive blending (Mixkit #28087, Grey_Coast_Media); мълниите, дъждът, финалната линия
    и самолетите са рисувани в реално време.
  </p>
`;

const webglView = document.querySelector<HTMLDivElement>('#webgl-view')!;
const pixiView = document.querySelector<HTMLDivElement>('#pixi-view')!;
const statsEl = document.querySelector<HTMLDivElement>('#stats')!;
const techBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.tech-btn'));
const pickRow = document.querySelector<HTMLDivElement>('#pick-row')!;
const startBtn = document.querySelector<HTMLButtonElement>('#start-btn')!;
const autoBtn = document.querySelector<HTMLButtonElement>('#auto-btn')!;
const pickLabel = document.querySelector<HTMLElement>('#pick-label')!;
const winnerLabel = document.querySelector<HTMLElement>('#winner-label')!;
const resultLabel = document.querySelector<HTMLElement>('#result-label')!;
const scoreEl = document.querySelector<HTMLElement>('#score')!;
const fullscreenBtn = document.querySelector<HTMLButtonElement>('#fullscreen-btn')!;
const canvasWrap = document.querySelector<HTMLDivElement>('.canvas-wrap')!;
const hudEls = {
  planes: document.querySelector<HTMLElement>('[data-k="planes"]')!,
  strikes: document.querySelector<HTMLElement>('[data-k="strikes"]')!,
  round: document.querySelector<HTMLElement>('[data-k="round"]')!,
  coef: document.querySelector<HTMLElement>('[data-k="coef"]')!,
};

function createBgVideo(src: string): HTMLVideoElement {
  const el = document.createElement('video');
  el.src = src;
  el.muted = true;
  el.loop = true;
  el.playsInline = true;
  el.preload = 'auto';
  el.play().catch(() => {});
  return el;
}

const video = createBgVideo(VIDEO_URL);
const rainVideo = createBgVideo(VIDEO_RAIN_URL);

const engine = new PlaneRaceEngine(4242);
const sim = new RaceSim();

const webglStats = new StatsMeter();
const pixiStats = new StatsMeter();

const webglRace = new WebGLRace();
const webglBanner = document.createElement('div');
webglBanner.className = 'race-banner';
webglBanner.textContent = 'PICK YOUR PLANE';
webglView.append(webglRace.canvas, webglBanner);

const pixiRace = new PixiRace(pixiStats);

const pickButtons: HTMLButtonElement[] = PLANES.map((plane) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pick-btn';
  btn.textContent = `${plane.index + 1}`;
  btn.style.setProperty('--c', plane.colorCss);
  btn.addEventListener('click', () => setPick(plane.index));
  pickRow.appendChild(btn);
  return btn;
});

let activePick = 0;
let roundPick = 0;
let autoplay = true;
let roundSettled = true;
let wins = 0;
let races = 0;
let nextTimer = 0;
let tech: 'webgl' | 'pixi' = 'webgl';
let currentRound = 1;
let hudCache = '';

function updateHud(): void {
  const alive = sim.planes.filter((p) => p.state === 'flying' || p.state === 'finished').length;
  const strikes = sim.planes.filter((p) => p.struck).length;
  const pickIndex = sim.phase === 'idle' ? activePick : roundPick;
  const picked = sim.planes[pickIndex];
  const coef = `x${(1 + picked.progress * (PLANE_COUNT - 1)).toFixed(2)}`;

  const key = `${alive}|${strikes}|${currentRound}|${coef}`;
  if (key === hudCache) return;
  hudCache = key;

  hudEls.planes.textContent = `${alive}/${PLANE_COUNT}`;
  hudEls.strikes.textContent = `${strikes}`;
  hudEls.round.textContent = `${currentRound}`;
  hudEls.coef.textContent = coef;
}

function setPick(index: number): void {
  activePick = index;
  pickButtons.forEach((btn, i) => btn.classList.toggle('active', i === activePick));
  pickLabel.textContent = PLANES[activePick].name;
}

function setTech(next: 'webgl' | 'pixi'): void {
  tech = next;
  webglView.classList.toggle('active', tech === 'webgl');
  pixiView.classList.toggle('active', tech === 'pixi');
  techBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.tech === tech));
  pixiRace.setActive(tech === 'pixi');
  updateStatsDom();
}

function updateStatsDom(): void {
  const stats = tech === 'webgl' ? webglStats : pixiStats;
  statsEl.querySelector('[data-k="tech"]')!.textContent = tech === 'webgl' ? 'Raw WebGL1' : 'PixiJS v8';
  statsEl.querySelector('[data-k="fps"]')!.textContent = `${Math.round(stats.fps)}`;
  statsEl.querySelector('[data-k="ms"]')!.textContent = `${stats.cpuMs.toFixed(2)} ms`;
  statsEl.querySelector('[data-k="calls"]')!.textContent = `${stats.drawCalls}`;
}

function setBanner(text: string): void {
  webglBanner.textContent = text;
  pixiRace.setBanner(text);
}

function renderAutoButton(): void {
  autoBtn.textContent = autoplay ? 'AUTO: ON' : 'AUTO: OFF';
  autoBtn.classList.toggle('on', autoplay);
}

function scheduleNext(delay: number): void {
  window.clearTimeout(nextTimer);
  if (!autoplay) return;
  nextTimer = window.setTimeout(() => startRace(), delay);
}

function startRace(): void {
  window.clearTimeout(nextTimer);
  if (sim.phase === 'racing') return;

  roundPick = activePick;
  roundSettled = false;
  currentRound = races + 1;

  startBtn.disabled = true;
  startBtn.textContent = 'RACING…';
  winnerLabel.textContent = '–';
  resultLabel.textContent = '–';
  setBanner('');

  sim.start(engine.startRace());
}

function settleRace(): void {
  roundSettled = true;
  races++;

  const winner = PLANES[sim.winnerIndex];
  const won = roundPick === sim.winnerIndex;
  if (won) wins++;

  winnerLabel.textContent = winner.name;
  resultLabel.textContent = won ? `YOU WIN! x${PLANE_COUNT.toFixed(2)}` : `YOU LOSE — ${winner.name}`;
  scoreEl.textContent = `${wins} / ${races}`;
  startBtn.disabled = false;
  startBtn.textContent = 'START RACE';
  setBanner(`WINNER: ${winner.name}`);

  scheduleNext(RESULT_HOLD_MS);
}

async function boot(): Promise<void> {
  await Promise.all([webglRace.init(), pixiRace.init(video, rainVideo)]);
  pixiView.appendChild(pixiRace.app.canvas);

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
    if (width > 0) webglRace.resize(width);
  });
  resizeObserver.observe(canvasWrap);

  setPick(0);
  setBanner('PICK YOUR PLANE');
  renderAutoButton();
  updateHud();

  startBtn.addEventListener('click', () => startRace());

  autoBtn.addEventListener('click', () => {
    autoplay = !autoplay;
    renderAutoButton();

    if (autoplay) {
      if (sim.phase === 'racing') return;
      if (sim.phase === 'finished' && roundSettled) {
        scheduleNext(RESULT_HOLD_MS);
      } else {
        startRace();
      }
    } else {
      window.clearTimeout(nextTimer);
    }
  });

  sim.setLineup();
  scheduleNext(INITIAL_DELAY_MS);

  let last = performance.now();

  const frame = (now: number) => {
    const dt = Math.min(now - last, 100);
    last = now;

    sim.update(dt);

    if (tech === 'webgl') {
      const t0 = performance.now();
      webglRace.render(sim, activePick, video, rainVideo);
      webglStats.frame(dt, performance.now() - t0, webglRace.drawCalls);
    }

    if (tech === 'pixi') {
      pixiRace.sync(sim, activePick);
    }

    if (sim.phase === 'finished' && !roundSettled) {
      settleRace();
    }

    updateHud();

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
