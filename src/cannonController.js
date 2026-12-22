import * as THREE from 'three';

export class CannonController {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();

    this.yaw = 0;
    this.pitch = 0.25;

    this.recoilOffset = 0;
    this.muzzlePos = new THREE.Vector3();

    this.trajectoryGroup = new THREE.Group();
    this.trajectoryPoints = [];

    this.initCannonMesh();
    this.initTrajectoryMesh();
  }

  initCannonMesh() {
    // 1. Sand Mound Ring at base
    const sandRingGeo = new THREE.TorusGeometry(1.6, 0.5, 12, 32);
    sandRingGeo.rotateX(Math.PI / 2);
    const sandRingMat = new THREE.MeshStandardMaterial({
      color: 0xe5ba73,
      roughness: 0.95
    });
    const sandRing = new THREE.Mesh(sandRingGeo, sandRingMat);
    sandRing.position.y = 0.1;
    sandRing.castShadow = true;
    sandRing.receiveShadow = true;
    this.group.add(sandRing);

    // 2. Swivel Base Mount
    this.swivel = new THREE.Group();
    this.swivel.position.set(0, 0.25, 0);

    const baseDiskGeo = new THREE.CylinderGeometry(1.4, 1.5, 0.4, 32);
    const baseDiskMat = new THREE.MeshStandardMaterial({
      color: 0xe67e22,
      roughness: 0.4,
      metalness: 0.2
    });
    const baseDisk = new THREE.Mesh(baseDiskGeo, baseDiskMat);
    baseDisk.castShadow = true;
    this.swivel.add(baseDisk);

    const innerRingGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.42, 32);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xf1c40f,
      roughness: 0.3,
      metalness: 0.7
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    this.swivel.add(innerRing);

    // 3. Barrel Group
    this.barrelGroup = new THREE.Group();
    this.barrelGroup.position.set(0, 0.5, 0);

    // Royal Blue Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.65, 0.85, 2.8, 32);
    barrelGeo.rotateX(Math.PI / 2);
    barrelGeo.translate(0, 0, -1.0);

    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x0984e3,
      roughness: 0.25,
      metalness: 0.55
    });
    this.barrelMesh = new THREE.Mesh(barrelGeo, barrelMat);
    this.barrelMesh.castShadow = true;
    this.barrelGroup.add(this.barrelMesh);

    // Orange/Gold Zigzag Ring on barrel
    const bandGeo = new THREE.CylinderGeometry(0.72, 0.78, 0.4, 32);
    bandGeo.rotateX(Math.PI / 2);
    bandGeo.translate(0, 0, -1.4);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xff9f43,
      roughness: 0.3,
      metalness: 0.4
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    this.barrelGroup.add(bandMesh);

    // Golden Crown Muzzle Ring at tip
    const muzzleGoldGeo = new THREE.TorusGeometry(0.68, 0.15, 16, 32);
    muzzleGoldGeo.translate(0, 0, -2.4);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffa502,
      roughness: 0.2,
      metalness: 0.85
    });
    const muzzleGold = new THREE.Mesh(muzzleGoldGeo, goldMat);
    this.barrelGroup.add(muzzleGold);

    // Spherical Breech
    const breechGeo = new THREE.SphereGeometry(0.85, 24, 24);
    breechGeo.translate(0, 0, 0.3);
    const breechMat = new THREE.MeshStandardMaterial({
      color: 0x0652dd,
      roughness: 0.3,
      metalness: 0.4
    });
    const breechMesh = new THREE.Mesh(breechGeo, breechMat);
    breechMesh.castShadow = true;
    this.barrelGroup.add(breechMesh);

    this.swivel.add(this.barrelGroup);
    this.group.add(this.swivel);

    // Position Cannon in bottom foreground
    this.group.position.set(0, 1.1, 6.0);
    this.scene.add(this.group);
  }

  initTrajectoryMesh() {
    const dotGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffeaa7,
      transparent: true,
      opacity: 0.85
    });

    for (let i = 0; i < 28; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat.clone());
      dot.visible = false;
      this.trajectoryGroup.add(dot);
      this.trajectoryPoints.push(dot);
    }
    this.scene.add(this.trajectoryGroup);
  }

  setAim(aimX, aimY) {
    this.yaw = -aimX * 0.45;
    this.pitch = 0.15 + (1 - aimY) * 0.32;

    this.swivel.rotation.y = this.yaw;
    this.barrelGroup.rotation.x = -this.pitch;
  }

  getFireVector(speed = 46) {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch);
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

    const muzzleOffset = new THREE.Vector3(0, 0, -2.45);
    muzzleOffset.applyAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch);
    muzzleOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

    this.muzzlePos.copy(this.group.position)
      .add(this.swivel.position)
      .add(this.barrelGroup.position)
      .add(muzzleOffset);

    const velocity = dir.clone().multiplyScalar(speed);
    return { position: this.muzzlePos.clone(), velocity: velocity };
  }

  updateTrajectory(gravity = 14, speed = 46, visible = true) {
    if (!visible) {
      this.trajectoryPoints.forEach(d => d.visible = false);
      return;
    }

    const { position, velocity } = this.getFireVector(speed);
    const dt = 0.035;

    for (let i = 0; i < this.trajectoryPoints.length; i++) {
      const t = i * dt;
      const x = position.x + velocity.x * t;
      const y = position.y + velocity.y * t - 0.5 * gravity * t * t;
      const z = position.z + velocity.z * t;

      const dot = this.trajectoryPoints[i];
      dot.position.set(x, y, z);
      dot.visible = y >= 0.1;
      dot.material.opacity = 1.0 - (i / this.trajectoryPoints.length) * 0.7;
    }
  }

  triggerRecoil() {
    this.recoilOffset = 0.45;
  }

  update(delta) {
    if (this.recoilOffset > 0) {
      this.recoilOffset -= delta * 5.0;
      if (this.recoilOffset < 0) this.recoilOffset = 0;
      this.barrelGroup.position.z = this.recoilOffset;
    }
  }
}
