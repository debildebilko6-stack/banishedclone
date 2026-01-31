import * as THREE from 'three';
import { Villager, JobType, VillagerState } from '../entities/Villager';
import { Resource, ResourceType } from '../entities/Resource';
import { Stockpile, Building, WoodcutterHut } from '../entities/Building';
import { Animal } from '../entities/Animal';

export class JobSystem {
    private villagers: Villager[] = [];
    private resources: Resource[] = [];
    private stockpiles: Stockpile[] = [];
    private buildings: Building[] = [];
    private animals: Animal[] = [];

    constructor() { }

    public registerVillager(villager: Villager): void {
        this.villagers.push(villager);
    }

    public updateResources(resources: Resource[], stockpiles: Stockpile[], buildings: Building[], animals: Animal[]): void {
        this.resources = resources;
        this.stockpiles = stockpiles;
        this.buildings = buildings;
        this.animals = animals;
    }

    public update(_deltaTime: number): void {
        for (const villager of this.villagers) {
            if (villager.state === VillagerState.IDLE && villager.job !== JobType.IDLE) {
                this.assignTask(villager);
            }
        }
    }

    public getJobCounts(): Record<JobType, number> {
        const counts: Record<JobType, number> = {
            [JobType.IDLE]: 0,
            [JobType.FORESTER]: 0,
            [JobType.MINER]: 0,
            [JobType.FORAGER]: 0,
            [JobType.FARMER]: 0,
            [JobType.BUILDER]: 0,
            [JobType.HUNTER]: 0,
            [JobType.WOODCUTTER]: 0
        };
        for (const v of this.villagers) {
            counts[v.job]++;
        }
        return counts;
    }

    public changeJob(targetJob: JobType, delta: number): void {
        if (delta > 0) {
            // Assign one IDLE to targetJob
            const idle = this.villagers.find(v => v.job === JobType.IDLE);
            if (idle) {
                idle.job = targetJob;
                // state remains IDLE, update() will pick it up and assignTask
            }
        } else if (delta < 0) {
            // Unassign one from targetJob to IDLE
            const worker = this.villagers.find(v => v.job === targetJob);
            if (worker) {
                worker.job = JobType.IDLE;
                worker.state = VillagerState.IDLE;
                worker.targetResource = null;
                worker.targetStockpile = null;
            }
        }
    }

    private assignTask(villager: Villager): void {
        // Find nearest relevant resource
        let targetType: ResourceType | null = null;

        switch (villager.job) {
            case JobType.FORESTER:
                targetType = ResourceType.WOOD;
                break;
            case JobType.MINER:
                targetType = ResourceType.STONE;
                break;
            case JobType.FORAGER: targetType = ResourceType.BERRY; break;
            case JobType.FARMER: targetType = ResourceType.CROP; break;
            case JobType.BUILDER:
                this.assignBuilderTask(villager);
                return;
            case JobType.HUNTER:
                this.assignHunterTask(villager);
                return;
            case JobType.WOODCUTTER:
                this.assignWoodcutterTask(villager);
                return;
        }

        if (!targetType) return;

        // Find nearest
        const nearest = this.findNearestResource(villager.mesh.position, targetType);

        if (nearest) {
            villager.targetResource = nearest;
            villager.targetStockpile = this.findNearestStockpile(villager.mesh.position);

            if (villager.targetStockpile) {
                villager.state = VillagerState.MOVING_TO_WORK;
            }
        }
    }

    private assignBuilderTask(villager: Villager): void {
        const foundation = this.buildings.find(b => b.isUnderConstruction);
        if (foundation) {
            // 1. Check for obstructions (land clearing phase)
            const obstruction = this.resources.find(res => {
                if (!res.mesh.visible || res.amount <= 0) return false;
                const dist = res.mesh.position.distanceTo(foundation.mesh.position);
                return dist < 2.5; // Radius of building area
            });

            if (obstruction) {
                // Prioritize clearing the site
                villager.targetResource = obstruction;
                villager.targetStockpile = this.findNearestStockpile(villager.mesh.position);
                villager.state = VillagerState.MOVING_TO_WORK;
                return;
            }

            // 2. Check if resources are needed
            let needsResources = false;
            for (const [type, req] of Object.entries(foundation.requiredResources)) {
                const resType = type as ResourceType;
                const current = foundation.currentResources[resType] || 0;
                if (current < (req || 0)) {
                    needsResources = true;
                    break;
                }
            }

            if (needsResources) {
                villager.targetStockpile = this.findNearestStockpile(villager.mesh.position);
                villager.targetBuilding = foundation;
                villager.state = VillagerState.MOVING_TO_STOCKPILE_FOR_RESOURCES;
            } else {
                villager.targetBuilding = foundation;
                villager.state = VillagerState.MOVING_TO_CONSTRUCTION;
            }
        }
    }

    private assignWoodcutterTask(villager: Villager): void {
        // 1. If holding firewood, deposit it
        if ((villager.inventory[ResourceType.FIREWOOD] || 0) > 0) {
            villager.targetStockpile = this.findNearestStockpile(villager.mesh.position);
            villager.state = VillagerState.MOVING_TO_DEPOSIT;
            return;
        }

        // 2. If holding wood, go to hut
        if ((villager.inventory[ResourceType.WOOD] || 0) > 0) {
            const hut = this.buildings.find(b => b instanceof WoodcutterHut && !b.isUnderConstruction);
            if (hut) {
                villager.targetHut = hut;
                villager.state = VillagerState.MOVING_TO_PRODUCER;
                return;
            }
        }

        // 3. Otherwise, fetch wood from stockpile
        const stockpileWithWood = this.stockpiles.find(s => (s.storage[ResourceType.WOOD] || 0) > 0);
        if (stockpileWithWood) {
            villager.targetStockpile = stockpileWithWood;
            villager.state = VillagerState.MOVING_TO_STOCKPILE_FOR_RESOURCES;
            // Note: Villager logic already handles picking up resources for construction, 
            // we might need to tweak it for production if needed, or assume they grab WOOD by default if state is FETCHING
            return;
        }

        villager.state = VillagerState.IDLE;
    }

    private assignHunterTask(villager: Villager): void {
        // Find nearest living animal
        let nearest: Animal | null = null;
        let minSq = Infinity;

        for (const animal of this.animals) {
            if (animal.isDead) continue;
            const distSq = villager.mesh.position.distanceToSquared(animal.mesh.position);
            if (distSq < minSq) {
                minSq = distSq;
                nearest = animal;
            }
        }

        if (nearest) {
            villager.targetAnimal = nearest;
            villager.targetStockpile = this.findNearestStockpile(villager.mesh.position);
            villager.state = VillagerState.MOVING_TO_HUNT;
        }
    }

    private findNearestResource(pos: THREE.Vector3, type: ResourceType): Resource | null {
        let nearest: Resource | null = null;
        let minSq = Infinity;

        for (const res of this.resources) {
            if (res.type !== type || !res.mesh.visible || res.amount <= 0) continue;

            const dSq = pos.distanceToSquared(res.mesh.position);
            if (dSq < minSq) {
                minSq = dSq;
                nearest = res;
            }
        }
        return nearest;
    }

    private findNearestStockpile(pos: THREE.Vector3): Stockpile | null {
        let nearest: Stockpile | null = null;
        let minSq = Infinity;

        for (const s of this.stockpiles) {
            const dSq = pos.distanceToSquared(s.mesh.position);
            if (dSq < minSq) {
                minSq = dSq;
                nearest = s;
            }
        }
        return nearest;
    }
}
