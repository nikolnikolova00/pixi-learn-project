import { Application, Container } from "pixi.js";
import { GAME } from "../config";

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

    private update(_dt: number): void {};
};