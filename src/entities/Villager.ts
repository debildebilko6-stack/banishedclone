import * as THREE from 'three';
import { Resource, ResourceType } from './Resource';
import { Stockpile, Building } from './Building';
import { Animal } from './Animal';

export enum VillagerState {
    IDLE = 'Idle',
    MOVING_TO_WORK = 'Moving to Work',
    WORKING = 'Working',
    MOVING_TO_DEPOSIT = 'Moving to Deposit',
    MOVING_TO_STOCKPILE_FOR_RESOURCES = 'Fetching Resources',
    MOVING_TO_CONSTRUCTION = 'Moving to Construction',
    MOVING_TO_HUNT = 'Moving to Hunt',
    MOVING_TO_PRODUCER = 'Moving to Producer',
    PRODUCING = 'Producing',
    GOING_HOME = 'Going Home',
    AT_HOME = 'At Home'
}

export enum JobType {
    IDLE = 'Idle',
    FORESTER = 'Forester',
    MINER = 'Miner',
    FORAGER = 'Forager',
    FARMER = 'Farmer',
    BUILDER = 'Builder',
    HUNTER = 'Hunter',
    WOODCUTTER = 'Woodcutter'
}

export class Villager {
    public mesh: THREE.Group;
    public job: JobType = JobType.IDLE;
    public inventory: { [key in ResourceType]?: number } = {};
    public state: VillagerState = VillagerState.IDLE;

    // AI Target
    public targetResource: Resource | null = null;
    public targetStockpile: Stockpile | null = null;
    public targetBuilding: Building | null = null;
    public targetAnimal: Animal | null = null;
    public targetHut: Building | null = null;
    public currentHouse: Building | null = null;

    private model: THREE.Mesh;
    private speed: number = 8; // Slightly slower than player
    private workTimer: number = 0;
    private readonly WORK_DURATION: number = 2; // Seconds to harvest

    constructor(scene: THREE.Scene, position: THREE.Vector3) {
        this.mesh = new THREE.Group();
        this.mesh.position.copy(position);

        // Visual: Blue Capsule
        const geometry = new THREE.CapsuleGeometry(0.4, 0.8, 4, 8);
        const material = new THREE.MeshStandardMaterial({ color: 0x4169E1 }); // Royal Blue
        this.model = new THREE.Mesh(geometry, material);
        this.model.castShadow = true;
        this.model.receiveShadow = true;
        this.model.position.y = 0.8; // Total height 1.6, center at 0.8

        // Add "face"
        const eyeGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
        const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
        leftEye.position.set(-0.15, 0.6, 0.25);
        rightEye.position.set(0.15, 0.6, 0.25);
        this.model.add(leftEye);
        this.model.add(rightEye);

        this.mesh.add(this.model);
        scene.add(this.mesh);
    }

    public update(deltaTime: number, isNight: boolean): void {
        this.updateAI(deltaTime, isNight);
    }

    private updateAI(deltaTime: number, isNight: boolean): void {
        // Night Curfew
        if (isNight && this.state !== VillagerState.AT_HOME) {
            if (this.state !== VillagerState.GOING_HOME) {
                // Return home if we have a house
                if (this.currentHouse) {
                    this.state = VillagerState.GOING_HOME;
                } else {
                    // Stay idle or find a public house? For now just stay idle if homeless
                    // We'll let the GameScene assign them to houses
                }
            }
        } else if (!isNight && (this.state === VillagerState.AT_HOME || this.state === VillagerState.GOING_HOME)) {
            // Wake up
            this.state = VillagerState.IDLE;
            this.mesh.visible = true;
        }

        switch (this.state) {
            case VillagerState.IDLE:
                // Job System handles assigning new tasks
                break;

            case VillagerState.MOVING_TO_WORK:
                if (this.targetResource && this.targetResource.mesh.visible) {
                    if (this.moveTo(this.targetResource.mesh.position, deltaTime, 2)) {
                        this.state = VillagerState.WORKING;
                        this.workTimer = 0;
                    }
                } else {
                    this.state = VillagerState.IDLE; // Target lost/depleted
                    this.targetResource = null;
                }
                break;

            case VillagerState.WORKING:
                this.workTimer += deltaTime;
                if (this.workTimer >= this.WORK_DURATION) {
                    // Harvest
                    if (this.targetResource) {
                        const amount = this.targetResource.interact(); // Use same logic as player
                        if (amount > 0) {
                            const current = this.inventory[this.targetResource.type] || 0;
                            this.inventory[this.targetResource.type] = current + amount;
                        }
                        this.state = VillagerState.MOVING_TO_DEPOSIT;
                        this.targetResource = null;
                    } else if (this.targetBuilding && this.targetBuilding.isUnderConstruction) {
                        // Construction work
                        this.targetBuilding.constructionProgress += 1; // 1% per work cycle
                        this.targetBuilding.updateUI();
                        if (this.targetBuilding.constructionProgress >= 100) {
                            this.targetBuilding.completeConstruction();
                        }
                        this.state = VillagerState.IDLE; // Re-evaluate after one work cycle
                    } else if (this.targetAnimal && !this.targetAnimal.isDead) {
                        // Hunting
                        this.targetAnimal.takeDamage(5);
                        if (this.targetAnimal.isDead) {
                            // Collect loot
                            const loot = this.targetAnimal.getLoot();
                            for (const [type, amt] of Object.entries(loot)) {
                                this.inventory[type as ResourceType] = (this.inventory[type as ResourceType] || 0) + (amt as number);
                            }
                            this.state = VillagerState.MOVING_TO_DEPOSIT;
                            this.targetAnimal = null;
                        } else {
                            // Animal still alive, keep working/hunting? 
                            // AI will re-evaluate state in IDLE
                            this.state = VillagerState.IDLE;
                        }
                        this.state = VillagerState.IDLE;
                    } else if (this.targetHut && this.job === JobType.WOODCUTTER) {
                        // Firewood production
                        const woodInInv = this.inventory[ResourceType.WOOD] || 0;
                        if (woodInInv > 0) {
                            // Drop logs at hut (or just transform them)
                            this.inventory[ResourceType.WOOD] = 0;
                            this.inventory[ResourceType.FIREWOOD] = (this.inventory[ResourceType.FIREWOOD] || 0) + (woodInInv * 4);
                            this.state = VillagerState.MOVING_TO_DEPOSIT;
                        } else {
                            this.state = VillagerState.IDLE;
                        }
                    } else {
                        this.state = VillagerState.IDLE;
                    }
                    this.workTimer = 0; // Reset work timer
                }
                break;

            case VillagerState.MOVING_TO_DEPOSIT:
                if (this.targetStockpile) {
                    if (this.moveTo(this.targetStockpile.mesh.position, deltaTime, 3)) {
                        // Deposit
                        this.targetStockpile.deposit(this.inventory);
                        this.inventory = {}; // Clear
                        this.state = VillagerState.IDLE; // Done
                        this.targetStockpile = null;
                    }
                } else {
                    // No stockpile? Just idle (or stuck holding items)
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.MOVING_TO_STOCKPILE_FOR_RESOURCES:
                if (this.targetStockpile) {
                    if (this.moveTo(this.targetStockpile.mesh.position, deltaTime, 2)) {
                        let pickedUp = false;

                        if (this.targetBuilding && this.targetBuilding.isUnderConstruction) {
                            // Construction site delivery
                            for (const [type, req] of Object.entries(this.targetBuilding.requiredResources)) {
                                const resType = type as ResourceType;
                                const current = this.targetBuilding.currentResources[resType] || 0;
                                if (current < (req || 0)) {
                                    const inStock = this.targetStockpile.storage[resType] || 0;
                                    if (inStock > 0) {
                                        const amount = Math.min(inStock, 5);
                                        this.targetStockpile.storage[resType]! -= amount;
                                        this.inventory[resType] = (this.inventory[resType] || 0) + amount;
                                        pickedUp = true;
                                        break;
                                    }
                                }
                            }
                        } else if (this.job === JobType.WOODCUTTER) {
                            // Firewood production hauling
                            const inStock = this.targetStockpile.storage[ResourceType.WOOD] || 0;
                            if (inStock > 0) {
                                const amount = Math.min(inStock, 5);
                                this.targetStockpile.storage[ResourceType.WOOD]! -= amount;
                                this.inventory[ResourceType.WOOD] = (this.inventory[ResourceType.WOOD] || 0) + amount;
                                pickedUp = true;
                            }
                        }

                        if (pickedUp) {
                            this.state = VillagerState.IDLE; // Re-evaluate task in JobSystem
                        } else {
                            this.state = VillagerState.IDLE;
                        }
                    }
                } else {
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.MOVING_TO_CONSTRUCTION:
                if (this.targetBuilding && this.targetBuilding.isUnderConstruction) {
                    if (this.moveTo(this.targetBuilding.mesh.position, deltaTime, 3)) {
                        // Drop resources at construction site
                        let hadResources = false;
                        for (const [type, amount] of Object.entries(this.inventory)) {
                            const resType = type as ResourceType;
                            if (amount && amount > 0) {
                                this.targetBuilding.currentResources[resType] = (this.targetBuilding.currentResources[resType] || 0) + amount;
                                this.inventory[resType] = 0;
                                hadResources = true;
                            }
                        }

                        if (hadResources) {
                            this.targetBuilding.updateUI();
                            this.state = VillagerState.IDLE; // Re-evaluate (fetch more or build)
                        } else {
                            // Already at site and nothing to drop => start working
                            this.state = VillagerState.WORKING;
                            this.workTimer = 0;
                        }
                    }
                } else {
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.MOVING_TO_HUNT:
                if (this.targetAnimal && !this.targetAnimal.isDead) {
                    if (this.moveTo(this.targetAnimal.mesh.position, deltaTime, 2)) {
                        this.state = VillagerState.WORKING;
                        this.workTimer = 0;
                    }
                } else {
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.MOVING_TO_PRODUCER:
                if (this.targetHut) {
                    if (this.moveTo(this.targetHut.mesh.position, deltaTime, 3)) {
                        this.state = VillagerState.WORKING;
                        this.workTimer = 0;
                    }
                } else {
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.GOING_HOME:
                if (this.currentHouse) {
                    if (this.moveTo(this.currentHouse.mesh.position, deltaTime, 2)) {
                        this.state = VillagerState.AT_HOME;
                        this.mesh.visible = false; // Enter house
                    }
                } else {
                    this.state = VillagerState.IDLE;
                }
                break;

            case VillagerState.AT_HOME:
                // Do nothing until morning
                break;
        }
    }

    private moveTo(target: THREE.Vector3, deltaTime: number, stopDistance: number): boolean {
        const distSq = this.mesh.position.distanceToSquared(target);
        if (distSq <= stopDistance * stopDistance) {
            return true; // Arrived
        }

        const direction = new THREE.Vector3().subVectors(target, this.mesh.position).normalize();
        this.mesh.position.addScaledVector(direction, this.speed * deltaTime);

        // Rotate to face
        const angle = Math.atan2(direction.x, direction.z);

        // Smooth rotation
        let diff = angle - this.model.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.model.rotation.y += diff * 10 * deltaTime;

        return false;
    }
}
