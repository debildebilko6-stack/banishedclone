import * as THREE from 'three';

export class ThirdPersonCamera {
    private camera: THREE.Camera;
    private target: THREE.Object3D;

    private currentPosition: THREE.Vector3;
    private currentLookAt: THREE.Vector3;

    private distance: number = 20; // Default distance
    private theta: number = 0; // Horizontal angle (0 to 360)
    private phi: number = 60; // Vertical angle (0 to 180)

    private _mouseDown: boolean = false;
    private _mouseX: number = 0;
    private _mouseY: number = 0;

    constructor(camera: THREE.Camera, target: THREE.Object3D) {
        this.camera = camera;
        this.target = target;

        this.currentPosition = new THREE.Vector3();
        this.currentLookAt = new THREE.Vector3();

        this.registerInput();
    }

    private registerInput(): void {
        document.addEventListener('mousedown', (e) => {
            this._mouseDown = true;
            this._mouseX = e.pageX;
            this._mouseY = e.pageY;
        });

        document.addEventListener('mouseup', () => {
            this._mouseDown = false;
        });

        document.addEventListener('mousemove', (e) => {
            if (this._mouseDown) {
                const deltaX = e.pageX - this._mouseX;
                const deltaY = e.pageY - this._mouseY;

                this._mouseX = e.pageX;
                this._mouseY = e.pageY;

                this.theta -= deltaX * 0.5;
                this.phi -= deltaY * 0.5;

                // Clamp Pitch
                this.phi = Math.min(89, Math.max(10, this.phi));
            }
        });

        document.addEventListener('wheel', (e) => {
            this.distance += e.deltaY * 0.05;
            this.distance = Math.max(5, Math.min(50, this.distance));
        });
    }

    public update(_deltaTime: number): void {
        // Smooth Damping or Lerp could be here, but for now hard set
        // In a real WoW camera, the position is rigid relative to rotation but smooth on follow?
        // Let's just calculate spherical position from target

        const x = this.distance * Math.sin(this.phi * Math.PI / 180) * Math.cos(this.theta * Math.PI / 180);
        const y = this.distance * Math.cos(this.phi * Math.PI / 180);
        const z = this.distance * Math.sin(this.phi * Math.PI / 180) * Math.sin(this.theta * Math.PI / 180);

        const offset = new THREE.Vector3(x, y, z);
        const targetPos = this.target.position.clone().add(new THREE.Vector3(0, 2, 0)); // Look at head height

        this.currentPosition.copy(targetPos).add(offset);
        this.currentLookAt.copy(targetPos);

        this.camera.position.copy(this.currentPosition);
        this.camera.lookAt(this.currentLookAt);
    }


    public getForwardVector(): THREE.Vector3 {
        // Return the camera's forward vector projected onto XZ plane
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        return forward;
    }
}
