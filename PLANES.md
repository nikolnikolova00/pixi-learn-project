# Plane Race: Raw WebGL1 vs PixiJS v8

Втори сравнителен проект в същото Vite приложение: **самолетно състезание** с видео фон на буря и гъст дъжд, 5 самолета, 4 падат от мълнии и 1 стига финала.

На голям екран, с превключвател **Raw WebGL1 / PixiJS v8** (по подразбиране raw):

- **Raw WebGL1** — `canvas.getContext('webgl')`, GLSL ES 1.00, ръчни шейдъри, текстури, blending, draw call на всеки quad;
- **PixiJS v8** — `Application`, `Assets`, `VideoSource`, `Sprite`, `Container`, `Graphics`, `Text`, `Ticker`, рендерира през **WebGL2** (`preference: 'webgl'`).

Двете версии се рендерират едновременно (скритата е `display: none`), изпълняват **един и същ план** (кой самолет печели, кога и къде пада всеки губещ, зигзагът на мълнията) и визуално съвпадат кадър по кадър.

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
| `src/planes/main.ts` | DOM, HUD, избор на самолет, AUTO логика, общ rAF цикъл, статистики, видео елементи (облаци + дъжд), fullscreen |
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

- **Атлас + батчер (`src/compare/webgl/QuadBatch.ts`, споделен със слота):** 5-те самолета, шахматната линия, дъждовната капка и бяла клетка се опаковат веднъж в един 2D canvas → една WebGL текстура. Всяка фигура е quad в общ динамичен VBO (позиция, uv, rgba, clip rect) + споделен index buffer; ротацията се смята на CPU; `bufferSubData` + един `drawElements(TRIANGLES)`.
- **Видео фон (2 слоя):** `storm.mp4` (облаци) и `rain.mp4` (дъжд) не могат в атлас (отделни текстури) → `texImage2D(..., video)` всеки кадър, когато `video.readyState >= 2`; 1280×720 е NPOT → `CLAMP_TO_EDGE` + `LINEAR` (WebGL1 изискване). Облаците се рисуват нормално, а дъждът — с **additive blending** (`gl.blendFunc(gl.ONE, gl.ONE)`) и tint `VIDEO_RAIN_TINT` (`0x9a9a9a` ≈ 60%), за да „светят“ само капките върху облаците (черното във видеото не добавя нищо). Докато видеата не са готови — `gl.clearColor(BG_FALLBACK)`.
- Ред на рисуване: облаци (flush 1) → дъжд, additive (flush 2) → в един бач: затъмняващ слой → шахматна финална линия → самолети (до 5) → дъжд (40 капки) → мълнии (2 сегмента на отсечка: glow + core) → светкавица → pick стрелки (flush 3).
- **Draw calls на кадър: 3** (облаци + дъжд + бач) или 1–2, докато видеата не са готови — независимо от броя на самолетите, дъжда и мълниите (преди batching-а: 44–51, до ~67 при активна мълния).
- Текст няма → банерът е HTML overlay `div.race-banner` (със `cqw` шрифт, за да следва мащаба на canvas-а).
- Ръчно: DPR (`960×540 * dpr`), `enable(BLEND)` + `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)`.

## PixiJS v8 (`pixi/PixiRace.ts`)

- `await app.init({ width: 960, height: 540, background: BG_FALLBACK, antialias, resolution, autoDensity, preference: 'webgl' })`.
- **Видео фон (2 слоя):** два `VideoSource` (`resource: video` / `rainVideo`, `autoPlay, loop, muted, playsinline, preload, autoLoad, updateFPS: 30`) → `new Texture({ source })` → `Sprite`. Дъждовният спрайт е с `blendMode = 'add'` и `tint = VIDEO_RAIN_TINT` (същият ефект като `blendFunc(ONE, ONE)` в raw версията). Същите `<video>` елементи се ползват и от WebGL версията; `bg.visible`/`rainBg.visible` се включват при `readyState >= 2`. Скритият рендерер спира ticker-а и `autoUpdate` на двата `VideoSource`.
- Самолети: `Assets.load<Texture>(url)` за 5-те SVG-та → `Sprite` с `anchor 0.5`.
- Шахмат и дъжд: `CanvasSource` от 2D canvas → `Texture`; 40 pooled `Sprite`-а за дъжда (`tint`, `alpha`, `rotation`).
- Мълнии, светкавица и pick стрелки: един `Graphics` за всяко, `clear()` + `moveTo/lineTo/stroke()` / `rect().fill()` при всеки `sync` (не се създават нови обекти).
- Банер: `Text` (Arial bold 30, жълто, черен stroke) вътре в canvas-а.
- Draw calls се броят чрез обвиване на `gl.drawArrays/drawElements/...Instanced` на `app.renderer.gl`; времето за рендер — ticker priority: `UPDATE_PRIORITY.LOW + 1` (преди вградения `app.render` на `LOW`) и `UPDATE_PRIORITY.UTILITY` (след него). (По-голям priority = по-рано; затова reset е `LOW + 1`, а report е `UTILITY`.)
- **Резултат: 3 draw calls на кадър** — `blendMode = 'add'` на дъждовния спрайт разделя бача: облаци (1) + дъжд, additive (1) + всичко останало (5 самолета, шахмат, 40 капки дъжд, Graphics, Text) в един multi-texture бач (1). С едно видео беше 1 draw call.

## Размер на кода (реални редове)

| Част | Редове |
| --- | ---: |
| `planes/webgl/WebGLRace.ts` | 236 |
| `compare/webgl/QuadBatch.ts` (атлас + батчер, споделен със слота) | 317 |
| `compare/webgl/glUtils.ts` (споделен със слота) | 105 |
| **Raw WebGL1 общо** | **658** |
| `planes/pixi/PixiRace.ts` (от тях ~45 реда инструментация) | 301 |
| `planes/shared/` (config, race, canvases) | 417 |
| `planes/main.ts` | 348 |
| `planes/planes.css` | 72 |
| `planes.html` | 13 |

## Размер на bundle-а (`vite build`)

| | Raw код | Pixi runtime |
| --- | ---: | ---: |
| JS (raw) | ~51 kB (planes chunk 18.9 kB + QuadBatch/glUtils 31.9 kB) | ~580 kB в отделни chunks |
| JS (gzip) | ~18 kB (7.0 + 11.3) | ~165 kB |

## Измерени статистики (headless Edge, SwiftShader)

Софтуерен WebGL → FPS е ~10–14 и не е показателен; на реален GPU двете вървят на 60 FPS. Важни са draw calls и CPU време:

| Състояние | Raw WebGL1 draw calls | PixiJS draw calls |
| --- | ---: | ---: |
| Idle (преди рунд) | 3 | 3 |
| По време на рунд | 3 | 3 |
| Мълния активна (240 ms) | 3 | 3 |

- **Raw WebGL1:** облаци + дъжд (additive) + 1 бач = 3 draw calls (мълниите и дъждът влизат в бача); 1–2, докато видеата не са готови. Преди batching-а беше 44–51, до ~67 при активна мълния. ~1.6 ms CPU на кадър в SwiftShader (с едно видео беше ~0.4–0.8 ms).
- **PixiJS:** 3 draw calls — облаци (1) + дъжд с `blendMode = 'add'` (1) + всичко останало в един multi-texture бач (1). С едно видео беше 1 draw call, защото видеото влизаше в общия бач. Под SwiftShader CPU времето варира силно (софтуерно смесване на две 1280×720 видео текстури), на реален GPU не е показателно.
- Двете версии показват идентична картина (видео, дъжд, самолети, финална линия, мълнии, банер) — проверено със скрийншоти в idle, по време на рунд и след финал.

## Видео

- `public/assets/storm.mp4` — Mixkit stock video **#20749** „Dark storm clouds and rain“, 1280×720, 0:26, 9.94 MB, свалено от `https://assets.mixkit.co/videos/20749/20749-720.mp4` — тъмни буряви облаци (основен фон).
- `public/assets/rain.mp4` — Mixkit stock video **#28087** „Heavy rain on a dark screen“ (автор **Grey_Coast_Media**), 1280×720, 0:12, 25 fps, 4.81 MB, свалено от `https://assets.mixkit.co/videos/28087/28087-720.mp4` — гъст дъжд на тъмен фон; наслагва се върху облаците с additive blending (60% яркост), за да има едновременно буря и падащ дъжд.
- Лиценз: **Mixkit Restricted License** и за двете (безплатно за лична употреба; за търговска употреба е нужен лиценз от Envato).
- 1080p вариантът е ~73 MB — не се ползва, за да остане проектът лек.
- Самолетите (`public/assets/planes/plane-1.svg` … `plane-5.svg`) са собствени SVG-та (128×128, носът сочи надясно).

## Изводи

- С атлас + `QuadBatch` raw WebGL1 слиза от ~50 на **3 draw calls** на кадър (облаци + дъжд + всичко останало в един бач); PixiJS v8 също е с **3** (additive дъждовният слой разделя бача), а с едно видео беше 1, защото бачва и видео текстурата в общия multi-texture draw — WebGL1 не може (един sampler на draw).
- Pixi кодът е по-кратък за това, което прави: видео текстура, SVG спрайтове, текст в canvas-а, ротации, tint/alpha, ticker — без ръчни шейдъри, VBO-та и проекции.
- Raw версията остава полезна за разбиране на GPU основите: ротация в vertex шейдър, NPOT ограничения, ръчен blending, draw call на обект и защо batching-ът има значение.
- И в двата варианта логиката е обща (`RaceSim`) — това е основният урок: отдели симулацията от рендеринга и можеш да смениш renderer-а, без да пипаш геймплея.

## Идеи за упражнения

- Слей видео текстурата и атласа в един draw с WebGL2 (`sampler2D[2]` / texture array) и сравни с 3-те draw calls на WebGL1.
- Направи мълниите и дъжда в Pixi с `ParticleContainer` и виж дали CPU времето пада.
- Добави звук при мълния/финал и втора мълния, удряща победителя след финала.
- Направи `updateFPS` на `VideoSource` (напр. 30) и сравни CPU времето с WebGL версията, която качва видео всеки кадър.
- Пусни `preference: 'webgpu'` в Pixi и виж дали средата ти го поддържа.
