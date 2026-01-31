import * as THREE from 'three';
import { ResourceType } from './Resource';

export abstract class Animal {
    public mesh: THREE.Group;
    public hp: number = 10;
    public isDead: boolean = false;

    protected scene: THREE.Scene;
    protected speed: number = 2;
    protected wanderTarget: THREE.Vector3 | null = null;
    protected waitTimer: number = 0;

    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        this.scene = scene;
        this.mesh = new THREE.Group();
        this.mesh.position.copy(position);

        const model = this.createModel();
        this.mesh.add(model);
        scene.add(this.mesh);
    }

    protected abstract createModel(): THREE.Object3D;

    public update(deltaTime: number): void {
        if (this.isDead) return;
        this.updateAI(deltaTime);
    }

    protected updateAI(deltaTime: number): void {
        if (this.waitTimer > 0) {
            this.waitTimer -= deltaTime;
            return;
        }

        if (!this.wanderTarget) {
            this.setNewWanderTarget();
        } else {
            const distSq = this.mesh.position.distanceToSquared(this.wanderTarget);
            if (distSq < 1) {
                this.wanderTarget = null;
                this.waitTimer = 2 + Math.random() * 3;
            } else {
                const dir = new THREE.Vector3().subVectors(this.wanderTarget, this.mesh.position).normalize();
                this.mesh.position.addScaledVector(dir, this.speed * deltaTime);

                // Look at target
                const lookAtPos = this.wanderTarget.clone();
                lookAtPos.y = this.mesh.position.y;
                this.mesh.lookAt(lookAtPos);
            }
        }
    }

    protected setNewWanderTarget(): void {
        const x = this.mesh.position.x + (Math.random() - 0.5) * 20;
        const z = this.mesh.position.z + (Math.random() - 0.5) * 20;
        this.wanderTarget = new THREE.Vector3(x, 0, z);
    }

    public takeDamage(amount: number): void {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.die();
        }
    }

    protected die(): void {
        this.isDead = true;
        this.mesh.rotation.z = Math.PI / 2; // Flip on side
        this.mesh.position.y = 0.2;
    }

    public abstract getLoot(): { [key in ResourceType]?: number };
}

export class Deer extends Animal {
    protected createModel(): THREE.Object3D {
        const group = new THREE.Group();

        // Body
        const bodyGeo = new THREE.BoxGeometry(0.8, 1, 1.5);
        const brownMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
        const body = new THREE.Mesh(bodyGeo, brownMat);
        body.position.y = 1;
        group.add(body);

        // Neck & Head
        const headGeo = new THREE.BoxGeometry(0.4, 0.4, 0.6);
        const head = new THREE.Mesh(headGeo, brownMat);
        head.position.set(0, 1.8, 0.8);
        group.add(head);

        // Antlers
        const antlerMat = new THREE.MeshStandardMaterial({ color: 0xdeb887 });
        const leftAntler = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), antlerMat);
        leftAntler.position.set(-0.2, 2.2, 0.8);
        const rightAntler = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), antlerMat);
        rightAntler.position.set(0.2, 2.2, 0.8);
        head.add(leftAntler);
        head.add(rightAntler);

        // Legs
        const legGeo = new THREE.BoxGeometry(0.15, 0.8, 0.15);
        const legPositions = [
            [-0.3, 0.4, 0.5], [0.3, 0.4, 0.5],
            [-0.3, 0.4, -0.5], [0.3, 0.4, -0.5]
        ];
        legPositions.forEach(p => {
            const leg = new THREE.Mesh(legGeo, brownMat);
            leg.position.set(p[0], p[1], p[2]);
            group.add(leg);
        });

        return group;
    }

    public getLoot(): { [key in ResourceType]?: number } {
        return {
            [ResourceType.VENISON]: 5,
            [ResourceType.LEATHER]: 2
        };
    }
}
