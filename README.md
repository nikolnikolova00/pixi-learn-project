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
├── src/
│   ├── main.ts         # входна точка на приложението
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