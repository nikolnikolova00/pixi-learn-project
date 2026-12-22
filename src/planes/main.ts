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
    </div>
    <div class="canvas-wrap">
      <div class="renderer-view active" id="webgl-view"></div>
      <div class="renderer-view" id="pixi-view"></div>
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
    Един и същ план (движение, удар, падане) се изпълнява от двете версии. Фонът е видео (Mixkit #4059, dubassy),
    мълниите, дъждът, финалната линия и самолетите са рисувани в реално време.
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
  pixiView.appendChild(pixiRace.app.canvas);

  techBtns.forEach((btn) => {
    btn.addEventListener('click', () => setTech(btn.dataset.tech === 'pixi' ? 'pixi' : 'webgl'));
  });
  setTech(tech);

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

    if (tech === 'webgl') {
      const t0 = performance.now();
      webglRace.render(sim, activePick, video);
      webglStats.frame(dt, performance.now() - t0, webglRace.drawCalls);
    }

    if (tech === 'pixi') {
      pixiRace.sync(sim, activePick);
    }

    if (sim.phase === 'finished' && !roundSettled) {
      settleRace();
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
