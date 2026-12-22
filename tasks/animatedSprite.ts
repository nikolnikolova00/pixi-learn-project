// import { AnimatedSprite, Application, Assets, Texture } from "pixi.js"

// import './style.css';

// (async () => {
//   const app = new Application();
//   await app.init({
//     background: '#1099bb',
//     resizeTo: window,
//   });

//   document.body.appendChild(app.canvas);
  
//   await Assets.load('https://pixijs.com/assets/spritesheet/fighter.json');

//   const frames = [];

//   for ( let i = 0; i < 30; i ++) {
//     const name = `rollSequence00${i < 10 ? '0' + i : i}.png`;
//     frames.push(Texture.from(name));
//   };

//   const animation = new AnimatedSprite(frames);

//   animation.x = app.screen.width / 2;
//   animation.y = app.screen.height / 2;
//   animation.anchor.set(0.5);

//   animation.animationSpeed = 0.5;

//   animation.play();

//   app.stage.addChild(animation);



// SECOND 

//   const sheet = await Assets.load('/assets/digits.json');

//   const animation = new AnimatedSprite(sheet.animations['count-up']);

//   animation.anchor.set(0.5);
//   animation.x = app.screen.width / 2;
//   animation.y = app.screen.height / 2;

//   animation.animationSpeed = 0.05;
//   animation.scale.set(3);
//   animation.play();

//   app.stage.addChild(animation);

//   animation.eventMode = 'static';
//   animation.cursor = 'pointer';

//   let up = true;

//   animation.on('pointertap', () => {
//     up = !up;
//     animation.textures = sheet.animations[up ? 'count-up' : 'count-down'];
//     animation.gotoAndPlay(0)
//   })

// })();