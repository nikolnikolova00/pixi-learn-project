import './planes.css';
import {
  INITIAL_DELAY_MS,
  PLANES,
  RESULT_HOLD_MS,
  VIDEO_URL,
} from './shared/config';
import { PlaneRaceEngine, RaceSim } from './shared/race';
import { StatsMeter } from '../compare/shared/stats';
import { WebGLRace } from './webgl/WebGLRace';
import { PixiRace } from './pixi/PixiRace';

const root = document.querySelector<HTMLDivElement>('#planes');
if (!root) throw new Error('#planes element not found');

root.innerHTML = `
  <header class="compare-header">
    <h1>Plane Race — Raw WebGL1 vs PixiJS v8</h1>
    <p class="subtitle">5 самолета · 4 падат от мълнии · 1 стига финала · избери самолет и гледай</p>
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
    Един и същ план (движение, удар, падане) се изпълнява от двете версии. Фонът е видео (Mixkit #4059, dubassy),
    мълниите, дъждът, финалната линия и самолетите са рисувани в реално време.
  </p>
`;

const webglWrap = document.querySelector<HTMLDivElement>('#webgl-wrap')!;
const pixiWrap = document.querySelector<HTMLDivElement>('#pixi-wrap')!;
const webglStatsEl = document.querySelector<HTMLDivElement>('#webgl-stats')!;
const pixiStatsEl = document.querySelector<HTMLDivElement>('#pixi-stats')!;
const pickRow = document.querySelector<HTMLDivElement>('#pick-row')!;
const startBtn = document.querySelector<HTMLButtonElement>('#start-btn')!;
const autoBtn = document.querySelector<HTMLButtonElement>('#auto-btn')!;
const pickLabel = document.querySelector<HTMLElement>('#pick-label')!;
const winnerLabel = document.querySelector<HTMLElement>('#winner-label')!;
const resultLabel = document.querySelector<HTMLElement>('#result-label')!;
const scoreEl = document.querySelector<HTMLElement>('#score')!;

const video = document.createElement('video');
video.src = VIDEO_URL;
video.muted = true;
video.loop = true;
video.playsInline = true;
video.preload = 'auto';
video.play().catch(() => {});

const engine = new PlaneRaceEngine(4242);
const sim = new RaceSim();

const webglStats = new StatsMeter();
const pixiStats = new StatsMeter();

const webglRace = new WebGLRace();
const webglBanner = document.createElement('div');
webglBanner.className = 'race-banner';
webglBanner.textContent = 'PICK YOUR PLANE';
webglWrap.append(webglRace.canvas, webglBanner);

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

function setPick(index: number): void {
  activePick = index;
  pickButtons.forEach((btn, i) => btn.classList.toggle('active', i === activePick));
  pickLabel.textContent = PLANES[activePick].name;
}

function updateStatsDom(el: HTMLElement, stats: StatsMeter): void {
  el.querySelector('[data-k="fps"]')!.textContent = `${Math.round(stats.fps)}`;
  el.querySelector('[data-k="ms"]')!.textContent = `${stats.cpuMs.toFixed(2)} ms`;
  el.querySelector('[data-k="calls"]')!.textContent = `${stats.drawCalls}`;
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
  resultLabel.textContent = won ? 'YOU WIN!' : `YOU LOSE — ${winner.name}`;
  scoreEl.textContent = `${wins} / ${races}`;
  startBtn.disabled = false;
  startBtn.textContent = 'START RACE';
  setBanner(`WINNER: ${winner.name}`);

  scheduleNext(RESULT_HOLD_MS);
}

async function boot(): Promise<void> {
  await Promise.all([webglRace.init(), pixiRace.init(video)]);
  pixiWrap.appendChild(pixiRace.app.canvas);

  setPick(0);
  setBanner('PICK YOUR PLANE');
  renderAutoButton();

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

    const t0 = performance.now();
    webglRace.render(sim, activePick, video);
    webglStats.frame(dt, performance.now() - t0, webglRace.drawCalls);

    pixiRace.sync(sim, activePick);

    if (sim.phase === 'finished' && !roundSettled) {
      settleRace();
    }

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
