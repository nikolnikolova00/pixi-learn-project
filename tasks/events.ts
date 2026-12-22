// import { Application, Graphics, Text } from "pixi.js"

// import './style.css';

// (async () => {
//   const app = new Application();
//   await app.init({
//     background: '#1099bb',
//     resizeTo: window,
//   });

//   document.body.appendChild(app.canvas);
  
//   const button = new Graphics();

//   button.roundRect(-80, -30, 160, 60, 12).fill(0x2ecc71);
//   button.x = app.screen.width / 2;
//   button.y = app.screen.height - 100;

//   button.eventMode = 'static';
//   button.cursor = 'pointer';

//   app.stage.addChild(button);

//   const label = new Text({
//     text: 'STOP SPIN',
//     style: { fill: '#ffffff', fontSize: 28, fontFamily: 'Arial'}
//   });

//   label.anchor.set(0.5);
  
//   button.addChild(label);

//   button.on('pointerover', () => {
//     button.scale.set(1.05);
//   })

//   button.on('pointerout', () => {
//     button.scale.set(1);
//   });

//   const counterText = new Text({
//     text: 'Кликове: 0',
//     style: { fill: '#ffffff', fontSize: 24, fontFamily: 'Arial'},
//   });

//   counterText.x = 16;
//   counterText.y = 16;

//   app.stage.addChild(counterText);


//   const box = new Graphics();
//   box.rect(-50, -50, 100, 100).fill(0xffcc00);
//   box.x = app.screen.width / 2;
//   box.y = app.screen.height / 2;

//   app.stage.addChild(box)

//   let clicks = 0;
//   let spinning = true;

//   app.ticker.add((time) => {
//     if ( spinning ) box.rotation += 0.02 * time.deltaTime;
//   });

//   button.on('pointertap', () => {
//     clicks++;
//     counterText.text = `Кликове: ${clicks}`;
//     spinning ? label.text = 'SPIN' : label.text = 'STOP SPIN'; 
//     spinning = !spinning;
//   })
// })();