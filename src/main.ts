import { Text } from "pixi.js"

import './style.css';
import { Game } from "./core/Game";
import { Button } from "./core/Button";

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

  const button = new Button('SPIN');

  button.x = game.app.screen.width / 2;
  button.y = game.app.screen.height - 100;

  game.uiLayer.addChild(button);

  button.on('pressed', () => {
  console.log('clicked');
  });

})();