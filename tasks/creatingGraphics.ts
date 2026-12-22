//   const circle = new Graphics();

//   circle.circle(0, 0, 60).fill(0xffffff);
//   circle.arc(0, 0, 60, 0, Math.PI).fill(0xff3366); 

//   // circle.circle(0, 0, 60).fill(0xff3366);
//   circle.x = (app.screen.width / 2) + 300;
//   circle.y = app.screen.height / 2;

//   app.stage.addChild(circle)

//     app.ticker.add((time) => {
//     box.rotation += 0.02 * time.deltaTime;
//     circle.rotation += 0.02 * time.deltaTime;
//   });

// MAIN

// import { Application, Graphics } from "pixi.js"

// import './style.css';

// (async () => {
//   const app = new Application();
//   await app.init({
//     background: '#1099bb',
//     resizeTo: window,
//   });

//   document.body.appendChild(app.canvas);

//   // Graphics се използва за рисуване на форма. New API from v8
//   const box = new Graphics();

//   box.rect(0, 0, 120, 120).fill(0xffcc00);
//   box.x = app.screen.width / 2;
//   box.y = app.screen.height / 2;
//   // Мести точката на въртене в центъра на квадрата.
//   box.pivot.set(60,60);

//   // Добавя елемента към сцената
//   app.stage.addChild(box);

//   // render loop. time.deltaTime прави независима от FPS анимация.
//   app.ticker.add((time) => {
//     box.rotation += 0.02 * time.deltaTime;
//   });
// })();