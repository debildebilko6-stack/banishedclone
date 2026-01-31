import * as THREE from 'three';
import { Inputs } from '../utils/Inputs';
import { Resource, ResourceType } from './Resource';
import { Stockpile } from './Building';

export class Player {
    public mesh: THREE.Group;
    public inventory: { [key in ResourceType]?: number } = {};

    // Stats
    public health: number = 100;
    public hunger: number = 100;
    public temperature: number = 50;

    private model: THREE.Mesh;
    private inputs: Inputs;
    private speed: number = 10;
    // private velocity: THREE.Vector3 = new THREE.Vector3(); // Commented out to silence lint

    constructor(scene: THREE.Scene, inputs: Inputs) {
        this.inputs = inputs;
        this.mesh = new THREE.Group();
        this.mesh.position.y = 0; // Ground level

        // Simple Player Model (Capsule-like)
        const geometry = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
        const material = new THREE.MeshStandardMaterial({ color: 0xff0000 }); // Red player
        this.model = new THREE.Mesh(geometry, material);
        this.model.castShadow = true;
        this.model.receiveShadow = true;
        this.model.position.y = 1.0; // Total height 2 (1 cyl + 2*0.5 radius), so center at 1.0

        // Add "eyes" to indicate forward direction
        const eyeGeo = new THREE.BoxGeometry(0.1, 0.1, 0.2);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
        const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
        leftEye.position.set(-0.15, 0.8, 0.3);
        rightEye.position.set(0.15, 0.8, 0.3);
        this.model.add(leftEye);
        this.model.add(rightEye);

        this.mesh.add(this.model);
        scene.add(this.mesh);
    }

    public update(deltaTime: number, cameraForward: THREE.Vector3, cameraRight: THREE.Vector3, isRightClick: boolean, isLeftClick: boolean): void {
        const inputZ = this.inputs.getAxis('KeyS', 'KeyW') + this.inputs.getAxis('ArrowDown', 'ArrowUp'); // Forward/Back
        const inputX = this.inputs.getAxis('KeyA', 'KeyD') + this.inputs.getAxis('ArrowLeft', 'ArrowRight'); // Left/Right

        if (inputZ === 0 && inputX === 0) return;

        const moveDir = new THREE.Vector3();

        if (isRightClick) {
            // RMB Held: Strafing / Moving relative to Camera
            // CameraController usually rotates player Y if RMB held, so Camera Fwd == Player Fwd roughly
            moveDir.addScaledVector(cameraForward, inputZ);
            moveDir.addScaledVector(cameraRight, inputX);
        } else if (isLeftClick) {
            // LMB Held: Free Look
            // Move relative to PLAYER'S current facing, NOT Camera
            // Do NOT rotate player

            const playerForward = new THREE.Vector3();
            this.mesh.getWorldDirection(playerForward);
            playerForward.y = 0; playerForward.normalize();

            // Calculate Player's Right vector
            const playerRight = new THREE.Vector3().crossVectors(playerForward, new THREE.Vector3(0, 1, 0));

            // Standard tank-like move relative to self
            moveDir.addScaledVector(playerForward, inputZ);
            moveDir.addScaledVector(playerRight, inputX); // Strafe relative to self

        } else {
            // No Mouse: Standard 3rd Person
            // Move relative to Camera
            // Rotate Player to face movement

            moveDir.addScaledVector(cameraForward, inputZ);
            moveDir.addScaledVector(cameraRight, inputX);

            if (moveDir.lengthSq() > 0.001) {
                const targetRotation = Math.atan2(moveDir.x, moveDir.z);

                // Shortest angle interpolation
                let diff = targetRotation - this.mesh.rotation.y;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;

                this.mesh.rotation.y += diff * 15 * deltaTime; // Quick turn
            }
        }

        if (moveDir.lengthSq() > 0) {
            moveDir.normalize();
            this.mesh.position.addScaledVector(moveDir, this.speed * deltaTime);
        }
    }

    public updateStats(deltaTime: number, tempModifier: number): void {
        // Hunger defaults to -1 per 30 real seconds
        this.hunger -= (deltaTime / 30) * 10; // Scaled for demo speed

        // Temperature trends towards modifier
        // If winter/night, tempModifier will be low.
        this.temperature += (tempModifier - this.temperature) * deltaTime * 0.5;

        if (this.hunger <= 0) {
            this.hunger = 0;
            this.health -= deltaTime * 1; // Starvation damage
        }

        if (this.temperature < 20) {
            this.health -= deltaTime * 1; // Freezing damage
        }
    }

    public checkInteraction(resources: Resource[]): void {
        if (this.inputs.isKeyDown('KeyE')) {
            // Find nearest resource
            let nearest: Resource | null = null;
            let minDistSq = Infinity;
            const interactRadiusSq = 3 * 3; // 3 units radius

            for (const res of resources) {
                if (!res.mesh.visible) continue;

                const distSq = this.mesh.position.distanceToSquared(res.mesh.position);
                if (distSq < interactRadiusSq && distSq < minDistSq) {
                    minDistSq = distSq;
                    nearest = res;
                }
            }

            if (nearest) {
                const gathered = nearest.interact();
                if (gathered > 0) {
                    const current = this.inventory[nearest.type] || 0;
                    this.inventory[nearest.type] = current + gathered;
                    console.log(`Gathered ${gathered} ${nearest.type}. Total: ${this.inventory[nearest.type]}`);
                }
            }
        }
    }

    public checkStockpileInteraction(stockpiles: Stockpile[]): void {
        // Auto deposit when close
        const depositRadiusSq = 4 * 4;

        for (const stockpile of stockpiles) {
            const distSq = this.mesh.position.distanceToSquared(stockpile.mesh.position);
            if (distSq < depositRadiusSq) {
                // Check if we have anything to deposit
                const hasItems = Object.values(this.inventory).some(v => (v || 0) > 0);
                if (hasItems) {
                    stockpile.deposit(this.inventory);
                    this.inventory = {}; // Clear inventory
                    console.log('Deposited items to stockpile');
                }
            }
        }
    }
}
