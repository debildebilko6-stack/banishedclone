import * as THREE from 'three';

export enum BuildingType {
    WOODEN_HOUSE = 'Wooden House',
    STORAGE_BARN = 'Storage Barn',
    STOCKPILE = 'Stockpile',
    WOODCUTTER_HUT = 'Woodcutter Hut'
}

export class BuildingSystem {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private ghostModel: THREE.Group | null = null;
    private isPlacing: boolean = false;
    private currentType: BuildingType | null = null;

    private raycaster: THREE.Raycaster = new THREE.Raycaster();
    private mouse: THREE.Vector2 = new THREE.Vector2();
    private ground: THREE.Mesh | null = null;

    constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
        this.scene = scene;
        this.camera = camera;

        // Find ground mesh for raycasting
        scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.PlaneGeometry) {
                this.ground = obj;
            }
        });

        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('mousedown', (e) => this.onMouseDown(e));
    }

    public startPlacement(type: BuildingType): void {
        this.cancelPlacement();
        this.isPlacing = true;
        this.currentType = type;

        // Create ghost model
        this.ghostModel = new THREE.Group();
        let geometry: THREE.BufferGeometry;
        let material = new THREE.MeshStandardMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.4
        });

        switch (type) {
            case BuildingType.STOCKPILE:
                geometry = new THREE.BoxGeometry(4, 0.2, 4);
                break;
            case BuildingType.STORAGE_BARN:
                geometry = new THREE.BoxGeometry(4, 3, 4);
                break;
            case BuildingType.WOODEN_HOUSE:
                geometry = new THREE.BoxGeometry(2, 1.5, 2);
                break;
            case BuildingType.WOODCUTTER_HUT:
                geometry = new THREE.BoxGeometry(2.5, 1.2, 2.5);
                break;
            default:
                geometry = new THREE.BoxGeometry(2, 2, 2);
        }

        const mesh = new THREE.Mesh(geometry, material);
        // Casting to any to access geometry parameters Safely in TS
        const height = (geometry as any).parameters?.height || 0.1;
        mesh.position.y = height / 2;
        this.ghostModel.add(mesh);
        this.scene.add(this.ghostModel);
    }

    public cancelPlacement(): void {
        if (this.ghostModel) {
            this.scene.remove(this.ghostModel);
            this.ghostModel = null;
        }
        this.isPlacing = false;
        this.currentType = null;
    }

    private onMouseMove(event: MouseEvent): void {
        if (!this.isPlacing || !this.ghostModel || !this.ground) return;

        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.ground);

        if (intersects.length > 0) {
            const point = intersects[0].point;
            // Snapping to grid 1x1
            this.ghostModel.position.set(
                Math.round(point.x),
                0,
                Math.round(point.z)
            );
        }
    }

    private onMouseDown(event: MouseEvent): void {
        if (!this.isPlacing || event.button !== 0) return; // Only left click

        if (this.ghostModel) {
            this.placeBuilding(this.ghostModel.position.clone());
            this.cancelPlacement();
        }
    }

    private placeBuilding(position: THREE.Vector3): void {
        // This will be expanded in GameScene to register with lists
        const event = new CustomEvent('place-building', {
            detail: {
                type: this.currentType,
                position: position
            }
        });
        window.dispatchEvent(event);
    }

    public getIsPlacing(): boolean {
        return this.isPlacing;
    }
}
