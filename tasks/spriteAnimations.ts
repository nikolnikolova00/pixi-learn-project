// import { Application, Assets, Sprite } from "pixi.js"

// import './style.css';

// (async () => {
//   const app = new Application();
//   await app.init({
//     background: '#1099bb',
//     resizeTo: window,
//   });

//   document.body.appendChild(app.canvas);
  
//   const texture = await Assets.load('https://pixijs.com/assets/bunny.png');
//   const bunny = new Sprite(texture);

//   bunny.anchor.set(0.5)

//   bunny.x = app.screen.width / 2;
//   bunny.y = app.screen.height / 2;

//   app.stage.addChild(bunny);

//   app.ticker.add((time) => {
//     bunny.rotation += 0.2 * time.deltaTime;
//   });

//   const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff];

//   for ( let i = 0; i < 5; i++) {
//     const bunnySprite = new Sprite(texture);

//     bunnySprite.anchor.set(0.5);
//     bunnySprite.x = 120 + i * 120;
//     bunnySprite.y = app.screen.height / 2;

//     bunnySprite.scale.set(1 + i * 0.6);
//     bunnySprite.tint = colors[i];
//     bunnySprite.alpha = 0.4 + i * 0.15;

//     app.stage.addChild(bunnySprite);
//   }

// })();