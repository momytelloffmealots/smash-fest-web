import * as THREE from 'three';

export class ParticleManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
  }

  // Create explosion smoke and fireball when TNT or Cannon shoots
  createExplosion(position, radius = 3, isTNT = false) {
    const particleCount = isTNT ? 40 : 25;
    const geometry = new THREE.DodecahedronGeometry(0.2, 1);

    for (let i = 0; i < particleCount; i++) {
      const isFire = Math.random() < 0.6;
      const color = isTNT
        ? (isFire ? new THREE.Color(0xff4500).lerp(new THREE.Color(0xffd700), Math.random()) : new THREE.Color(0x444444))
        : (isFire ? new THREE.Color(0xffaa00) : new THREE.Color(0xcccccc));

      const material = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.8,
        metalness: 0.1,
        transparent: true,
        opacity: 0.9,
        emissive: isFire ? color : new THREE.Color(0x000000),
        emissiveIntensity: isFire ? 0.8 : 0
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(position);

      const scale = (0.3 + Math.random() * 0.7) * (isTNT ? 1.5 : 1.0);
      mesh.scale.set(scale, scale, scale);

      const speed = (2 + Math.random() * 8) * (isTNT ? 1.4 : 1.0);
      const angleTheta = Math.random() * Math.PI * 2;
      const anglePhi = Math.random() * Math.PI;

      const velocity = new THREE.Vector3(
        Math.sin(anglePhi) * Math.cos(angleTheta) * speed,
        Math.cos(anglePhi) * speed + (isTNT ? 2 : 1),
        Math.sin(anglePhi) * Math.sin(angleTheta) * speed
      );

      this.scene.add(mesh);

      this.particles.push({
        mesh: mesh,
        velocity: velocity,
        life: 1.0,
        decay: 0.8 + Math.random() * 1.2,
        isFire: isFire,
        initialScale: scale
      });
    }

    // Shockwave Ring
    if (isTNT) {
      const ringGeo = new THREE.RingGeometry(0.2, 0.6, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(position);
      ring.rotation.x = Math.PI / 2;
      this.scene.add(ring);

      this.particles.push({
        mesh: ring,
        velocity: new THREE.Vector3(0, 0, 0),
        life: 1.0,
        decay: 2.5,
        isRing: true
      });
    }
  }

  // Create shatter debris particles when blocks get smashed
  createBlockShatter(position, colorHex, count = 12) {
    const geometry = new THREE.BoxGeometry(0.25, 0.25, 0.25);
    const color = new THREE.Color(colorHex);

    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.6,
        metalness: 0.2
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(position).add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 0.8
      ));

      const speed = 2 + Math.random() * 5;
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed + 1,
        (Math.random() - 0.5) * speed
      );

      const rotVelocity = new THREE.Vector3(
        Math.random() * 10 - 5,
        Math.random() * 10 - 5,
        Math.random() * 10 - 5
      );

      this.scene.add(mesh);

      this.particles.push({
        mesh: mesh,
        velocity: velocity,
        rotVelocity: rotVelocity,
        life: 1.0,
        decay: 1.2 + Math.random() * 0.8,
        isDebris: true
      });
    }
  }

  update(delta) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta * p.decay;

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.mesh.geometry) p.mesh.geometry.dispose();
        if (p.mesh.material) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      if (p.isRing) {
        const s = (1.0 - p.life) * 12 + 1;
        p.mesh.scale.set(s, s, s);
        p.mesh.material.opacity = p.life;
      } else {
        p.mesh.position.addScaledVector(p.velocity, delta);
        if (p.isDebris) {
          p.velocity.y -= 12 * delta; // gravity for debris
          p.mesh.rotation.x += p.rotVelocity.x * delta;
          p.mesh.rotation.y += p.rotVelocity.y * delta;
        } else {
          // Shrink & fade fire/smoke
          const currentScale = p.initialScale * p.life;
          p.mesh.scale.set(currentScale, currentScale, currentScale);
          p.mesh.material.opacity = p.life;
        }
      }
    }
  }
}
