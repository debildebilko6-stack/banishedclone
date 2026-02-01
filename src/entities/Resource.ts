import * as THREE from 'three';
import { Season } from '../systems/TimeSystem';

export enum ResourceType {
    WOOD = 'wood',
    STONE = 'stone',
    BERRY = 'berry',
    CROP = 'crop',
    IRON = 'iron',
    COAL = 'coal',
    LEATHER = 'leather',
    VENISON = 'venison',
    FIREWOOD = 'firewood',
    NONE = 'none'
}

export abstract class Resource {
    public mesh: THREE.Group;
    public type: ResourceType;
    public amount: number;
    protected model: THREE.Mesh;

    constructor(scene: THREE.Scene, position: THREE.Vector3, type: ResourceType, amount: number) {
        this.mesh = new THREE.Group();
        this.mesh.position.copy(position);
        this.type = type;
        this.amount = amount;
        this.model = this.createModel();
        this.model.castShadow = true;
        this.model.receiveShadow = true;
        this.mesh.add(this.model);
        scene.add(this.mesh);
    }

    protected abstract createModel(): THREE.Mesh;

    public updateSeason(_season: Season): void {
        // Default: do nothing
    }

    public interact(): number {
        // Placeholder for interaction logic (animation, etc)
        const gathered = Math.min(this.amount, 1);
        this.amount -= gathered;
        if (this.amount <= 0) {
            this.mesh.visible = false; // "Destroyed"
        }
        return gathered;
    }
}

export class Tree extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.WOOD, 5);
    }

    protected createModel(): THREE.Mesh {
        // Simple Tree: Brown cylinder trunk + Green cone top
        const group = new THREE.Group();

        // Trunk
        const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 1, 8);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 0.5;
        group.add(trunk);

        // Leaves
        const leavesGeo = new THREE.ConeGeometry(1.5, 3, 8);
        const leavesMat = new THREE.MeshStandardMaterial({ color: 0x228B22 });
        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.y = 2;
        group.add(leaves);

        // We return a "Mesh" type for the signature but it's really a group inside a group 
        // to match the abstract class structure. Let's adjust the base class if needed, 
        // or just return the trunk as the "main" mesh and attach leaves to it.
        // For simplicity, let's just merge them or use the trunk as the root.
        // Actually, let's just cheat and return the leaves as the "model" but keep both in the group.

        // Better approach: Abstract class expects a Mesh, but we can treat 'mesh' (the Group) as the main object
        // and createModel just returns the visual representation.
        // Let's create a container mesh to simplify types or cast it.

        // Returning trunk as the "main model" for raycasting purposes
        trunk.add(leaves);
        return trunk;
    }

    public updateSeason(season: Season): void {
        const leaves = this.model.children[0] as THREE.Mesh;
        if (leaves) {
            const material = leaves.material as THREE.MeshStandardMaterial;

            switch (season) {
                case Season.SPRING:
                    material.color.setHex(0x228B22); // Forest Green
                    break;
                case Season.SUMMER:
                    material.color.setHex(0x006400); // Dark Green
                    break;
                case Season.AUTUMN:
                    material.color.setHex(0xFF4500); // Orange/Red
                    break;
                case Season.WINTER:
                    material.color.setHex(0xFFFFFF); // White (Snow)
                    break;
            }
        }
    }
}

export class Rock extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.STONE, 3);
    }

    protected createModel(): THREE.Mesh {
        const geometry = new THREE.DodecahedronGeometry(0.8);
        const material = new THREE.MeshStandardMaterial({ color: 0x808080 });
        const rock = new THREE.Mesh(geometry, material);
        rock.position.y = 0.8;
        return rock;
    }
}

export class IronRock extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.IRON, 3);
    }

    protected createModel(): THREE.Mesh {
        const geometry = new THREE.DodecahedronGeometry(0.8);
        const material = new THREE.MeshStandardMaterial({
            color: 0x4a4a4a, // Darker than stone
            metalness: 0.8,
            roughness: 0.2
        });
        const rock = new THREE.Mesh(geometry, material);
        rock.position.y = 0.8;

        // Add metallic flecks
        for (let i = 0; i < 5; i++) {
            const fleckGeo = new THREE.SphereGeometry(0.1, 4, 4);
            const fleckMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 1 });
            const fleck = new THREE.Mesh(fleckGeo, fleckMat);
            fleck.position.set(
                (Math.random() - 0.5) * 1,
                (Math.random() - 0.5) * 1,
                (Math.random() - 0.5) * 1
            );
            rock.add(fleck);
        }

        return rock;
    }
}

export class CoalRock extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.COAL, 4);
    }

    protected createModel(): THREE.Mesh {
        const geometry = new THREE.DodecahedronGeometry(0.7);
        const material = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a, // Near black
            roughness: 1
        });
        const rock = new THREE.Mesh(geometry, material);
        rock.position.y = 0.7;
        return rock;
    }
}

export class BerryBush extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.BERRY, 5);
    }

    protected createModel(): THREE.Mesh {
        const bush = new THREE.Mesh(
            new THREE.SphereGeometry(0.5, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0x228B22 }) // Green
        );
        bush.position.y = 0.5;

        // Berries
        for (let i = 0; i < 5; i++) {
            const berry = new THREE.Mesh(
                new THREE.SphereGeometry(0.1, 4, 4),
                new THREE.MeshStandardMaterial({ color: 0xFF0000 }) // Red
            );
            berry.position.set(
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.8
            );
            bush.add(berry);
        }

        bush.castShadow = true;
        bush.receiveShadow = true;
        return bush;
    }
}

export class CropPlot extends Resource {
    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        super(scene, position, ResourceType.CROP, 10);
    }

    protected createModel(): THREE.Mesh {
        const soil = new THREE.Mesh(
            new THREE.BoxGeometry(2, 0.1, 2),
            new THREE.MeshStandardMaterial({ color: 0x5c4033 }) // Dark Brown
        );
        soil.position.y = 0.05;

        const plant = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.1, 1, 8),
            new THREE.MeshStandardMaterial({ color: 0xFFD700 }) // Gold
        );
        plant.position.y = 0.5;
        soil.add(plant);

        soil.receiveShadow = true;
        return soil;
    }
}
