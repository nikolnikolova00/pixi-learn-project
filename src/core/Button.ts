import { Container, Graphics, Text } from "pixi.js";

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

        this.on('pointerover', () => !this._disabled && this.scale.set(1.05));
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
        this._disabled = value;
        this.alpha = value ? 0.5 : 1;
        this.cursor = value ? 'default' : 'pointer';
    }

    setLabel(text: string): void {
        this.labelText.text = text;
    }
}