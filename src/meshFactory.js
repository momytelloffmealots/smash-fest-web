import * as THREE from 'three';

// Procedural 3D Mesh Generator for Smash Fest Beach Objects
export class MeshFactory {
  static createSandGround() {
    const geo = new THREE.PlaneGeometry(60, 60, 32, 32);
    // Slight wave distortion for natural sand dunes
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = Math.sin(vx * 0.2) * Math.cos(vy * 0.2) * 0.15;
      pos.setZ(i, vz);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf3d289, // Warm golden sand
      roughness: 0.9,
      metalness: 0.05
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Water Bottle: Conical top with white cap and blue wave band
  static createBottle(width = 0.9, height = 1.3, depth = 0.9) {
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(width * 0.95, height * 0.65, depth * 0.95);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x5dade2,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = -height * 0.15;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Conical white neck/top
    const topGeo = new THREE.ConeGeometry(width * 0.48, height * 0.45, 16);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xf5f7fa,
      roughness: 0.3,
      metalness: 0.3
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = height * 0.35;
    topMesh.castShadow = true;
    group.add(topMesh);

    // Decorative blue wave stripe
    const bandGeo = new THREE.CylinderGeometry(width * 0.38, width * 0.42, height * 0.12, 16);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x2471a3,
      roughness: 0.4
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.y = height * 0.22;
    group.add(bandMesh);

    return group;
  }

  // Orange Paint Jar with colorful rim and handles
  static createJar(width = 0.9, height = 0.9, depth = 0.9) {
    const group = new THREE.Group();

    // Main orange pot body
    const potGeo = new THREE.CylinderGeometry(width * 0.45, width * 0.42, height * 0.8, 16);
    const potMat = new THREE.MeshStandardMaterial({
      color: 0xf39c12, // Bright orange
      roughness: 0.4,
      metalness: 0.1
    });
    const potMesh = new THREE.Mesh(potGeo, potMat);
    potMesh.castShadow = true;
    potMesh.receiveShadow = true;
    group.add(potMesh);

    // Colorful blue-pink decorative rim
    const rimGeo = new THREE.TorusGeometry(width * 0.44, 0.08, 12, 24);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x00d2d3,
      roughness: 0.2,
      metalness: 0.3
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.y = height * 0.38;
    group.add(rimMesh);

    // Crown lid top
    const lidGeo = new THREE.CylinderGeometry(width * 0.3, width * 0.38, height * 0.15, 16);
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0xff6b81,
      roughness: 0.3
    });
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.position.y = height * 0.45;
    group.add(lidMesh);

    return group;
  }

  // Blue Engraved Stone Block
  static createStoneBlock(width = 0.9, height = 0.9, depth = 0.9) {
    const group = new THREE.Group();

    const geo = new THREE.BoxGeometry(width, height, depth);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x47597e,
      roughness: 0.7,
      metalness: 0.2
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Diamond relief on front
    const diamondGeo = new THREE.BoxGeometry(width * 0.45, height * 0.45, 0.08);
    diamondGeo.rotateZ(Math.PI / 4);
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0x293a58,
      roughness: 0.8
    });
    const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
    diamondMesh.position.z = depth * 0.48;
    group.add(diamondMesh);

    return group;
  }

  // TNT Explosive Barrel
  static createTNT(width = 0.9, height = 0.9, depth = 0.9) {
    const group = new THREE.Group();

    const barrelGeo = new THREE.CylinderGeometry(width * 0.48, width * 0.48, height, 16);
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0xeb4d4b,
      roughness: 0.5,
      metalness: 0.1,
      emissive: 0x550000,
      emissiveIntensity: 0.3
    });
    const barrelMesh = new THREE.Mesh(barrelGeo, barrelMat);
    barrelMesh.castShadow = true;
    barrelMesh.receiveShadow = true;
    group.add(barrelMesh);

    // Yellow warning band
    const bandGeo = new THREE.CylinderGeometry(width * 0.49, width * 0.49, height * 0.35, 16);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf1c40f,
      roughness: 0.4,
      emissive: 0x887700,
      emissiveIntensity: 0.3
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    group.add(bandMesh);

    return group;
  }

  // Decorative Palm Tree
  static createPalmTree(height = 6) {
    const group = new THREE.Group();

    // Curved Trunk
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.9 });
    const segments = 8;
    for (let i = 0; i < segments; i++) {
      const segH = height / segments;
      const segRadius = 0.35 - (i / segments) * 0.15;
      const geo = new THREE.CylinderGeometry(segRadius * 0.9, segRadius, segH, 8);
      const mesh = new THREE.Mesh(geo, trunkMat);
      mesh.position.y = (i + 0.5) * segH;
      mesh.position.x = Math.sin(i * 0.3) * 0.25;
      mesh.rotation.z = -Math.sin(i * 0.3) * 0.08;
      mesh.castShadow = true;
      group.add(mesh);
    }

    // Green Fronds / Leaves
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x27ae60, roughness: 0.6, side: THREE.DoubleSide });
    const numLeaves = 6;
    for (let i = 0; i < numLeaves; i++) {
      const angle = (i / numLeaves) * Math.PI * 2;
      const leafGeo = new THREE.ConeGeometry(0.8, 3.2, 4);
      leafGeo.rotateX(Math.PI / 3);
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0, height - 0.2, 0);
      leaf.rotation.y = angle;
      leaf.castShadow = true;
      group.add(leaf);
    }

    return group;
  }

  // Decorative Seashell
  static createSeashell(color = 0xffe4b5) {
    const geo = new THREE.ConeGeometry(0.2, 0.4, 6);
    geo.rotateZ(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  // Decorative Starfish
  static createStarfish(color = 0xff6348) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.6 });
    for (let i = 0; i < 5; i++) {
      const armGeo = new THREE.ConeGeometry(0.08, 0.35, 4);
      armGeo.rotateX(Math.PI / 2);
      const arm = new THREE.Mesh(armGeo, mat);
      arm.rotation.y = (i / 5) * Math.PI * 2;
      group.add(arm);
    }
    return group;
  }
}
