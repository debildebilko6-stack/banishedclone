import * as THREE from 'three';

export enum WeatherType {
    CLEAR = 'Clear',
    RAIN = 'Rain',
    SNOW = 'Snow'
}

export class WeatherSystem {
    public currentWeather: WeatherType = WeatherType.CLEAR;
    private scene: THREE.Scene;
    private particles: THREE.Points | null = null;

    constructor(scene: THREE.Scene) {
        this.scene = scene;
    }

    public setWeather(type: WeatherType): void {
        if (this.currentWeather === type) return;

        this.currentWeather = type;
        this.createParticles(type);
        console.log(`Weather changed to ${type}`);
    }

    private createParticles(type: WeatherType): void {
        // Remove old particles
        if (this.particles) {
            this.scene.remove(this.particles);
            this.particles.geometry.dispose();
            (this.particles.material as THREE.Material).dispose();
            this.particles = null;
        }

        if (type === WeatherType.CLEAR) return;

        const particleCount = type === WeatherType.RAIN ? 1500 : 1000;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const velocities = [];

        for (let i = 0; i < particleCount; i++) {
            positions.push(
                (Math.random() - 0.5) * 100, // x
                Math.random() * 40,          // y
                (Math.random() - 0.5) * 100  // z
            );

            // Velocity
            if (type === WeatherType.RAIN) {
                velocities.push(0, -0.5 - Math.random() * 0.5, 0);
            } else { // Snow
                velocities.push(
                    (Math.random() - 0.5) * 0.1, // Drift
                    -0.05 - Math.random() * 0.1, // Fall slow
                    (Math.random() - 0.5) * 0.1
                );
            }
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(velocities, 3));

        const material = new THREE.PointsMaterial({
            color: type === WeatherType.RAIN ? 0xaaaaaa : 0xffffff,
            size: type === WeatherType.RAIN ? 0.2 : 0.4,
            transparent: true,
            opacity: 0.8
        });

        this.particles = new THREE.Points(geometry, material);
        this.scene.add(this.particles);
    }

    public update(_deltaTime: number): void {
        if (!this.particles || this.currentWeather === WeatherType.CLEAR) return;

        const positions = this.particles.geometry.attributes.position.array as Float32Array;
        const velocities = this.particles.geometry.attributes.velocity.array as Float32Array;

        for (let i = 0; i < positions.length; i += 3) {
            // Update Y
            positions[i + 1] += velocities[i + 1];

            // Update X/Z (Snow drift)
            positions[i] += velocities[i];
            positions[i + 2] += velocities[i + 2];

            // Reset if below ground
            if (positions[i + 1] < 0) {
                positions[i + 1] = 40;
                positions[i] = (Math.random() - 0.5) * 100;
                positions[i + 2] = (Math.random() - 0.5) * 100;
            }
        }

        this.particles.geometry.attributes.position.needsUpdate = true;
    }
}
