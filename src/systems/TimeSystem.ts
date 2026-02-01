export enum Season {
    SPRING = 'Spring',
    SUMMER = 'Summer',
    AUTUMN = 'Autumn',
    WINTER = 'Winter'
}

export class TimeSystem {
    public totalTime: number = 0;
    public dayTime: number = 6; // Start at 6:00 AM
    public day: number = 1;
    public season: Season = Season.SPRING;

    // Config
    private readonly DAY_DURATION = 600; // 10 minutes in seconds
    private readonly NIGHT_SPEED_MULTIPLIER = 10; // 10x speed at night
    private readonly SEASON_DURATION = 3; // 3 Days per season
    private readonly SEASONS = [Season.SPRING, Season.SUMMER, Season.AUTUMN, Season.WINTER];

    constructor() { }

    public update(deltaTime: number): void {
        this.totalTime += deltaTime;

        // Update Day Time (0-24 hours)
        // deltaTime is in seconds.
        // Real seconds per game hour = DAY_DURATION / 24;
        const gameHoursPerRealSecond = 24 / this.DAY_DURATION;

        let speed = 1.0;
        if (this.isNight()) {
            speed = this.NIGHT_SPEED_MULTIPLIER;
        }

        this.dayTime += deltaTime * gameHoursPerRealSecond * speed;

        if (this.dayTime >= 24) {
            this.dayTime = 0;
            this.advanceDay();
        }
    }

    private advanceDay(): void {
        this.day++;
        console.log(`Day ${this.day} start!`);

        // Check Season
        const seasonIndex = Math.floor((this.day - 1) / this.SEASON_DURATION) % 4;
        const newSeason = this.SEASONS[seasonIndex];
        if (newSeason !== this.season) {
            this.season = newSeason;
            console.log(`Season changed to ${this.season}`);
        }
    }

    public getSunPosition(): { x: number, y: number, z: number } {
        // Simple arc from East (-X) to West (+X) or similar
        // 6 AM = Rise, 12 = Zenith, 18 = Set
        // Normalize time 6-18 to 0-PI

        // Let's say Sun moves on Z plane for now, rising East (positive X) setting West (negative X)
        // Mapping 0-24h to 0-2PI angle
        // Noon (12) should be higest point.

        const angle = (this.dayTime / 24) * Math.PI * 2; // 0 to 2PI
        // Offset so 12:00 is top (PI/2)
        // 12 -> PI/2
        // 6 -> 0
        // 18 -> PI
        // 0/24 -> -PI/2 (Midnight) (Bottom)

        const displayAngle = angle - Math.PI / 2;

        const radius = 100;
        const y = Math.sin(displayAngle) * radius;
        const x = Math.cos(displayAngle) * radius; // Cycles X axis

        return { x, y, z: 20 }; // Slight Z offset
    }

    public getLightIntensity(): number {
        // 1.0 at noon, 0 at night
        if (this.dayTime > 5 && this.dayTime < 19) {
            // Day
            // Peak at 12
            const distFromNoon = Math.abs(12 - this.dayTime);
            const intensity = 1 - (distFromNoon / 7); // 7 hours from noon = 5am/19pm = 0
            return Math.max(0, intensity);
        }
        return 0; // Night
    }

    public isNight(): boolean {
        return this.dayTime >= 22 || this.dayTime < 6;
    }
}
