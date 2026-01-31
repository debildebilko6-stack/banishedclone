import * as THREE from 'three';

export class WoWCameraController {
    // Core properties
    private camera: THREE.PerspectiveCamera;
    private target: THREE.Object3D; // The player mesh
    private domElement: HTMLElement;

    public distance: number = 10;
    private yaw: number = 0;      // Horizontal rotation (radians)
    private pitch: number = 0.3;  // Vertical rotation (radians)

    // Mouse state
    public isLeftMouseDown: boolean = false;
    public isRightMouseDown: boolean = false;

    // Settings
    private readonly MIN_PITCH = -1.4;  // ~-80 degrees
    private readonly MAX_PITCH = 1.4;   // ~+80 degrees
    private readonly MIN_DISTANCE = 3;
    private readonly MAX_DISTANCE = 30;
    private readonly ROTATION_SPEED = 0.005;
    private readonly ZOOM_SPEED = 0.1;

    // Smoothing
    private targetYaw: number = 0;
    private targetPitch: number = 0.3;
    private targetDistance: number = 10;

    constructor(camera: THREE.PerspectiveCamera, target: THREE.Object3D, domElement: HTMLElement) {
        this.camera = camera;
        this.target = target;
        this.domElement = domElement;

        // Initialize orientation
        this.targetYaw = this.yaw;
        this.targetPitch = this.pitch;
        this.targetDistance = this.distance;

        this.registerInput();
    }

    private registerInput(): void {
        // Context menu kill for right click
        this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

        this.domElement.addEventListener('mousedown', (e) => this.onMouseDown(e));
        window.addEventListener('mouseup', (e) => this.onMouseUp(e)); // Window to catch release outside
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.domElement.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    }

    private onMouseDown(event: MouseEvent): void {
        if (event.button === 0) this.isLeftMouseDown = true;
        if (event.button === 2) this.isRightMouseDown = true;
    }

    private onMouseUp(event: MouseEvent): void {
        if (event.button === 0) this.isLeftMouseDown = false;
        if (event.button === 2) this.isRightMouseDown = false;
    }

    private onMouseMove(event: MouseEvent): void {
        const deltaX = event.movementX || 0;
        const deltaY = event.movementY || 0;

        if (this.isLeftMouseDown || this.isRightMouseDown) {
            this.targetYaw -= deltaX * this.ROTATION_SPEED;
            this.targetPitch += deltaY * this.ROTATION_SPEED; // Inverted Y: Mouse Up (-Y) -> Pitch Down (Lower Camera) -> Look Up

            // Clamp pitch
            this.targetPitch = Math.max(this.MIN_PITCH, Math.min(this.MAX_PITCH, this.targetPitch));
        }
    }

    private onWheel(event: WheelEvent): void {
        event.preventDefault();
        this.targetDistance += event.deltaY * this.ZOOM_SPEED * 0.1;
        this.targetDistance = Math.max(this.MIN_DISTANCE, Math.min(this.MAX_DISTANCE, this.targetDistance));
    }

    public update(deltaTime: number): void {
        // Lerp values for smoothness
        const lerpFactor = 10 * deltaTime; // approximate
        this.yaw += (this.targetYaw - this.yaw) * lerpFactor;
        this.pitch += (this.targetPitch - this.pitch) * lerpFactor;
        this.distance += (this.targetDistance - this.distance) * lerpFactor;

        // 1. If Right Click is held, rotate the PLAYER to match camera Yaw
        if (this.isRightMouseDown) {
            // Smoothly rotate player to camera yaw
            // Note: Camera Yaw 0 is usually "Back" of character? Or Z+?
            // Standard Math: 0 = +X, PI/2 = +Z...
            // We want camera to look at player back.
            // Player faces Yaw + PI (since camera looks AT player)
            // Actually simpler: Set player rotation directly.

            // We want the player to face the direction the camera is facing (projected on Y).
            // Camera Position derived from Yaw puts camera at some angle.
            // If Camera Yaw = 0, Camera is at +Z looking at -Z (if standard calc).
            // Player should face -Z.

            const playerTargetRot = this.yaw + Math.PI;
            // Lerp player rotation? Or snap? prompt says "Moving mouse left/right rotates the player" implies direct control
            this.target.rotation.y = playerTargetRot; // Hard set for responsiveness or smooth it in Player class
        }

        // 2. Calculate Camera Position
        // Spherical to Cartesian
        // Offsets: Y needs to be "up"
        // Yaw: Rotation around Y
        // Pitch: Rotation up/down

        const hDist = this.distance * Math.cos(this.pitch);
        const vDist = this.distance * Math.sin(this.pitch);

        const xOffset = hDist * Math.sin(this.yaw);
        const zOffset = hDist * Math.cos(this.yaw);

        const targetPos = this.target.position.clone();
        targetPos.y += 2.0; // Head offset

        const cameraPos = new THREE.Vector3(
            targetPos.x + xOffset,
            targetPos.y + vDist,
            targetPos.z + zOffset
        );

        this.camera.position.copy(cameraPos);
        this.camera.lookAt(targetPos);
    }

    public getForwardVector(): THREE.Vector3 {
        // Return direction camera is facing (projected flat)
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        return forward;
    }

    public getRightVector(): THREE.Vector3 {
        const forward = this.getForwardVector();
        return new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
    }
}
