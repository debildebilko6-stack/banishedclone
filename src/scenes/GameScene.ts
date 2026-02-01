import * as THREE from 'three';
import { Player } from '../entities/Player';
import { Inputs } from '../utils/Inputs';
import { Resource, ResourceType, Tree, Rock, BerryBush, CropPlot, IronRock, CoalRock } from '../entities/Resource';
import { Stockpile, Building, WoodenHouse, StorageBarn, WoodcutterHut } from '../entities/Building';
import { WoWCameraController } from '../systems/WoWCameraController';
import { TimeSystem, Season } from '../systems/TimeSystem';
import { WeatherSystem, WeatherType } from '../systems/WeatherSystem';
import { Villager, JobType } from '../entities/Villager';
import { JobSystem } from '../systems/JobSystem';
import { BuildingSystem, BuildingType } from '../systems/BuildingSystem';
import { Animal, Deer } from '../entities/Animal';
import { HUD } from '../ui/HUD';


export class GameScene {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private cameraController: WoWCameraController;
    private timeSystem: TimeSystem;
    private weatherSystem: WeatherSystem;
    private jobSystem: JobSystem;
    private buildingSystem: BuildingSystem;
    private hud: HUD;

    private player: Player;
    private inputs: Inputs;
    private resources: Resource[] = [];
    private stockpiles: Stockpile[] = [];
    private villagers: Villager[] = [];
    private buildings: Building[] = [];
    private animals: Animal[] = [];

    // Lighting refs
    private sunLight: THREE.DirectionalLight = new THREE.DirectionalLight();
    private ambientLight: THREE.AmbientLight = new THREE.AmbientLight();
    private groundMaterial: THREE.MeshStandardMaterial | undefined;
    private currentSeason: Season = Season.SPRING;

    constructor() {
        // 1. Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
        this.scene.fog = new THREE.Fog(0x87CEEB, 20, 100);

        // 2. Camera
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 15, 20);

        // 3. Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;

        // 5. Lighting
        this.setupLights();

        // 6. Terrain
        this.createGround();

        // 7. Input & Player
        this.inputs = new Inputs();
        this.player = new Player(this.scene, this.inputs);

        // 4. Camera Controller
        this.cameraController = new WoWCameraController(
            this.camera,
            this.player.mesh,
            this.renderer.domElement
        );

        // 10. Time System
        this.timeSystem = new TimeSystem();

        // 10.5 Weather
        this.weatherSystem = new WeatherSystem(this.scene);

        // 12. Villagers & Jobs
        this.jobSystem = new JobSystem();
        this.spawnVillagers();

        // 13. Building System
        this.buildingSystem = new BuildingSystem(this.scene, this.camera);
        window.addEventListener('place-building', (e: any) => this.onPlaceBuilding(e.detail));

        // 11. HUD
        this.hud = new HUD(this.timeSystem, this.player, this.jobSystem, this.buildingSystem);

        // 8. Resources
        this.spawnResources();

        // 9. Buildings (Stockpile)
        const stockpile = new Stockpile(this.scene, new THREE.Vector3(5, 0, 5));
        this.stockpiles.push(stockpile);
        this.buildings.push(stockpile);

        // 14. Animals
        this.spawnAnimals();
    }

    private spawnResources(): void {
        // Spawn some trees
        for (let i = 0; i < 20; i++) {
            const x = (Math.random() - 0.5) * 100;
            const z = (Math.random() - 0.5) * 100;
            const position = new THREE.Vector3(x, 0, z);
            this.resources.push(new Tree(this.scene, position));
        }

        // Spawn some rocks
        for (let i = 0; i < 10; i++) {
            const x = (Math.random() - 0.5) * 100;
            const z = (Math.random() - 0.5) * 100;
            const position = new THREE.Vector3(x, 0, z);
            this.resources.push(new Rock(this.scene, position));
        }

        // Spawn Berries
        for (let i = 0; i < 15; i++) {
            const x = (Math.random() - 0.5) * 100;
            const z = (Math.random() - 0.5) * 100;
            const position = new THREE.Vector3(x, 0, z);
            this.resources.push(new BerryBush(this.scene, position));
        }

        // Spawn Crops (Farms)
        for (let i = 0; i < 5; i++) {
            const x = (Math.random() - 0.5) * 40; // Closer to center
            const z = (Math.random() - 0.5) * 40;
            const position = new THREE.Vector3(x, 0, z);
            this.resources.push(new CropPlot(this.scene, position));
        }

        // Spawn Iron
        for (let i = 0; i < 5; i++) {
            const x = (Math.random() - 0.5) * 80;
            const z = (Math.random() - 0.5) * 80;
            this.resources.push(new IronRock(this.scene, new THREE.Vector3(x, 0, z)));
        }

        // Spawn Coal
        for (let i = 0; i < 5; i++) {
            const x = (Math.random() - 0.5) * 80;
            const z = (Math.random() - 0.5) * 80;
            this.resources.push(new CoalRock(this.scene, new THREE.Vector3(x, 0, z)));
        }
    }

    private spawnAnimals(): void {
        for (let i = 0; i < 5; i++) {
            const x = (Math.random() - 0.5) * 60;
            const z = (Math.random() - 0.5) * 60;
            this.animals.push(new Deer(this.scene, new THREE.Vector3(x, 0, z)));
        }
    }

    private setupLights(): void {
        this.ambientLight = new THREE.AmbientLight(0x404040, 1.5); // Soft white light
        this.scene.add(this.ambientLight);

        this.sunLight = new THREE.DirectionalLight(0xffffff, 2.0);
        this.sunLight.position.set(50, 100, 50);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.camera.left = -50;
        this.sunLight.shadow.camera.right = 50;
        this.sunLight.shadow.camera.top = 50;
        this.sunLight.shadow.camera.bottom = -50;
        this.sunLight.shadow.mapSize.width = 2048;
        this.sunLight.shadow.mapSize.height = 2048;
        this.scene.add(this.sunLight);
    }

    private createGround(): void {
        const geometry = new THREE.PlaneGeometry(200, 200);
        this.groundMaterial = new THREE.MeshStandardMaterial({
            color: 0x4dab55, // Grass green
            roughness: 0.8,
            metalness: 0.1
        });
        const ground = new THREE.Mesh(geometry, this.groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Grid helper for visualization
        const gridHelper = new THREE.GridHelper(200, 20);
        this.scene.add(gridHelper);
    }

    public mount(container: HTMLElement): void {
        container.appendChild(this.renderer.domElement);
    }

    public update(deltaTime: number): void {
        // Update Time System
        this.timeSystem.update(deltaTime); // 10 real minutes = 1 game day

        // Update Lighting visuals
        const sunPos = this.timeSystem.getSunPosition();
        this.sunLight.position.set(sunPos.x, sunPos.y, sunPos.z);
        this.sunLight.intensity = this.timeSystem.getLightIntensity() * 2.0;
        this.ambientLight.intensity = Math.max(0.1, this.timeSystem.getLightIntensity());

        // Update Background Color (Sky)
        const intensity = this.timeSystem.getLightIntensity();
        const skyColor = new THREE.Color(0x87CEEB).lerp(new THREE.Color(0x0a0a20), 1 - intensity);
        this.scene.background = skyColor;
        this.scene.fog = new THREE.Fog(skyColor, 20, 100);

        // Check Season Change
        if (this.timeSystem.season !== this.currentSeason) {
            this.currentSeason = this.timeSystem.season;
            this.updateSeasonVisuals();
        }

        this.cameraController.update(deltaTime);
        this.weatherSystem.update(deltaTime);

        // Update Job System
        this.jobSystem.updateResources(this.resources, this.stockpiles, this.buildings, this.animals);
        this.jobSystem.update(deltaTime);

        // Update Animals
        for (const a of this.animals) {
            a.update(deltaTime);
        }

        // Get global stockpile object for consumption
        const globalRef: Partial<Record<ResourceType, number>> = {};
        this.stockpiles.forEach(s => {
            for (const [type, amt] of Object.entries(s.storage)) {
                const rType = type as ResourceType;
                globalRef[rType] = (globalRef[rType] || 0) + (amt || 0);
            }
        });

        // Update Buildings (Housing logic)
        const isNight = this.timeSystem.isNight();
        const isWinter = this.currentSeason === Season.WINTER;

        for (const b of this.buildings) {
            if (b instanceof WoodenHouse) {
                // We need to sync back the storage changes if firewood is consumed
                // This is a bit hacky but works for now. 
                // Better would be a central EconomySystem.
                const prevFirewood = globalRef[ResourceType.FIREWOOD] || 0;
                b.update(deltaTime, isNight, isWinter, globalRef);
                const afterFirewood = globalRef[ResourceType.FIREWOOD] || 0;

                if (afterFirewood < prevFirewood) {
                    // Deduct from a stockpile that has firewood
                    const stockpile = this.stockpiles.find(s => (s.storage[ResourceType.FIREWOOD] || 0) > 0);
                    if (stockpile) {
                        stockpile.storage[ResourceType.FIREWOOD]! -= (prevFirewood - afterFirewood);
                    }
                }
            }
        }

        // Update Villagers
        for (const v of this.villagers) {
            // Simple auto-assignment to house if they have none
            if (!v.currentHouse && this.buildings.length > 0) {
                const house = this.buildings.find(b => b instanceof WoodenHouse && !b.isUnderConstruction);
                if (house) v.currentHouse = house;
            }
            v.update(deltaTime, isNight);
        }

        this.hud.update(this.timeSystem, this.player, this.jobSystem, this.stockpiles);

        this.player.update(
            deltaTime,
            this.cameraController.getForwardVector(),
            this.cameraController.getRightVector(),
            this.cameraController.isRightMouseDown,
            this.cameraController.isLeftMouseDown
        );

        // Calculate Ambient Temperature
        // Base: 50. Night: -10. Winter: -20.
        let targetTemp = 50;
        if (this.timeSystem.getLightIntensity() < 0.2) targetTemp -= 10;
        if (this.currentSeason === Season.WINTER) targetTemp -= 20;

        this.player.updateStats(deltaTime, targetTemp);

        this.player.checkInteraction(this.resources);
        this.player.checkStockpileInteraction(this.stockpiles);

        this.renderer.render(this.scene, this.camera);
    }

    public onResize(): void {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    private updateSeasonVisuals(): void {
        // Update Ground
        if (this.groundMaterial) {
            switch (this.currentSeason) {
                case Season.SPRING:
                    this.groundMaterial.color.setHex(0x4dab55);
                    this.weatherSystem.setWeather(WeatherType.CLEAR); // Chance of rain later
                    break;
                case Season.SUMMER:
                    this.groundMaterial.color.setHex(0x55bb55); // Brighter
                    this.weatherSystem.setWeather(WeatherType.CLEAR);
                    break;
                case Season.AUTUMN:
                    this.groundMaterial.color.setHex(0xDAA520); // Goldenrod
                    this.weatherSystem.setWeather(WeatherType.RAIN); // Rain in autumn
                    break;
                case Season.WINTER:
                    this.groundMaterial.color.setHex(0xFFFFFF); // White
                    this.weatherSystem.setWeather(WeatherType.SNOW); // Snow in winter
                    break;
            }
        }

        // Update Trees
        for (const res of this.resources) {
            res.updateSeason(this.currentSeason);
        }
    }

    private spawnVillagers(): void {
        const v1 = new Villager(this.scene, new THREE.Vector3(10, 0, 10));
        v1.job = JobType.FORESTER; // Assign job immediately for testing
        this.villagers.push(v1);
        this.jobSystem.registerVillager(v1);

        const v2 = new Villager(this.scene, new THREE.Vector3(12, 0, 8));
        v2.job = JobType.MINER;
        this.villagers.push(v2);
        this.jobSystem.registerVillager(v2);

        const v3 = new Villager(this.scene, new THREE.Vector3(8, 0, 12));
        v3.job = JobType.FORAGER;
        this.villagers.push(v3);
        this.jobSystem.registerVillager(v3);

        const v4 = new Villager(this.scene, new THREE.Vector3(14, 0, 14));
        v4.job = JobType.FARMER;
        this.villagers.push(v4);
        this.jobSystem.registerVillager(v4);
    }

    private onPlaceBuilding(detail: { type: BuildingType, position: THREE.Vector3 }): void {
        let building: Building | null = null;

        if (detail.type === BuildingType.STOCKPILE) {
            building = new Stockpile(this.scene, detail.position, true);
            this.stockpiles.push(building as Stockpile);
        } else if (detail.type === BuildingType.WOODEN_HOUSE) {
            building = new WoodenHouse(this.scene, detail.position, true);
        } else if (detail.type === BuildingType.STORAGE_BARN) {
            building = new StorageBarn(this.scene, detail.position, true);
        } else if (detail.type === BuildingType.WOODCUTTER_HUT) {
            building = new WoodcutterHut(this.scene, detail.position, true);
        }

        if (building) {
            this.buildings.push(building);
        }
    }
}
