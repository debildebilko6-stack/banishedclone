export class Inputs {
    public keys: { [key: string]: boolean } = {};

    constructor() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
        });
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }

    public isKeyDown(code: string): boolean {
        return !!this.keys[code];
    }

    public getAxis(negative: string, positive: string): number {
        return (this.isKeyDown(positive) ? 1 : 0) - (this.isKeyDown(negative) ? 1 : 0);
    }
}
