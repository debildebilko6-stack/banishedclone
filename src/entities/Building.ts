import * as THREE from 'three';
import { ResourceType } from './Resource';

export abstract class Building {
    public mesh: THREE.Group;
    public isUnderConstruction: boolean = false;
    public constructionProgress: number = 0; // 0 to 100
    public requiredResources: { [key in ResourceType]?: number } = {};
    public currentResources: { [key in ResourceType]?: number } = {};

    protected model: THREE.Object3D;
    protected scene: THREE.Scene;
    private uiGroup: THREE.Group;
    private uiSprite: THREE.Sprite | null = null;

    constructor(scene: THREE.Scene, position: THREE.Vector3, isUnderConstruction: boolean = false) {
        this.scene = scene;
        this.mesh = new THREE.Group();
        this.mesh.position.copy(position);
        this.isUnderConstruction = isUnderConstruction;

        this.uiGroup = new THREE.Group();
        this.uiGroup.position.set(0, 3, 0); // Above building
        this.mesh.add(this.uiGroup);

        if (this.isUnderConstruction) {
            this.model = this.createFoundationModel();
            this.updateUI();
        } else {
            this.model = this.createModel();
        }

        this.mesh.add(this.model);
        scene.add(this.mesh);
    }

    protected abstract createModel(): THREE.Object3D;

    protected createFoundationModel(): THREE.Object3D {
        const group = new THREE.Group();

        // Base outline (dirt/marked area)
        const baseGeo = new THREE.BoxGeometry(4, 0.05, 4);
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x554433,
            transparent: true,
            opacity: 0.7
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        group.add(base);

        // Corner markers (wooden stakes)
        const stakeGeo = new THREE.BoxGeometry(0.1, 0.4, 0.1);
        const stakeMat = new THREE.MeshStandardMaterial({ color: 0x4a3c2c });

        const positions = [[1.9, 1.9], [1.9, -1.9], [-1.9, 1.9], [-1.9, -1.9]];
        positions.forEach(p => {
            const stake = new THREE.Mesh(stakeGeo, stakeMat);
            stake.position.set(p[0], 0.2, p[1]);
            group.add(stake);
        });

        return group;
    }

    public completeConstruction(): void {
        this.isUnderConstruction = false;
        this.mesh.remove(this.model);
        this.model = this.createModel();
        this.mesh.add(this.model);

        // Remove UI
        if (this.uiSprite) {
            this.uiGroup.remove(this.uiSprite);
            this.uiSprite = null;
        }

        // Initialize features if its a house
        if (this instanceof WoodenHouse) {
            (this as any).initVillageFeature();
        }
    }

    public updateUI(): void {
        if (!this.isUnderConstruction) return;

        // Remove old sprite
        if (this.uiSprite) {
            this.uiGroup.remove(this.uiSprite);
        }

        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const ctx = canvas.getContext('2d')!;

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.rect(10, 10, 236, 108);
        ctx.fill();

        // Resources
        ctx.fillStyle = 'white';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';

        let yOffset = 40;
        let allDelivered = true;
        for (const [type, req] of Object.entries(this.requiredResources)) {
            const current = this.currentResources[type as ResourceType] || 0;
            ctx.fillText(`${type}: ${current}/${req}`, 128, yOffset);
            yOffset += 25;
            if (current < (req || 0)) allDelivered = false;
        }

        // Progress Bar
        if (allDelivered) {
            ctx.fillStyle = '#444';
            ctx.fillRect(40, 90, 176, 20);
            ctx.fillStyle = '#4caf50';
            ctx.fillRect(40, 90, 176 * (this.constructionProgress / 100), 20);
            ctx.strokeStyle = 'white';
            ctx.strokeRect(40, 90, 176, 20);
        } else {
            ctx.fillStyle = '#aaa';
            ctx.font = 'italic 16px Arial';
            ctx.fillText('Waiting for materials...', 128, 105);
        }

        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({ map: texture });
        this.uiSprite = new THREE.Sprite(material);
        this.uiSprite.scale.set(3, 1.5, 1);
        this.uiGroup.add(this.uiSprite);
    }
}

export class Stockpile extends Building {
    public storage: { [key in ResourceType]?: number } = {};

    // Visual representation of stored items
    private storageVis: THREE.Group;

    constructor(scene: THREE.Scene, position: THREE.Vector3, isUnderConstruction: boolean = false) {
        super(scene, position, isUnderConstruction);
        this.storageVis = new THREE.Group();
        this.mesh.add(this.storageVis);

        if (isUnderConstruction) {
            this.requiredResources = { [ResourceType.WOOD]: 10 };
        }
    }

    protected createModel(): THREE.Object3D {
        // A simple pallet or marked area
        const geometry = new THREE.BoxGeometry(4, 0.2, 4);
        const material = new THREE.MeshStandardMaterial({ color: 0x8B4513 }); // Wood color
        const base = new THREE.Mesh(geometry, material);
        base.position.y = 0.1;
        return base;
    }

    public deposit(resources: { [key in ResourceType]?: number }): void {
        let totalDeposited = 0;
        for (const [type, amount] of Object.entries(resources)) {
            const rType = type as ResourceType;
            if (!amount) continue;

            const current = this.storage[rType] || 0;
            this.storage[rType] = current + amount;
            totalDeposited += amount;

            // Update visuals (simple stack of crates?)
            this.updateVisuals();
        }
    }

    private updateVisuals(): void {
        // Clear old visuals
        while (this.storageVis.children.length > 0) {
            this.storageVis.remove(this.storageVis.children[0]);
        }

        // Simple visualization: 1 crate per 5 items
        let count = 0;
        const totalItems = Object.values(this.storage).reduce((a, b) => (a || 0) + (b || 0), 0) || 0;
        const crates = Math.floor(totalItems / 5);

        for (let i = 0; i < crates; i++) {
            const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
            const mat = new THREE.MeshStandardMaterial({ color: 0xDEB887 });
            const crate = new THREE.Mesh(geo, mat);

            // Randomish stacking
            crate.position.set(
                (Math.random() - 0.5) * 3,
                0.5 + (i * 0.1), // minimal height diff
                (Math.random() - 0.5) * 3
            );
            this.storageVis.add(crate);
            count++;
            if (count > 20) break; // Limit visuals
        }
    }
}

export class WoodenHouse extends Building {
    private interiorLight: THREE.PointLight | null = null;
    private smokeVis: THREE.Group | null = null;
    private consumptionTimer: number = 0;

    constructor(scene: THREE.Scene, position: THREE.Vector3, isUnderConstruction: boolean = false) {
        super(scene, position, isUnderConstruction);
        if (isUnderConstruction) {
            this.requiredResources = {
                [ResourceType.WOOD]: 15,
                [ResourceType.STONE]: 5
            };
        } else {
            this.initVillageFeature();
        }
    }

    private initVillageFeature(): void {
        // Interior light for windows
        this.interiorLight = new THREE.PointLight(0xffaa44, 0, 5);
        this.interiorLight.position.set(0, 1, 0);
        this.mesh.add(this.interiorLight);

        // Chimney Smoke visibility (simple particles)
        this.smokeVis = new THREE.Group();
        this.smokeVis.position.set(0.6, 2.2, 0); // Position at chimney
        this.mesh.add(this.smokeVis);
    }

    public update(deltaTime: number, isNight: boolean, isWinter: boolean, globalStockpile: any): void {
        if (this.isUnderConstruction) return;

        this.setNightMode(isNight, isWinter);

        if (isWinter && isNight) {
            this.consumptionTimer += deltaTime;
            if (this.consumptionTimer >= 60) { // Consume 1 firewood per minute (of real time)
                this.consumptionTimer = 0;
                // GameScene will handle the subtraction
                if (globalStockpile) {
                    const current = globalStockpile[ResourceType.FIREWOOD] || 0;
                    if (current > 0) {
                        globalStockpile[ResourceType.FIREWOOD] = current - 1;
                    }
                }
            }
        }

        // Smoke animation
        if (this.smokeVis && this.smokeVis.visible) {
            this.updateSmoke(deltaTime);
        }
    }

    private setNightMode(active: boolean, isWinter: boolean): void {
        if (this.interiorLight) {
            this.interiorLight.intensity = active ? 2 : 0;
        }

        if (this.smokeVis) {
            // Smoke only at night in winter (heating) or always at night?
            // User requested: "ako je zima lože vatru, koriste firewood, dim se vidi"
            this.smokeVis.visible = active && isWinter;
        }
    }

    private updateSmoke(deltaTime: number): void {
        // Simple random particles
        if (Math.random() < 0.1) {
            const geo = new THREE.SphereGeometry(0.1, 4, 4);
            const mat = new THREE.MeshStandardMaterial({
                color: 0x888888,
                transparent: true,
                opacity: 0.6
            });
            const p = new THREE.Mesh(geo, mat);
            p.position.set((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2);
            this.smokeVis!.add(p);
        }

        for (let i = this.smokeVis!.children.length - 1; i >= 0; i--) {
            const child = this.smokeVis!.children[i] as THREE.Mesh;
            child.position.y += deltaTime * 0.5;
            child.scale.multiplyScalar(1.02);
            const mat = child.material as THREE.MeshStandardMaterial;
            mat.opacity -= deltaTime * 0.3;
            if (mat.opacity <= 0) {
                this.smokeVis!.remove(child);
            }
        }
    }

    protected createModel(): THREE.Object3D {
        // House base
        const baseGeo = new THREE.BoxGeometry(2, 1.5, 2);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.75;

        // Roof
        const roofGeo = new THREE.ConeGeometry(1.8, 1, 4);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x5C4033 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 2;
        roof.rotation.y = Math.PI / 4;

        const mesh = base;
        mesh.add(roof);
        return mesh;
    }
}

export class StorageBarn extends Building {
    constructor(scene: THREE.Scene, position: THREE.Vector3, isUnderConstruction: boolean = false) {
        super(scene, position, isUnderConstruction);
        if (isUnderConstruction) {
            this.requiredResources = {
                [ResourceType.WOOD]: 30,
                [ResourceType.STONE]: 10
            };
        }
    }

    protected createModel(): THREE.Object3D {
        const baseGeo = new THREE.BoxGeometry(4, 3, 4);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0xA52A2A }); // Reddish barn
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 1.5;

        const roofGeo = new THREE.BoxGeometry(4.5, 0.5, 4.5);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 1.6;
        base.add(roof);

        return base;
    }
}

export class WoodcutterHut extends Building {
    constructor(scene: THREE.Scene, position: THREE.Vector3, isUnderConstruction: boolean = false) {
        super(scene, position, isUnderConstruction);
        if (isUnderConstruction) {
            this.requiredResources = {
                [ResourceType.WOOD]: 10,
                [ResourceType.STONE]: 5
            };
        }
    }

    protected createModel(): THREE.Object3D {
        const group = new THREE.Group();

        // Hut base (log cabin style)
        const baseGeo = new THREE.BoxGeometry(2.5, 1.2, 2.5);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x6b4423 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.6;
        group.add(base);

        // Roof
        const roofGeo = new THREE.ConeGeometry(2, 0.8, 4);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x4a321f });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 1.6;
        roof.rotation.y = Math.PI / 4;
        group.add(roof);

        // Chopping block
        const blockGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.4, 8);
        const blockMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
        const block = new THREE.Mesh(blockGeo, blockMat);
        block.position.set(1.2, 0.2, 1.2);
        group.add(block);

        return group;
    }
}
