import { GameScene } from './scenes/GameScene';

export class Game {
    private previousTime: number = 0;
    private gameScene: GameScene;

    constructor() {
        this.gameScene = new GameScene();
    }

    public start(): void {
        window.addEventListener('resize', this.onWindowResize.bind(this));
        this.gameScene.mount(document.getElementById('app')!);

        requestAnimationFrame(this.step.bind(this));
    }

    private step(time: number): void {
        const timeSeconds = time * 0.001;
        const deltaTime = timeSeconds - this.previousTime;
        this.previousTime = timeSeconds;

        this.gameScene.update(deltaTime);

        requestAnimationFrame(this.step.bind(this));
    }

    private onWindowResize(): void {
        this.gameScene.onResize();
    }
}
