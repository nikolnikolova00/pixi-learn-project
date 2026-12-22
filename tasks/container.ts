// import { Application, Container, Graphics } from "pixi.js"

// import './style.css';

// (async () => {
//   const app = new Application();
//   await app.init({
//     background: '#1099bb',
//     resizeTo: window,
//   });

//   document.body.appendChild(app.canvas);
  
//   const reel = new Container();

//   reel.x = app.screen.width / 2;
//   reel.y = app.screen.height / 2;
//   reel.alpha = 0.6;
//   reel.scale.set(1.2)

//   app.stage.addChild(reel)

//   const colors = [0xffcc00, 0xff3366, 0x2ecc71];

//   colors.forEach((color, i ) => {
//     const sym = new Graphics();
//     sym.roundRect(-50, -50, 100, 100, 12).fill(color);
//     sym.y = i * 110 - 110;
//     reel.addChild(sym);
//   })

//   app.ticker.add((time) => {
//     reel.rotation += 0.01 * time.deltaTime;
//   })
// })();