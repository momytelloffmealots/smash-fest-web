import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { MeshFactory } from './meshFactory.js';

export class PhysicsWorld {
  constructor(scene, particleManager, soundFX) {
    this.scene = scene;
    this.particles = particleManager;
    this.sound = soundFX;

    this.world = new CANNON.World();
    this.world.gravity.set(0, -16, 0);
    this.world.broadphase = new CANNON.NaiveBroadphase();
    this.world.solver.iterations = 15;
    this.world.allowSleep = true;

    this.bodies = [];
    this.balls = [];

    this.shelfHeight = 2.9; // Lowered slightly so entire 6-row wall fits in camera frame
    this.shelfPos = new THREE.Vector3(0, this.shelfHeight, -3.5);

    this.initMaterials();
    this.initGroundAndStand();
  }

  initMaterials() {
    this.defaultMaterial = new CANNON.Material('default');
    this.ballMaterial = new CANNON.Material('ball');
    this.targetMaterial = new CANNON.Material('target');

    // Impact contact
    const ballTargetContact = new CANNON.ContactMaterial(
      this.ballMaterial,
      this.targetMaterial,
      { friction: 0.2, restitution: 0.6 }
    );
    this.world.addContactMaterial(ballTargetContact);

    // Friction between targets
    const targetContact = new CANNON.ContactMaterial(
      this.targetMaterial,
      this.targetMaterial,
      { friction: 0.6, restitution: 0.0 }
    );
    this.world.addContactMaterial(targetContact);

    // Friction on shelf
    const shelfContact = new CANNON.ContactMaterial(
      this.defaultMaterial,
      this.targetMaterial,
      { friction: 0.8, restitution: 0.0 }
    );
    this.world.addContactMaterial(shelfContact);
  }

  initGroundAndStand() {
    // 1. Sand Ground Plane at y = 0
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: this.defaultMaterial
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // 2. Target Stand: Carved Pillar + Wooden Shelf Plank
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd35400, roughness: 0.7 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xcd853f, roughness: 0.5, metalness: 0.1 });

    // Decorative Pillar Base
    const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 0.5, 16), pillarMat);
    baseMesh.position.set(this.shelfPos.x, 0.25, this.shelfPos.z);
    baseMesh.castShadow = true;
    this.scene.add(baseMesh);

    // Pillar Column
    const pillarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, this.shelfHeight - 0.5, 16), pillarMat);
    pillarMesh.position.set(this.shelfPos.x, (this.shelfHeight - 0.5) / 2 + 0.5, this.shelfPos.z);
    pillarMesh.castShadow = true;
    this.scene.add(pillarMesh);

    // Wooden Shelf Plank (Width 10.2, Height 0.28, Depth 1.8)
    const shelfWidth = 10.2;
    const shelfThickness = 0.28;
    const shelfDepth = 1.8;

    const shelfMesh = new THREE.Mesh(new THREE.BoxGeometry(shelfWidth, shelfThickness, shelfDepth), shelfMat);
    shelfMesh.position.set(this.shelfPos.x, this.shelfPos.y - shelfThickness / 2, this.shelfPos.z);
    shelfMesh.castShadow = true;
    shelfMesh.receiveShadow = true;
    this.scene.add(shelfMesh);

    // Shelf Physics Body
    const shelfBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Box(new CANNON.Vec3(shelfWidth / 2, shelfThickness / 2, shelfDepth / 2)),
      material: this.defaultMaterial
    });
    shelfBody.position.set(this.shelfPos.x, this.shelfPos.y - shelfThickness / 2, this.shelfPos.z);
    this.world.addBody(shelfBody);

    // Shelf Back Lip (thin static support at back of shelf)
    const backLipBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Box(new CANNON.Vec3(shelfWidth / 2, 0.15, 0.1)),
      material: this.defaultMaterial
    });
    backLipBody.position.set(this.shelfPos.x, this.shelfPos.y + 0.15, this.shelfPos.z - shelfDepth / 2 + 0.05);
    this.world.addBody(backLipBody);
  }

  spawnBall(position, velocity) {
    const radius = 0.45;
    const mass = 10.0;

    const ballBody = new CANNON.Body({
      mass: mass,
      shape: new CANNON.Sphere(radius),
      material: this.ballMaterial,
      linearDamping: 0.01
    });
    ballBody.position.copy(position);
    ballBody.velocity.copy(velocity);
    this.world.addBody(ballBody);

    const ballColors = [0xff9f43, 0xff5252, 0x00d2d3, 0xfeca57];
    const color = ballColors[Math.floor(Math.random() * ballColors.length)];

    const ballGeo = new THREE.SphereGeometry(radius, 20, 20);
    const ballMat = new THREE.MeshStandardMaterial({
      color: color,
      roughness: 0.15,
      metalness: 0.3,
      emissive: color,
      emissiveIntensity: 0.25
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    this.scene.add(ballMesh);

    const ballItem = { body: ballBody, mesh: ballMesh, life: 4.0 };
    this.balls.push(ballItem);

    ballBody.addEventListener('collide', (e) => {
      const relVel = e.contact.getImpactVelocityAlongNormal();
      if (relVel > 1.5) {
        this.sound.playImpact(Math.min(2.5, relVel / 6));
      }

      const targetBody = e.body === ballBody ? e.target : e.body;
      const targetObj = this.bodies.find(b => b.body === targetBody);
      if (targetObj) {
        targetObj.body.wakeUp();
        if (targetObj.type === 'tnt' && !targetObj.destroyed) {
          this.explodeTNT(targetObj);
        }
      }
    });

    return ballItem;
  }

  addTarget({ type, gridX, gridY, width = 0.95, height = 0.95, depth = 0.95, mass = 1.8 }) {
    // Place flush on shelf with zero gap
    const posX = this.shelfPos.x + gridX * 1.0;
    const posY = this.shelfPos.y + height / 2 + gridY * height;
    const posZ = this.shelfPos.z;

    const shape = new CANNON.Box(new CANNON.Vec3(width / 2, height / 2, depth / 2));
    const body = new CANNON.Body({
      mass: mass,
      shape: shape,
      material: this.targetMaterial,
      linearDamping: 0.15,
      angularDamping: 0.15
    });
    body.position.set(posX, posY, posZ);

    // Put body to sleep initially so the wall remains 100% stable
    body.allowSleep = true;
    body.sleepSpeedLimit = 0.3;
    body.sleepTimeLimit = 0.2;
    body.sleep();

    this.world.addBody(body);

    let mesh;
    if (type === 'bottle') {
      mesh = MeshFactory.createBottle(width, height, depth);
    } else if (type === 'jar') {
      mesh = MeshFactory.createJar(width, height, depth);
    } else if (type === 'stone') {
      mesh = MeshFactory.createStoneBlock(width, height, depth);
    } else if (type === 'tnt') {
      mesh = MeshFactory.createTNT(width, height, depth);
    } else {
      mesh = MeshFactory.createStoneBlock(width, height, depth);
    }

    mesh.position.set(posX, posY, posZ);
    this.scene.add(mesh);

    const item = {
      body,
      mesh,
      type,
      width,
      height,
      depth,
      initialY: posY,
      destroyed: false
    };

    body.addEventListener('collide', (e) => {
      if (item.type === 'tnt' && !item.destroyed) {
        const vel = e.contact.getImpactVelocityAlongNormal();
        if (vel > 3.0) {
          this.explodeTNT(item);
        }
      }
    });

    this.bodies.push(item);
    return item;
  }

  explodeTNT(tntItem) {
    if (tntItem.destroyed) return;
    tntItem.destroyed = true;

    const pos = tntItem.mesh.position.clone();
    this.sound.playExplosion();
    this.particles.createExplosion(pos, 5, true);

    const blastRadius = 6.5;
    const blastForce = 90.0;

    this.bodies.forEach(b => {
      if (b.destroyed) return;
      const bPos = b.mesh.position;
      const dist = pos.distanceTo(bPos);
      if (dist < blastRadius && dist > 0.1) {
        b.body.wakeUp();
        const dir = bPos.clone().sub(pos).normalize();
        const mag = (1 - dist / blastRadius) * blastForce;
        const impulse = new CANNON.Vec3(dir.x * mag, (dir.y + 0.5) * mag, dir.z * mag);
        b.body.applyImpulse(impulse, b.body.position);
      }
    });

    this.scene.remove(tntItem.mesh);
    this.world.removeBody(tntItem.body);
  }

  calculateClearPercentage() {
    if (this.bodies.length === 0) return 0;

    let knockedCount = 0;
    this.bodies.forEach(item => {
      if (item.destroyed) {
        knockedCount++;
        return;
      }
      const pos = item.mesh.position;
      // Object has fallen off the shelf if its Y position dropped below shelf surface or knocked off side/back
      const fallenBelowShelf = pos.y < (this.shelfHeight - 0.3);
      const pushedFarX = Math.abs(pos.x - this.shelfPos.x) > 5.5;
      const pushedFarZ = Math.abs(pos.z - this.shelfPos.z) > 1.8;

      if (fallenBelowShelf || pushedFarX || pushedFarZ) {
        knockedCount++;
      }
    });

    return Math.min(100, Math.floor((knockedCount / this.bodies.length) * 100));
  }

  clearWorld() {
    this.bodies.forEach(item => {
      this.scene.remove(item.mesh);
      this.world.removeBody(item.body);
    });
    this.bodies = [];

    this.balls.forEach(ball => {
      this.scene.remove(ball.mesh);
      this.world.removeBody(ball.body);
    });
    this.balls = [];
  }

  update(delta) {
    this.world.step(Math.min(delta, 0.1));

    // Sync targets
    this.bodies.forEach(item => {
      if (item.destroyed) return;
      item.mesh.position.copy(item.body.position);
      item.mesh.quaternion.copy(item.body.quaternion);

      const pos = item.mesh.position;
      if (pos.y < 0.6 && !item.hitSand) {
        item.hitSand = true;
        this.particles.createExplosion(pos, 1.2, false);
      }
    });

    // Sync balls & cleanup
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      ball.life -= delta;

      ball.mesh.position.copy(ball.body.position);
      ball.mesh.quaternion.copy(ball.body.quaternion);

      if (ball.life <= 0 || ball.body.position.y < -5) {
        this.scene.remove(ball.mesh);
        this.world.removeBody(ball.body);
        this.balls.splice(i, 1);
      }
    }
  }
}
