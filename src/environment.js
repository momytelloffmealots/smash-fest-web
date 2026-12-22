import * as THREE from 'three';
import { MeshFactory } from './meshFactory.js';

export class BeachEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.initSkyAndLighting();
    this.initTerrain();
    this.initBeachDecorations();
    this.initOcean();
  }

  initSkyAndLighting() {
    this.scene.background = new THREE.Color(0x38a1db); // Vibrant blue sky
    this.scene.fog = new THREE.FogExp2(0x70bcf4, 0.008);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    this.scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfffbe6, 1.45);
    sunLight.position.set(10, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 60;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -6;
    sunLight.shadow.bias = -0.0003;
    this.scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x70d6ff, 0.4);
    fillLight.position.set(-12, 10, -10);
    this.scene.add(fillLight);
  }

  initTerrain() {
    const sandMesh = MeshFactory.createSandGround();
    this.scene.add(sandMesh);
  }

  initOcean() {
    const oceanGeo = new THREE.PlaneGeometry(140, 40);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0abde3,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.2, -22);
    this.scene.add(ocean);

    // Sailboats
    const boatGroup = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    hull.rotation.z = Math.PI / 2;
    boatGroup.add(hull);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 3), new THREE.MeshStandardMaterial({ color: 0xff6b81 }));
    sail.position.y = 0.9;
    boatGroup.add(sail);
    boatGroup.position.set(14, 0.2, -20);
    boatGroup.scale.set(0.7, 0.7, 0.7);
    this.scene.add(boatGroup);

    const boat2 = boatGroup.clone();
    boat2.position.set(-16, 0.2, -24);
    boat2.scale.set(0.5, 0.5, 0.5);
    this.scene.add(boat2);
  }

  initBeachDecorations() {
    // Left Palms
    const p1 = MeshFactory.createPalmTree(6.5);
    p1.position.set(-8.5, 0, -4);
    this.scene.add(p1);

    const p2 = MeshFactory.createPalmTree(5.5);
    p2.position.set(-11.5, 0, 0);
    p2.rotation.y = 1.0;
    this.scene.add(p2);

    // Right Palms
    const p3 = MeshFactory.createPalmTree(6.8);
    p3.position.set(8.5, 0, -3.5);
    p3.rotation.y = -0.8;
    this.scene.add(p3);

    const p4 = MeshFactory.createPalmTree(5.2);
    p4.position.set(11.5, 0, 1);
    p4.rotation.y = 2.2;
    this.scene.add(p4);

    this.createBeachArch();

    const star1 = MeshFactory.createStarfish(0xff6348);
    star1.position.set(-2.2, 0.05, 1.8);
    this.scene.add(star1);

    const star2 = MeshFactory.createStarfish(0xff9f43);
    star2.position.set(2.8, 0.05, 1.2);
    this.scene.add(star2);

    const shell1 = MeshFactory.createSeashell(0xffe4b5);
    shell1.position.set(-3.2, 0.05, 2.5);
    this.scene.add(shell1);

    const shell2 = MeshFactory.createSeashell(0xffffff);
    shell2.position.set(3.4, 0.05, 2.8);
    this.scene.add(shell2);

    this.createSkyClouds();
  }

  createBeachArch() {
    const archGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd35400, roughness: 0.7 });

    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 5.5, 8), woodMat);
    postL.position.set(-4.2, 2.75, 0);
    postL.castShadow = true;
    archGroup.add(postL);

    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 5.5, 8), woodMat);
    postR.position.set(4.2, 2.75, 0);
    postR.castShadow = true;
    archGroup.add(postR);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.7, 0.5), woodMat);
    beam.position.set(0, 5.4, 0);
    beam.castShadow = true;
    archGroup.add(beam);

    const flagColors = [0xff4757, 0x2ed573, 0x1e90ff, 0xffa502, 0x9b59b6];
    for (let i = 0; i < 9; i++) {
      const flagMat = new THREE.MeshStandardMaterial({
        color: flagColors[i % flagColors.length],
        side: THREE.DoubleSide
      });
      const flagGeo = new THREE.ConeGeometry(0.32, 0.6, 3);
      flagGeo.rotateZ(Math.PI);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(-3.6 + i * 0.9, 4.75, 0);
      archGroup.add(flag);
    }

    archGroup.position.set(0, 0, -11);
    this.scene.add(archGroup);
  }

  createSkyClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.4,
      emissive: 0xffffff,
      emissiveIntensity: 0.15,
      transparent: true,
      opacity: 0.96
    });

    const createCloud = (x, y, z, scale) => {
      const group = new THREE.Group();
      const numPuffs = 6;
      for (let i = 0; i < numPuffs; i++) {
        const radius = 1.1 + Math.random() * 0.9;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 14), cloudMat);
        puff.position.set((i - 2.5) * 1.3, (Math.random() - 0.2) * 0.8, (Math.random() - 0.5) * 0.6);
        group.add(puff);
      }
      group.position.set(x, y, z);
      group.scale.set(scale, scale, scale);
      this.scene.add(group);
    };

    createCloud(-12, 22, -18, 2.2);
    createCloud(10, 24, -20, 2.6);
    createCloud(0, 25, -22, 3.0);
  }
}
