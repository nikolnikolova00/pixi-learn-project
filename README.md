# Pixi Learn Project

Учебен проект за PixiJS v8 (TypeScript + Vite), с цел изграждане на слот игри и други 2D игри.

## Изисквания

- Node.js (инсталиран: v22)
- pnpm (инсталиран: v12)

## Setup

Създаване на проекта с Vite (vanilla-ts шаблон) и инсталиране на зависимости:

```powershell
pnpm create vite . --template vanilla-ts
pnpm install
pnpm add pixi.js
pnpm dev
```

- `pnpm create vite . --template vanilla-ts` — създава Vite проект с TypeScript в текущата папка.
- `pnpm install` — инсталира базовите зависимости (Vite, TypeScript).
- `pnpm add pixi.js` — добавя PixiJS (v8.23) като зависимост.
- `pnpm dev` — стартира dev сървъра с HMR.

## Структура

```
pixi-learn-project/
├── index.html          # HTML entry point (зарежда /src/main.ts)
├── public/
│   └── assets/         # локални асети, сервирани на /assets/...
│       ├── digits.png  # 640×64 strip (10 кадъра по 64×64)
│       ├── digits.json # локален atlas с frames + animations
│       └── *.png       # слот символи: eggHead, flowerTop, helmlok, skully
├── src/
│   ├── main.ts         # bootstrap: new Game() + временно заглавие
│   ├── config.ts       # константи (GAME)
│   ├── core/
│   │   ├── Game.ts     # клас Game: Application, слоеве, ticker
│   │   └── Button.ts   # extends Container: фон + текст, hover, disabled, 'pressed'
│   ├── style.css       # глобални стилове
│   ├── counter.ts      # (остатък от Vite шаблона, неизползван)
│   └── assets/         # (остатък от Vite шаблона, неизползван)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Стъпка 1 — Hello World (Application + Graphics + Ticker)

Цел: син екран на цял прозорец с въртящ се жълт квадрат в центъра.

`src/main.ts`:

```ts
import './style.css';
import { Application, Graphics } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const box = new Graphics();
  box.rect(0, 0, 120, 120).fill(0xffcc00);
  box.x = app.screen.width / 2;
  box.y = app.screen.height / 2;
  box.pivot.set(60, 60);

  app.stage.addChild(box);

  app.ticker.add((time) => {
    box.rotation += 0.02 * time.deltaTime;
  });
})();
```

`src/style.css`:

```css
html,
body {
  margin: 0;
  padding: 0;
  height: 100%;
  overflow: hidden;
}
```

### Какво прави кодът

- `new Application()` + `await app.init(...)` — в PixiJS v8 приложението се инициализира асинхронно (изискване на v8).
- `background` — цвят на фона; `resizeTo: window` — canvas-ът следва размера на прозореца, а `app.screen.width/height` дава актуалния размер.
- `document.body.appendChild(app.canvas)` — добавя renderer-а към страницата.
- `Graphics` — рисуване на форми; `.rect(x, y, w, h).fill(color)` е новият API във v8.
- `pivot.set(60, 60)` — мести точката на въртене в центъра на квадрата.
- `app.stage.addChild(box)` — `stage` е коренният контейнер на сцената.
- `app.ticker.add(...)` — render loop; `time.deltaTime` прави анимацията независима от FPS. App.ticker е сърцето на всеки Pixi проект - това е frame lopp-ът (игровият цикъл), който цъка веднъж на всеки кадър и вика регистрираните от теб функции.
---

- app.ticker.FPS          // текущият FPS
- app.ticker.start()      // пуска цикъла
- app.ticker.stop()       // спира цикъла (полезно за пауза)
- app.ticker.addOnce(fn)  // изпълни само веднъж на следващия кадър

---
## Скриптове

```powershell
pnpm dev       # стартира dev сървър
pnpm build     # type-check + production build
pnpm preview   # преглед на production build
```

## Задача

- Направи кръг



/// TICKER 
``` ts
import './style.css';
import { Application, Graphics, Text, Ticker } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
    sharedTicker: true,
  });

  document.body.appendChild(app.canvas);

  const shared = Ticker.shared;

  function makeBox(color: number, x: number, y: number) {
    const g = new Graphics();
    g.rect(-60, -60, 120, 120).fill(color);
    g.x = x;
    g.y = y;
    app.stage.addChild(g);
    return g;
  }

  const box1 = makeBox(0xffcc00, app.screen.width * 0.2, app.screen.height / 2);
  const box2 = makeBox(0xff8800, app.screen.width * 0.5, app.screen.height / 2);
  const box3 = makeBox(0x66ff66, app.screen.width * 0.8, app.screen.height / 2);

  const style = { fill: '#ffffff', fontSize: 18, fontFamily: 'monospace' };

  const sameText = new Text({
    text: `app.ticker === Ticker.shared: ${app.ticker === Ticker.shared}`,
    style,
  });
  sameText.x = 16;
  sameText.y = 16;
  app.stage.addChild(sameText);

  const info1 = new Text({ text: 'Shared cb #1: --', style });
  info1.x = 16;
  info1.y = 44;
  app.stage.addChild(info1);

  const info2 = new Text({ text: 'Shared cb #2: --', style });
  info2.x = 16;
  info2.y = 72;
  app.stage.addChild(info2);

  const info3 = new Text({ text: 'Separate ticker: --', style });
  info3.x = 16;
  info3.y = 100;
  app.stage.addChild(info3);

  // Два независими callback-а, добавени към ЕДИН и същи Ticker.shared
  let ticks1 = 0;
  shared.add((t) => {
    ticks1++;
    box1.rotation += 0.02 * t.deltaTime;
    info1.text = `Shared cb #1: ticks=${ticks1}  FPS=${Math.round(shared.FPS)}`;
  });

  let ticks2 = 0;
  shared.add((t) => {
    ticks2++;
    box2.rotation += 0.02 * t.deltaTime;
    info2.text = `Shared cb #2: ticks=${ticks2}  FPS=${Math.round(shared.FPS)}`;
  });

  // Отделен, независим ticker за сравнение
  let ticks3 = 0;
  const solo = new Ticker();
  solo.maxFPS = 10;
  solo.add((t) => {
    ticks3++;
    box3.rotation += 0.02 * t.deltaTime;
    info3.text = `Separate ticker (10fps): ticks=${ticks3}  FPS=${Math.round(
      solo.FPS,
    )}`;
  });
  solo.start();
})();
```

---

## Стъпка 2 — Спрайтове и текстури

Цел: зареждане на изображение с `Assets` и показване като `Sprite`; няколко спрайта от една и съща текстура.

`src/main.ts`:

```ts
import './style.css';
import { Application, Assets, Sprite } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const texture = await Assets.load('https://pixijs.com/assets/bunny.png');

  const bunny = new Sprite(texture);
  bunny.anchor.set(0.5);
  bunny.x = app.screen.width / 2;
  bunny.y = app.screen.height / 2;
  bunny.scale.set(4);
  app.stage.addChild(bunny);

  app.ticker.add((time) => {
    bunny.rotation += 0.2 * time.deltaTime;
  });

  const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff];

  for (let i = 0; i < 5; i++) {
    const bunnySprite = new Sprite(texture);
    bunnySprite.anchor.set(0.5);
    bunnySprite.x = 120 + i * 120;
    bunnySprite.y = app.screen.height / 2;
    bunnySprite.scale.set(1 + i * 0.6);
    bunnySprite.tint = colors[i];
    bunnySprite.alpha = 0.4 + i * 0.15;
    app.stage.addChild(bunnySprite);
  }
})();
```

### Какво прави кодът

- `Sprite` — bitmap изображение (текстура) на сцената, за разлика от `Graphics` (векторни форми с код).
- `Assets.load(url)` — асинхронно зарежда текстурата и я кешира; връща `Texture`.
- `new Sprite(texture)` — създава спрайт от текстурата. Няколко спрайта могат да споделят **една** текстура (не се зарежда повторно).
- `anchor.set(0.5)` — нормализирана котва (0..1) спрямо размера на текстурата; центърът на картинката е в `(x, y)`. За спрайтове се ползва `anchor` (за разлика от `pivot`, който е в пиксели).
- `scale.set(...)`, `tint`, `alpha` — размер, оцветяване и прозрачност; анимират се през ticker-а.
- Текстурата може да е отдалечен URL, локален файл в `public/` или импорт от `src/assets/` през Vite.

---

## Стъпка 3 — Събития (interactivity)

Цел: кликаем бутон с hover ефект, брояч на кликовете и пускане/спиране на анимация.

`src/main.ts`:

```ts
import './style.css';
import { Application, Graphics, Text } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const button = new Graphics();
  button.roundRect(-80, -30, 160, 60, 12).fill(0x2ecc71);
  button.x = app.screen.width / 2;
  button.y = app.screen.height - 100;
  button.eventMode = 'static';
  button.cursor = 'pointer';
  app.stage.addChild(button);

  const label = new Text({
    text: 'STOP SPIN',
    style: { fill: '#ffffff', fontSize: 28, fontFamily: 'Arial' },
  });
  label.anchor.set(0.5);
  button.addChild(label);

  button.on('pointerover', () => {
    button.scale.set(1.05);
  });
  button.on('pointerout', () => {
    button.scale.set(1);
  });

  const counterText = new Text({
    text: 'Кликове: 0',
    style: { fill: '#ffffff', fontSize: 24, fontFamily: 'Arial' },
  });
  counterText.x = 16;
  counterText.y = 16;
  app.stage.addChild(counterText);

  const box = new Graphics();
  box.rect(-50, -50, 100, 100).fill(0xffcc00);
  box.x = app.screen.width / 2;
  box.y = app.screen.height / 2;
  app.stage.addChild(box);

  let clicks = 0;
  let spinning = true;

  app.ticker.add((time) => {
    if (spinning) box.rotation += 0.02 * time.deltaTime;
  });

  button.on('pointertap', () => {
    clicks++;
    counterText.text = `Кликове: ${clicks}`;
    spinning = !spinning;
    label.text = spinning ? 'STOP SPIN' : 'SPIN';
  });
})();
```

### Какво прави кодът

- `eventMode` — по подразбиране е `'passive'` (обектът **не** получава събития). Стойности:
  - `'static'` — за бутони/UI (hit test по bounds);
  - `'dynamic'` — за движещи се/анимирани интерактивни обекти;
  - `'none'` — изключва взаимодействието;
  - `'auto'` — hit test-ва се, но не излъчва;
  - `interactive = true` е alias за `'static'` (v7 стил).
- `cursor = 'pointer'` — ръчичка при hover.
- `.on('pointertap', ...)` — цъкване (мишка + тъч). Други: `pointerdown`, `pointerup`, `pointerover`, `pointerout`, `pointermove` и др.
- `pointerover` / `pointerout` — hover ефект чрез `scale`.
- `pointertap` — брояч + toggle на `spinning`; текстът на бутона се сменя (`STOP SPIN` / `SPIN`).
- `Text` — текстови обект; `.text` се обновява на съществуващия обект (не се създава нов всеки кадър).
- Event обектът дава `event.global.x/y` (координати на сцената) и `event.getLocalPosition(obj)` (локални координати); `event.stopPropagation()` спира разпространението.
- `hitArea` (напр. `new Rectangle(...)`) — персонализирана зона за клик, ако bounds не вършат работа.

---

## Стъпка 4 — Container и йерархия (scene graph)

Цел: група от 3 символа („барабан“) в един `Container`, който се върти заедно.

`src/main.ts`:

```ts
import './style.css';
import { Application, Container, Graphics } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const reel = new Container();
  reel.x = app.screen.width / 2;
  reel.y = app.screen.height / 2;
  reel.alpha = 0.6;
  reel.scale.set(1.2);
  app.stage.addChild(reel);

  const colors = [0xffcc00, 0xff3366, 0x2ecc71];

  colors.forEach((color, i) => {
    const sym = new Graphics();
    sym.roundRect(-50, -50, 100, 100, 12).fill(color);
    sym.y = i * 110 - 110;
    reel.addChild(sym);
  });

  app.ticker.add((time) => {
    reel.rotation += 0.01 * time.deltaTime;
  });
})();
```

### Какво прави кодът

- `Container` — невидим групов обект, който държи деца (Sprite, Graphics, Text, други Container-и). `app.stage` е коренният `Container`.
- **Наследяване на трансформациите** — като завъртиш/преместиш/мащабираш `reel`, всички деца го следват заедно. Затова `reel.rotation += ...` върти трите символа едновременно.
- **Локални координати** — `sym.y = i * 110 - 110` дава `-110, 0, 110` спрямо контейнера, не спрямо екрана.
- `reel.alpha = 0.6` и `reel.scale.set(1.2)` — свойствата на контейнера се отразяват на всички деца (прозрачност и мащаб).
- `addChild` / `removeChild` / `children` / `parent` — управление на йерархията.
- Слоеве: `container.sortableChildren = true` + `child.zIndex = N` за подредба кой е отгоре.
- Внимание: ползвай `app.screen.width/height` (размера на canvas-а/прозорчето), а не глобалния `screen` (който е резолюцията на монитора).

---

## Стъпка 5 — AnimatedSprite и spritesheet

Цел: анимиран спрайт от spritesheet (`fighter.json` — 30 кадъра на обръщане).

`src/main.ts`:

```ts
import './style.css';
import { AnimatedSprite, Application, Assets, Texture } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  await Assets.load('https://pixijs.com/assets/spritesheet/fighter.json');

  const frames = [];

  for (let i = 0; i <= 29; i++) {
    const name = `rollSequence00${i < 10 ? '0' + i : i}.png`;
    frames.push(Texture.from(name));
  }

  const animation = new AnimatedSprite(frames);

  animation.x = app.screen.width / 2;
  animation.y = app.screen.height / 2;
  animation.anchor.set(0.5);

  animation.animationSpeed = 0.5;

  animation.play();

  app.stage.addChild(animation);
})();
```

### Какво прави кодът

- **Spritesheet** — една PNG картинка + JSON с координатите на всеки кадър (`frames`). Така се зарежда 1 файл вместо 30 отделни. `Assets.load(...)` връща `Spritesheet` и регистрира всички текстури.
- `Texture.from('rollSequence0000.png')` — взима текстура по точното име на кадъра от sheet-а. Името трябва да съвпада 1:1 с JSON-а (включително `.png`); при грешно име `Texture.from` връща **празна** текстура и пише само warning в конзолата — затова спрайтът не се виждаше.
- `new AnimatedSprite(frames)` — приема масив от `Texture`; наследява `Sprite`, т.е. има `x/y`, `anchor`, `scale`, `rotation`, `tint`, `eventMode` и т.н.
- `animationSpeed` — множител спрямо 60 fps (`0.5` = половин скорост, `2` = двойно по-бързо).
- `play()` — пуска анимацията; други методи/свойства: `stop()`, `gotoAndPlay(frame)`, `gotoAndStop(frame)`, `loop` (по подразбиране `true`), `onComplete`, `currentFrame`.
- Кадрите се номерират `rollSequence0000.png` … `rollSequence0029.png` (30 броя), затова цикълът е `i <= 29`.
- Ако JSON-ът има поле `animations`, може и `sheet.animations['име']` вместо ръчно сглобяване на масива (този sheet няма такова поле).

---

## Стъпка 6 — Локален atlas с `animations` и смяна на анимация

Цел: собствен spritesheet в `public/assets/` с две анимации (`count-up` / `count-down`); клик върху цифрата сменя посоката на броене.

`public/assets/digits.json` (съкратено):

```json
{
  "frames": {
    "0.png": { "frame": { "x": 0, "y": 0, "w": 64, "h": 64 } },
    "1.png": { "frame": { "x": 64, "y": 0, "w": 64, "h": 64 } }
  },
  "animations": {
    "count-up": ["0.png", "1.png", "...", "9.png"],
    "count-down": ["9.png", "8.png", "...", "0.png"]
  },
  "meta": {
    "image": "digits.png",
    "format": "RGBA8888",
    "size": { "w": 640, "h": 64 },
    "scale": "1"
  }
}
```

`digits.png` е 640×64 strip от 10 кадъра по 64×64 (свалени от `https://pixijs.com/assets/spritesheet/0123456789.png`), а `digits.json` описва координатите и анимациите.

`src/main.ts`:

```ts
import { AnimatedSprite, Application, Assets } from 'pixi.js';

import './style.css';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const sheet = await Assets.load('/assets/digits.json');

  const animation = new AnimatedSprite(sheet.animations['count-up']);

  animation.anchor.set(0.5);
  animation.x = app.screen.width / 2;
  animation.y = app.screen.height / 2;

  animation.animationSpeed = 0.05;
  animation.scale.set(3);
  animation.play();

  app.stage.addChild(animation);

  animation.eventMode = 'static';
  animation.cursor = 'pointer';

  let up = true;

  animation.on('pointertap', () => {
    up = !up;
    animation.textures = sheet.animations[up ? 'count-up' : 'count-down'];
    animation.gotoAndPlay(0);
  });
})();
```

### Какво прави кодът

- **Vite `public/`** — всичко в `public/` се сервира директно на `/`, затова URL-ът е `/assets/digits.json`. Pixi намира PNG-то сам спрямо `meta.image` (резолвва се спрямо пътя на JSON-а).
- `Assets.load('/assets/digits.json')` връща `Spritesheet` (не суровия JSON): `sheet.animations['count-up']` е готов `Texture[]` за `AnimatedSprite`, а `sheet.textures['5.png']` е единичен кадър.
- Поле `animations` в JSON-а = име на анимация → списък с имена на кадри от `frames`. `Spritesheet` ги превръща в масиви от текстури при зареждане.
- **Смяна на анимация**: `animation.textures = sheet.animations[...]` подменя кадрите (setter-ът ресетва на кадър 0 и спира анимацията), а `animation.gotoAndPlay(0)` я пуска отначало.
- `animationSpeed = 0.05` (~3 кадъра/сек). При `0.15` (~9 кадъра/сек) `count-up` и `count-down` изглеждат еднакво (същите цифри, само обърнати) и смяната е почти незабележима — затова кликът сякаш „не правеше нищо“.
- Съвет за диагностика: `console.log('click', up)` в handler-а показва дали събитието изобщо идва, преди да се ровиш в анимацията.

---

## Стъпка 7 — Text и TextStyle

Цел: стилизиран текст „WIN 2 500.50“ в центъра (жълт, с контур и сянка).

`src/main.ts`:

```ts
import { Application, Text } from 'pixi.js';

import './style.css';

(async () => {
  const app = new Application();
  await app.init({
    background: '#1099bb',
    resizeTo: window,
  });

  document.body.appendChild(app.canvas);

  const win = new Text({
    text: 'WIN 2 500.50',
    style: {
      fontFamily: 'Arial',
      fontSize: 64,
      fontWeight: 'bold',
      fill: 0xffcc00,
      stroke: { color: 0x4a1850, width: 6 },
      dropShadow: { color: 0x000000, angle: Math.PI / 6, blur: 4, distance: 6 },
    },
  });

  win.anchor.set(0.5);
  win.x = app.screen.width / 2;
  win.y = app.screen.height / 2;

  app.stage.addChild(win);
})();
```

### Какво прави кодът

- **`new Text({ text, style })`** — в v8 `Text` се създава с обект с `text` и `style` (има и `new Text('...', style)`). `style` е `TextStyle`.
- **Стилове**:
  - `fontFamily`, `fontSize`, `fontWeight` — шрифт.
  - `fill` — цвят (hex число, CSS цвят или градиент). Внимание: ключът е `fill`, не `fil` (typo-то дава подвеждаща TS грешка).
  - `stroke: { color, width }` — контур.
  - `dropShadow: { color, angle, blur, distance }` — сянка (обект, не низ).
  - Други полезни: `letterSpacing`, `align`, `wordWrap` + `wordWrapWidth`.
- **`Text` се държи като `Sprite`**: има `anchor`, `x/y`, `scale`, `rotation`, `tint`, `eventMode`, `on('pointertap', ...)` и т.н.
- `anchor.set(0.5)` + `x/y = app.screen.width/height / 2` — центрира текста.
- `text.text = '...'` — setter-ът пре-рендира текстурата автоматично (полезно за броячи/печалби); за чести промени е по-ефективно `BitmapText`.
- `Text` е растерен текст (рисува се в текстура), затова при честа смяна на много текстове може да е бавно — за слотове се ползва `BitmapText` или `Text` с ограничен брой обновявания.

---

# Мини слот игра (Стъпки 8+)

Целта на следващите стъпки е малка слот игра (3 рейла × 3 реда, 1 печална линия, 4 символа), изградена с класове, наследяване и разделяне на логика/изглед.

## Стъпка 8 — Класове и модули: `config.ts` + `core/Game.ts`

Цел: разбиване на кода на модули и клас `Game`, който държи `Application`, слоевете и ticker-а. На екрана: тъмен фон + заглавие „MINI SLOT“ в `uiLayer`.

`src/config.ts`:

```ts
export const GAME = {
  background: '#0b1a2b',
} as const;
```

`src/core/Game.ts`:

```ts
import { Application, Container } from 'pixi.js';
import { GAME } from '../config';

export class Game {
  readonly app = new Application();
  readonly backgroundLayer = new Container();
  readonly gameLayer = new Container();
  readonly uiLayer = new Container();

  async init(): Promise<void> {
    await this.app.init({ background: GAME.background, resizeTo: window });
    document.body.appendChild(this.app.canvas);

    this.app.stage.addChild(this.backgroundLayer, this.gameLayer, this.uiLayer);
    this.app.ticker.add((ticker) => this.update(ticker.deltaTime));
  }

  private update(_dt: number): void {}
}
```

`src/main.ts`:

```ts
import { Text } from 'pixi.js';

import './style.css';
import { Game } from './core/Game';

(async () => {
  const game = new Game();

  await game.init();

  const title = new Text({
    text: 'MINI SLOT',
    style: {
      fontFamily: 'Arial',
      fontSize: 64,
      fontWeight: 'bold',
      fill: 0xffcc00,
      stroke: { color: 0x000000, width: 6 },
    },
  });

  title.anchor.set(0.5);
  title.x = game.app.screen.width / 2;
  title.y = 80;

  game.uiLayer.addChild(title);
})();
```

### Какво прави кодът

- **Клас `Game`** — композиция: *има* `Application` и три `Container` слоя (не наследява нищо). `readonly` = полето не може да се презаписва отвън, но обектът вътре може да се променя.
- **Слоеве (z-order)** — децата на `stage` се рисуват в реда на добавяне: `backgroundLayer` → `gameLayer` → `uiLayer`. Всичко за играта се слага в `gameLayer`, UI-ът (текстове, бутони) — в `uiLayer`, така UI-ът винаги е отгоре.
- **Ticker hook** — `this.app.ticker.add((ticker) => this.update(ticker.deltaTime))` вика `update` всеки кадър; `_dt` е времето от последния кадър (при 60 fps ≈ 1). Долното тире пред името е нужно заради `noUnusedParameters` (параметърът още не се ползва).
- **`config.ts`** — едно място за константите; после там отиват размери, символи, paytable.
- **`main.ts`** — само bootstrap: създава `Game`, инициализира го и добавя временно заглавие, за да се види, че слоевете работят.

---

## Стъпка 9 — Наследяване: `Button extends Container`

Цел: клас `Button` в `src/core/Button.ts` — Graphics фон + Text, hover/press ефекти, `disabled` състояние и собствено събитие `'pressed'`.

`src/core/Button.ts`:

```ts
import { Container, Graphics, Text } from 'pixi.js';

export class Button extends Container {
  private readonly bg: Graphics;
  private readonly labelText: Text;
  private _disabled = false;

  constructor(text: string, width = 220, height = 64) {
    super();

    this.bg = new Graphics();
    this.bg.roundRect(-width / 2, -height / 2, width, height, 16).fill(0x2ecc71);

    this.labelText = new Text({
      text,
      style: { fontFamily: 'Arial', fontSize: 28, fontWeight: 'bold', fill: 0xffffff },
    });
    this.labelText.anchor.set(0.5);

    this.addChild(this.bg, this.labelText);

    this.eventMode = 'static';
    this.cursor = 'pointer';

    this.on('pointerover', () => this.scale.set(1.05));
    this.on('pointerout', () => this.scale.set(1));
    this.on('pointertap', () => {
      if (this._disabled) return;
      this.emit('pressed');
    });
  }

  get disabled(): boolean {
    return this._disabled;
  }

  set disabled(value: boolean) {
    this.alpha = value ? 0.5 : 1;
    this.cursor = value ? 'default' : 'pointer';
    this._disabled = value;
  }

  setLabel(text: string): void {
    this.labelText.text = text;
  }
}
```

Добавяне в `src/main.ts` (след заглавието):

```ts
const button = new Button('SPIN');

button.x = game.app.screen.width / 2;
button.y = game.app.screen.height - 100;

game.uiLayer.addChild(button);

button.on('pressed', () => {
  console.log('clicked');
});
```

### Какво прави кодът

- **`extends Container`** — бутонът *е* контейнер: наследява `addChild`, `x/y`, `scale`, `alpha`, `eventMode`, `on(...)` и т.н. Затова `game.uiLayer.addChild(button)` работи.
- **`super()`** — задължителен първи ред в конструктора на наследник (вика `Container` конструктора).
- **`private readonly bg` / `labelText`** — създават се в конструктора (`new Graphics()`, `new Text(...)`); `readonly` = не могат да се презаписват след това. Внимание: `private bg = Graphics` (без `new`) присвоява класа, не инстанция.
- **`label` не е добро име за поле** — `Container` вече има `label: string` (за дебъг), затова полето е `labelText` (иначе `TS2416`).
- **Стойности по подразбиране** — `width = 220, height = 64` (с `=`); с `:` биха били типове-литерали и задължителни параметри.
- **`this.emit('pressed')`** — собствено събитие. Името `'click'` е заето: `Container` има типизирано събитие `click`, което очаква `FederatedPointerEvent` (иначе `Expected 2 arguments, but got 1`).
- **EventEmitter** — бутонът не знае какво става при клик; външният код прави `button.on('pressed', ...)`. Слаба връзка.
- **`get`/`set disabled`** — getter/setter синтаксис: `button.disabled = true` сменя `alpha`, `cursor` и флага; `pointertap` проверява `_disabled` и не излъчва събитие.
- **Центриране** — фонът е нарисуван около (0,0) (`-width/2, -height/2`), затова `button.x/y` е центърът на бутона.
- **`setLabel(text)`** — сменя текста (ще го ползваме за „SPIN“ / „STOP“).

---

# Сравнение: Raw WebGL1 vs PixiJS v8 (`/compare.html`)

Отделна страница `compare.html` показва една и съща мини слот игра (5×3, 1 линия, 4 символа, autoplay) на голям екран, с превключвател **Raw WebGL1 / PixiJS v8** (по подразбиране raw), общ SPIN бутон и еднакъв резултат (споделен `SlotEngine` + seeded RNG). Статистиките (FPS, CPU ms, draw calls) са за активно избраната технология. Горе има и превключвател между двете игри (Mini Slot / Plane Race).

```powershell
pnpm dev
# отвори http://localhost:5173/compare.html
```

Структура:

```
compare.html                    # Vite entry за сравнението
src/compare/
├── main.ts                     # DOM, общ SPIN, rAF цикъл, статистики
├── compare.css
├── shared/                     # config, rng, engine, stats (общи за двете версии)
├── webgl/                      # glUtils.ts + WebGLSlot.ts (WebGL1, GLSL ES 1.00)
└── pixi/PixiSlot.ts            # PixiJS v8 версията
COMPARISON.md                   # подробно сравнение, LOC, bundle, измерени stats
```

Подробностите (архитектура, брой редове, draw calls, WebGL1 vs WebGL2, изводи) са в [`COMPARISON.md`](./COMPARISON.md).

---

# Сравнение: Plane Race (`/planes.html`)

Втора сравнителна страница: самолетно състезание с видео фон на буря и гъст дъжд, 5 самолета, 4 падат от мълнии и 1 стига финала. На голям екран с превключвател **Raw WebGL1 / PixiJS v8** (по подразбиране raw), с обща симулация (`RaceSim`) и live статистики за активната технология.

```powershell
pnpm dev
# отвори http://localhost:5173/planes.html
```

- Избираш самолет с бутоните 1–5, **START RACE** пуска рунд, **AUTO: ON/OFF** пуска следващите автоматично.
- `public/assets/storm.mp4` (Mixkit #20749, буряви облаци) и `public/assets/rain.mp4` (Mixkit #28087, Grey_Coast_Media, дъжд — наслагва се с additive blending) — видео фон; 720p, Mixkit Restricted License — лична употреба. `public/assets/planes/plane-*.svg` — самолетите.

Структура:

```
planes.html                     # Vite entry за Plane Race
src/planes/
├── main.ts                     # DOM, избор на самолет, AUTO, rAF цикъл, статистики
├── planes.css
├── shared/                     # config.ts, race.ts (engine + sim), canvases.ts
├── webgl/WebGLRace.ts          # WebGL1 рендерер (видео текстура, дъжд, мълнии)
└── pixi/PixiRace.ts            # PixiJS v8 рендерер (VideoSource, Sprite, Graphics, Text)
PLANES.md                       # подробности: архитектура, LOC, draw calls, видео лиценз
```

Подробностите са в [`PLANES.md`](./PLANES.md).