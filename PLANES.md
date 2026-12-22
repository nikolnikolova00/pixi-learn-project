# Plane Race: Raw WebGL1 vs PixiJS v8

Втори сравнителен проект в същото Vite приложение: **самолетно състезание** с видео фон на буря над морето, 5 самолета, 4 падат от мълнии и 1 стига финала.

- **ляво** — суров WebGL1 (`canvas.getContext('webgl')`, GLSL ES 1.00, ръчни шейдъри, текстури, blending, draw call на всеки quad);
- **дясно** — PixiJS v8 (`Application`, `Assets`, `VideoSource`, `Sprite`, `Container`, `Graphics`, `Text`, `Ticker`), рендерира през **WebGL2** (`preference: 'webgl'`).

Двете версии изпълняват **един и същ план** (кой самолет печели, кога и къде пада всеки губещ, зигзагът на мълнията) и визуално съвпадат кадър по кадър.

## Как се пуска

```powershell
pnpm dev
# отвори http://localhost:5173/planes.html
```

Или production build:

```powershell
pnpm build
pnpm preview
# http://localhost:4173/planes.html
```

`planes.html` е отделен Vite entry (добавен в `vite.config.ts`). Слот сравнението остава на `/compare.html`.

## Правила и контроли

- 5 самолета в 5 коридора (Plane 1–5, цветове `#ff5a5f`, `#3fa9f5`, `#ffcc00`, `#2ecc71`, `#b06cff`).
- Избираш самолет с кръглите бутони **1–5** (може да сменяш избора по всяко време; при старт изборът се „снима“ за рунда).
- **START RACE** — пуска рунд веднага. **AUTO: ON/OFF** (по подразбиране ON) — след `RESULT_HOLD_MS` (2.2 s) автоматично пуска следващия рунд.
- По време на рунда (6.5 s) 4 самолета са ударени от мълния на случаен момент (26–78% от трасето) и падат с гравитация + ротация + fade; победителят стига финалната линия и спира след нея.
- Накрая: банер `WINNER: Plane N` (в двете версии), `YOU WIN!` или `YOU LOSE — Plane N`, брояч `Wins / Races`.

## Файлове

| Файл | Роля |
| --- | --- |
| `planes.html` | Vite entry |
| `src/planes/main.ts` | DOM, избор на самолет, AUTO логика, общ rAF цикъл, статистики, видео елемент |
| `src/planes/planes.css` | layout (преизползва `compare.css`), pick бутони, DOM банер |
| `src/planes/shared/config.ts` | всички константи: геометрия, тайминги, цветове, `PLANES` |
| `src/planes/shared/race.ts` | `PlaneRaceEngine` (seeded план) + `RaceSim` (едно общо състояние за двете версии) |
| `src/planes/shared/canvases.ts` | 2D canvas → текстура за финалната линия (шахмат) и дъждовната капка |
| `src/planes/webgl/WebGLRace.ts` | Raw WebGL1 рендерер |
| `src/planes/pixi/PixiRace.ts` | PixiJS v8 рендерер |

Преизползват се `src/compare/webgl/glUtils.ts`, `src/compare/shared/rng.ts` (`mulberry32`), `src/compare/shared/stats.ts` (`StatsMeter`) и `src/compare/compare.css`.

## Обща логика (`shared/`)

- `PlaneRaceEngine(seed).startRace()` връща `RacePlan`: `winnerIndex` + за всеки самолет `speedFactor` (губещите 0.86–1.06), `strikeProgress` (0.26–0.78), `fallDir` (±1), `bobPhase/bobAmp`, `boltSeed`.
- `RaceSim` е **едно** състояние, което `main.ts` обновява веднъж на rAF кадър (`sim.update(dt)`):
  - фази `'idle' | 'racing' | 'finished'`;
  - победителят: `x = START_X + base * TRACK_LEN` (bob + лека ротация), накрая `FINISH_STOP_X`;
  - губещите: летят до `strikeProgress`, после `strike()` ражда мълния (8 сегмента зигзаг, `STRIKE_BOLT_MS = 240 ms`) и `flash = 1` (`FLASH_MS = 420 ms`); падането е `y += 520 * t²`, ротация `±(0.15 + t*4.5)`, fade след `t > 0.6` (`FALL_DURATION = 1400 ms`);
  - дъжд: 40 капки с детерминирани позиции/скорости, позиция по `sim.time` (`rainStreakCenter`).
- WebGL версията рендерира директно в rAF цикъла; Pixi версията само получава `sync(sim, activePick)` и рисува в собствения си ticker. Затова двете никога не се разминават.

## Raw WebGL1 (`webgl/WebGLRace.ts`)

- Един шейдър за всичко: vertex-ът прави ротация и проекция в clip space (`u_center`, `u_size`, `u_rot`, `u_resolution`), fragment-ът смесва бяло/текстура по `u_use_tex` и умножава по `u_color`.
- **Видео фон:** `texImage2D(..., video)` всеки кадър, когато `video.readyState >= 2`; 1280×720 е NPOT → `CLAMP_TO_EDGE` + `LINEAR` (WebGL1 изискване). Докато видеото не е готово — `gl.clearColor(BG_FALLBACK)`.
- Ред на рисуване: видео (1) → затъмняващ слой (1) → шахматна финална линия (1, текстура от 2D canvas) → самолети (до 5, SVG текстури) → дъжд (40 отделни quad-а) → мълнии (2 quad-а на сегмент: glow + core) → светкавица (1) → pick стрелки (2).
- **Draw calls на кадър:** ~50 в idle (1 видео + 1 dim + 1 финал + 5 самолета + 40 дъжд + 2 pick), 44–51 по време на рунд (падащите самолети намаляват, мълниите добавят), до ~67 при активна мълния (16 quad-а за 8 сегмента). Без batching — всяко `drawArrays` е отделен draw call.
- Текст няма → банерът е HTML overlay `div.race-banner` (със `cqw` шрифт, за да следва мащаба на canvas-а).
- Ръчно: DPR (`960×540 * dpr`), `enable(BLEND)` + `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)`.

## PixiJS v8 (`pixi/PixiRace.ts`)

- `await app.init({ width: 960, height: 540, background: BG_FALLBACK, antialias, resolution, autoDensity, preference: 'webgl' })`.
- **Видео фон:** `new VideoSource({ resource: video, autoPlay, loop, muted, playsinline, preload, autoLoad })` → `new Texture({ source })` → `Sprite`. Същият `<video>` елемент се ползва и от WebGL версията; `bg.visible` се включва при `readyState >= 2`.
- Самолети: `Assets.load<Texture>(url)` за 5-те SVG-та → `Sprite` с `anchor 0.5`.
- Шахмат и дъжд: `CanvasSource` от 2D canvas → `Texture`; 40 pooled `Sprite`-а за дъжда (`tint`, `alpha`, `rotation`).
- Мълнии, светкавица и pick стрелки: един `Graphics` за всяко, `clear()` + `moveTo/lineTo/stroke()` / `rect().fill()` при всеки `sync` (не се създават нови обекти).
- Банер: `Text` (Arial bold 30, жълто, черен stroke) вътре в canvas-а.
- Draw calls се броят чрез обвиване на `gl.drawArrays/drawElements/...Instanced` на `app.renderer.gl`; времето за рендер — ticker priority: `UPDATE_PRIORITY.LOW + 1` (преди вградения `app.render` на `LOW`) и `UPDATE_PRIORITY.UTILITY` (след него). (По-голям priority = по-рано; затова reset е `LOW + 1`, а report е `UTILITY`.)
- **Резултат: 1 draw call на кадър** — Pixi v8 бачва спрайтове с различни текстури заедно (multi-texture batching, до 16 текстури на draw call); цялата сцена (видео, 5 самолета, шахмат, 40 капки дъжд, Graphics, Text) се събира в един бач.

## Размер на кода (реални редове)

| Част | Редове |
| --- | ---: |
| `planes/webgl/WebGLRace.ts` | 304 |
| `compare/webgl/glUtils.ts` (споделен със слота) | 105 |
| **Raw WebGL1 общо** | **409** |
| `planes/pixi/PixiRace.ts` (от тях ~45 реда инструментация) | 259 |
| `planes/shared/` (config, race, canvases) | 415 |
| `planes/main.ts` | 239 |
| `planes/planes.css` | 72 |
| `planes.html` | 13 |

## Размер на bundle-а (`vite build`)

| | Raw код | Pixi runtime |
| --- | ---: | ---: |
| JS (raw) | ~45 kB (planes chunk 16.9 kB + glUtils 28.2 kB) | ~580 kB в отделни chunks |
| JS (gzip) | ~16 kB (6.4 + 9.8) | ~165 kB |

## Измерени статистики (headless Edge, SwiftShader)

Софтуерен WebGL → FPS е ~10–14 и не е показателен; на реален GPU двете вървят на 60 FPS. Важни са draw calls и CPU време:

| Състояние | Raw WebGL1 draw calls | PixiJS draw calls |
| --- | ---: | ---: |
| Idle (преди рунд) | 50 | 1 |
| По време на рунд (без мълния) | 44–51 | 1 |
| Мълния активна (240 ms) | до ~67 | 1 |

- **Raw WebGL1:** ~0.5–0.8 ms CPU на кадър за render, с пикове до ~3 ms при качване на видео кадър.
- **PixiJS:** ~0.5–0.9 ms CPU на кадър; 1 draw call независимо от състоянието.
- Двете версии показват идентична картина (видео, дъжд, самолети, финална линия, мълнии, банер) — проверено със скрийншоти в idle, по време на рунд и след финал.

## Видео

- `public/assets/storm.mp4` — Mixkit stock video **#4059** (автор **dubassy**), 1280×720, 6.76 MB, свалено от `https://assets.mixkit.co/videos/4059/4059-720.mp4`.
- Лиценз: **Mixkit Free License** (безплатно за търговска и лична употреба, без attribution; не се препродава като самостоятелен клип).
- 1080p вариантът е ~73 MB — не се ползва, за да остане проектът лек.
- Самолетите (`public/assets/planes/plane-1.svg` … `plane-5.svg`) са собствени SVG-та (128×128, носът сочи надясно).

## Изводи

- С видео фон, 40 дъждовни капки, 5 спрайта, Graphics ефекти и текст raw WebGL1 стига до ~50 draw calls на кадър, докато PixiJS v8 се справя с **1** (multi-texture batching) — разликата расте с броя обекти.
- Pixi кодът е по-кратък за това, което прави: видео текстура, SVG спрайтове, текст в canvas-а, ротации, tint/alpha, ticker — без ръчни шейдъри, VBO-та и проекции.
- Raw версията остава полезна за разбиране на GPU основите: ротация в vertex шейдър, NPOT ограничения, ръчен blending, draw call на обект и защо batching-ът има значение.
- И в двата варианта логиката е обща (`RaceSim`) — това е основният урок: отдели симулацията от рендеринга и можеш да смениш renderer-а, без да пипаш геймплея.

## Идеи за упражнения

- Добави batching в `WebGLRace` (един динамичен VBO за всички quad-ове на кадър) и сравни draw calls с Pixi.
- Направи мълниите и дъжда в Pixi с `ParticleContainer` и виж дали CPU времето пада.
- Добави звук при мълния/финал и втора мълния, удряща победителя след финала.
- Направи `updateFPS` на `VideoSource` (напр. 30) и сравни CPU времето с WebGL версията, която качва видео всеки кадър.
- Пусни `preference: 'webgpu'` в Pixi и виж дали средата ти го поддържа.
