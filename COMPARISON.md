# Сравнение: Raw WebGL1 vs PixiJS v8

Една и съща мини слот игра, реализирана два пъти на един екран:

- **ляво** — суров WebGL1 (`canvas.getContext('webgl')`, GLSL ES 1.00, ръчни шейдъри, текстури, scissor, blending, draw calls);
- **дясно** — PixiJS v8 (`Application`, `Assets`, `Sprite`, `Container`, `Graphics`, `Text`, `Ticker`), който рендерира през **WebGL2** (зададено изрично с `preference: 'webgl'`).

## Как се пуска

```powershell
pnpm dev
# отвори http://localhost:5173/compare.html
```

Или production build:

```powershell
pnpm build
pnpm preview
# http://localhost:4173/compare.html
```

Училищният entry point (`index.html` → `src/main.ts`) остава непроменен; `compare.html` е отделен Vite entry (добавен в `vite.config.ts`).

## Какво е общо

| Файл | Роля |
| --- | --- |
| `src/compare/shared/config.ts` | размери, символи, paytable, тайминги, easing — едни и същи за двете версии |
| `src/compare/shared/rng.ts` | `mulberry32` seeded PRNG |
| `src/compare/shared/engine.ts` | `SlotEngine` — баланс, залог, `spin()`, оценка на средния ред |
| `src/compare/shared/stats.ts` | `StatsMeter` — FPS, CPU ms, draw calls |
| `src/compare/main.ts` | DOM, общ SPIN бутон, rAF цикъл за WebGL версията, ъпдейт на статистиките |

При клик на **SPIN** `SlotEngine` генерира **един** резултат (5×3 решетка + печалба) и същият резултат се подава на двата slot-а. Затова и двете версии винаги показват еднакви символи и еднаква печалба — разликата е само в начина на рисуване. Играта е 5 реэла, 3 реда, 1 печеливша линия (среден ред); печалба при 3, 4 или 5 еднакви символа отляво надясно (×1 / ×3 / ×10), с автоматично зареждане на баланса и autoplay.

## Архитектура на двете версии

### Raw WebGL1 (`src/compare/webgl/`)

- `glUtils.ts` — компилиране/линкване на шейдъри, зареждане на изображения, текстури, unit quad VBO.
- `WebGLSlot.ts` — `getContext('webgl')`, един шейдър за всичко, ръчни uniforms (`u_rect`, `u_color`, `u_use_tex`), `drawArrays(TRIANGLE_STRIP)` на всеки quad.
- Всеки кадър: `gl.viewport` → `gl.clear` → фон + рамка + линии (8 draw calls) → за всяка от 5-те колони `gl.scissor` + символите (15 в idle, 16–19 при въртене) → highlight (5 draw calls при печалба).
- **Текст и UI:** няма вградени текстове → „WIN +X“ е HTML overlay (`div.win-banner`) върху canvas-а; баланс/залог/печалба/бутон са DOM.
- WebGL1 особености в кода:
  - NPOT текстури (символите не са power-of-two) → `CLAMP_TO_EDGE` + `LINEAR`, без mipmaps;
  - ръчно `gl.enable(BLEND)` + `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)`;
  - ръчна проекция в vertex шейдъра (logical px → clip space, обърната Y ос);
  - `gl.scissor` за клипване на всяка колона по време на въртене;
  - ръчен DPR (`canvas.width = 560 * dpr`).

### PixiJS v8 (`src/compare/pixi/PixiSlot.ts`)

- `await app.init({ width, height, background, antialias, resolution, autoDensity, preference: 'webgl' })`.
- `Assets.load<Texture>(url)` за символите.
- `Graphics` за фона, линиите и highlight-а; `Container` + `Sprite` pool за рейловете; `Graphics` mask за клипване на reel областта; `Text` за „WIN +X“ (рисува се вътре в canvas-а).
- `app.ticker.add((ticker) => ...)` за анимацията (`ticker.deltaMS`).
- Draw calls се броят, като се обвият `gl.drawArrays/drawElements/...` върху `app.renderer.gl`; времето за рендер — чрез ticker priority: `UPDATE_PRIORITY.LOW + 1` (точно преди вградения `app.render`) и `UPDATE_PRIORITY.UTILITY` (след него).

## Размер на кода (реални редове)

| Част | Редове |
| --- | ---: |
| `webgl/WebGLSlot.ts` | 313 |
| `webgl/glUtils.ts` | 105 |
| **Raw WebGL1 общо** | **418** |
| `pixi/PixiSlot.ts` (от тях ~45 реда инструментация на draw calls/stats) | 300 |
| `shared/` (config, engine, rng, stats) | 192 |
| `main.ts` (DOM, контроли, rAF, stats) | 188 |
| `compare.css` | 220 |
| `compare.html` | 13 |

> Обърни внимание: `WebGLSlot.ts` **не** включва това, което Pixi дава готово — зареждане на текстури, batching, маски, шейдъри, text rendering, ticker, scene graph. `glUtils.ts` е само минималният набор, за да тръгне един текстуриран quad.

## Размер на bundle-а (`vite build`)

| | Raw код | Pixi runtime |
| --- | ---: | ---: |
| JS (raw) | ~41 kB (compare chunk + glUtils: shared + WebGLSlot + PixiSlot + main) | ~580 kB в отделни chunks |
| JS (gzip) | ~15 kB | ~165 kB |

Raw WebGL версията няма никакви зависимости — целият ѝ код е в compare chunk-а. Pixi добавя своя runtime (renderer, batcher, graphics, text, assets, ticker и т.н.).

## Измерени статистики

Стойности от headless Edge (софтуерен WebGL през SwiftShader, затова FPS е нисък — на реален GPU и двете версии вървят на 60 FPS):

| Състояние | Raw WebGL1 draw calls | PixiJS draw calls |
| --- | ---: | ---: |
| Idle (15 символа) | 22–23 | 5 |
| По време на въртене | 23–27 | 5 |
| Печалба (highlight) | 27 | 5 |

- **Raw WebGL1:** 1 фон + 1 рамка + 6 линии + 15 символа = ~23; при въртене се виждат частично 1–4 допълнителни символа → 23–27; при печалба +5 quad-а за highlight (fill + 4 рамки) → 27. Всяко `drawArrays` е отделен draw call, защото няма batching.
- **PixiJS:** всички спрайтове, Graphics и Text се събират в бачове от вградения batcher → 5 draw calls независимо от състоянието (бачове за спрайтове, graphics, text и mask/stencil операции).
- **CPU време на кадър (render):** Raw ~0.09–0.18 ms; Pixi ~0.2–0.35 ms. Числата са от софтуерен рендер и са ориентировъчни — гледай live статистиките на екрана на своята машина.

## WebGL1 vs WebGL2

- Raw версията ползва изрично `getContext('webgl')` (WebGL1) и GLSL ES 1.00 (`attribute`, `varying`, `texture2D`, `gl_FragColor`).
- **PixiJS v8 не поддържа WebGL1** — WebGL renderer-ът му изисква WebGL2 контекст (има и WebGPU). Затова сравнението е „WebGL1 на ръка“ срещу „Pixi върху WebGL2“.
- WebGL2 би позволил на raw версията VAO, по-големи uniform възможности, UBO, по-лесни NPOT текстури и instancing — част от нещата, които Pixi вече ползва вътрешно.

## Какво дава Pixi безплатно срещу ръчен WebGL1

| Задача | Raw WebGL1 | PixiJS v8 |
| --- | --- | --- |
| Scene graph / йерархия | ръчно (масиви, матрици) | `Container`, `addChild`, наследени трансформации |
| Спрайтове и текстури | ръчно `texImage2D`, VBO, UV, draw call на спрайт | `Sprite`, `Assets.load`, кеширане, batching |
| Форми и рамки | ръчни quad-ове | `Graphics.rect().fill()` |
| Текст | няма — DOM overlay или 2D canvas → текстура | `Text` с fill/stroke/dropShadow |
| Клипване (маски) | `gl.scissor` / stencil ръчно | `container.mask = graphics` |
| Input / бутони | DOM или ръчен hit-test | `eventMode`, `pointertap`, `cursor` |
| Game loop | собствен `requestAnimationFrame` | `app.ticker`, `deltaMS`, priorities |
| Blending / state | ръчно `enable`/`blendFunc` | вградено |
| Draw calls | 1 на quad (без батчинг) | автоматичен batching (5 за цялата сцена) |

## Изводи

- **Raw WebGL1** дава пълен контрол и нула зависимости, но дори за 5×3 слот се искат ~400 реда шейдъри, текстури, scissor, blending, проекция и ръчно управление на състоянието — и пак няма текст, batching, маски или input.
- **PixiJS v8** премахва цялата тази инфраструктура: кодът за самата игра е сходен по обем, но е концентриран върху логиката и визуалния резултат, а не върху GPU детайли; получаваш batching (5 вместо 27 draw calls), вграден текст, маски, ticker и event система на цената на ~165 kB gzip runtime.
- За реални слот игри (много символи, анимации, UI, звук, много линии) Pixi е очевидният избор; raw WebGL има смисъл при много специфични изисквания за производителност/размер или учене на GPU основите.

## Идеи за упражнения

- Добави batching в raw WebGL1 версията (един VBO с всички quad-ове на кадър) и сравни draw calls с Pixi.
- Направи highlight-а анимиран (пулсиращ alpha) в двете версии и сравни колко код е нужен.
- Добави втори печеливш ред и wild символ в `shared/engine.ts` — виж, че логиката се пише веднъж и работи и за двете версии.
- Пусни `preference: 'webgpu'` в Pixi и виж дали средата ти го поддържа.
