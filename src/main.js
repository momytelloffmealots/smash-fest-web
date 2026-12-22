import * as THREE from 'three';
import confetti from 'canvas-confetti';
import { soundFX } from './audio.js';
import { ParticleManager } from './particles.js';
import { CannonController } from './cannonController.js';
import { PhysicsWorld } from './physicsWorld.js';
import { BeachEnvironment } from './environment.js';
import { LEVELS } from './levelData.js';

class SmashFestBeachGame {
  constructor() {
    this.currentLevelIndex = 0;
    this.gameState = 'AIMING';
    this.ballsLeft = 25;
    this.hasFired = false;
    this.currentClearPct = 0;

    this.isPointerDown = false;
    this.fireTimer = 0;
    this.fireInterval = 0.085; // Rapid-fire rate

    this.container = document.getElementById('canvas-container');

    this.initThree();
    this.initGameSystems();
    this.initUI();
    this.initInputListeners();

    this.loadLevel(this.currentLevelIndex);

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initThree() {
    this.scene = new THREE.Scene();

    // Camera framed directly behind the cannon overlooking the target stand
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.set(0, 3.8, 8.8);
    this.camera.lookAt(0, 4.0, -3.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  initGameSystems() {
    this.environment = new BeachEnvironment(this.scene);
    this.particles = new ParticleManager(this.scene);
    this.physics = new PhysicsWorld(this.scene, this.particles, soundFX);
    this.cannon = new CannonController(this.scene);
  }

  initUI() {
    this.uiBallsCount = document.getElementById('balls-count');
    this.uiLevelName = document.getElementById('level-name');
    this.uiClearPct = document.getElementById('clear-pct');

    this.winModal = document.getElementById('win-modal');
    this.lossModal = document.getElementById('loss-modal');
    this.winScore = document.getElementById('win-score');
    this.lossScore = document.getElementById('loss-score');

    this.btnSettings = document.getElementById('btn-settings');
    this.btnNextLevel = document.getElementById('btn-next-level');
    this.btnRetry = document.getElementById('btn-retry');

    this.btnSettings.addEventListener('click', () => {
      const isMuted = soundFX.toggleMute();
      this.btnSettings.textContent = isMuted ? '🔇' : '⚙️';
    });

    this.btnNextLevel.addEventListener('click', () => {
      soundFX.playClick();
      this.hideModals();
      this.currentLevelIndex = (this.currentLevelIndex + 1) % LEVELS.length;
      this.loadLevel(this.currentLevelIndex);
    });

    this.btnRetry.addEventListener('click', () => {
      soundFX.playClick();
      this.hideModals();
      this.loadLevel(this.currentLevelIndex);
    });
  }

  initInputListeners() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const updateAimFromPointer = (clientX, clientY) => {
      const x = (clientX / window.innerWidth) * 2 - 1;
      const y = (clientY / window.innerHeight) * 2 - 1;
      this.cannon.setAim(x, y);
    };

    const handlePointerDown = (e) => {
      if (e.target.closest('.interactive')) return;
      if (this.gameState !== 'AIMING' && this.gameState !== 'FIRING') return;

      this.isPointerDown = true;
      updateAimFromPointer(e.clientX, e.clientY);
      this.tryFireBall();
    };

    const handlePointerMove = (e) => {
      updateAimFromPointer(e.clientX, e.clientY);
    };

    const handlePointerUp = () => {
      this.isPointerDown = false;
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }

  loadLevel(index) {
    this.hideModals();
    this.physics.clearWorld();

    const level = LEVELS[index];
    this.uiLevelName.textContent = `MÀN ${level.id}`;
    this.ballsLeft = level.balls;
    this.targetPercentage = level.targetPercentage;
    this.currentClearPct = 0;
    this.hasFired = false;
    this.isPointerDown = false;
    this.fireTimer = 0;

    this.uiBallsCount.textContent = this.ballsLeft;
    this.uiClearPct.textContent = '0%';

    level.build(this.physics);

    this.gameState = 'AIMING';
    this.settleTimer = 0;
  }

  tryFireBall() {
    if (this.ballsLeft <= 0) {
      if (this.gameState === 'AIMING' || this.gameState === 'FIRING') {
        this.gameState = 'SETTLING';
        this.settleTimer = 0;
      }
      return;
    }

    this.hasFired = true;
    this.gameState = 'FIRING';
    this.ballsLeft--;
    this.uiBallsCount.textContent = this.ballsLeft;

    const { position, velocity } = this.cannon.getFireVector(45);
    this.physics.spawnBall(position, velocity);

    this.cannon.triggerRecoil();
    soundFX.playCannonShot();
    this.particles.createExplosion(position, 1.2, false);

    if (this.ballsLeft <= 0) {
      this.gameState = 'SETTLING';
      this.settleTimer = 0;
    }
  }

  updateClearPercentageUI() {
    this.currentClearPct = this.physics.calculateClearPercentage();
    this.uiClearPct.textContent = `${this.currentClearPct}%`;
  }

  hideModals() {
    this.winModal.classList.remove('active');
    this.lossModal.classList.remove('active');
  }

  showWinModal() {
    if (this.gameState === 'VICTORY') return;
    this.gameState = 'VICTORY';
    this.isPointerDown = false;
    this.winScore.textContent = `${this.currentClearPct}%`;
    this.winModal.classList.add('active');
    soundFX.playWinFanfare();

    confetti({
      particleCount: 140,
      spread: 80,
      origin: { y: 0.6 }
    });
  }

  showLossModal() {
    if (this.gameState === 'DEFEAT') return;
    this.gameState = 'DEFEAT';
    this.isPointerDown = false;
    this.lossScore.textContent = `${this.currentClearPct}%`;
    this.lossModal.classList.add('active');
  }

  animate() {
    requestAnimationFrame(this.animate);

    const delta = this.clock.getDelta();

    if (this.isPointerDown && this.ballsLeft > 0 && (this.gameState === 'AIMING' || this.gameState === 'FIRING')) {
      this.fireTimer += delta;
      if (this.fireTimer >= this.fireInterval) {
        this.fireTimer = 0;
        this.tryFireBall();
      }
    }

    this.physics.update(delta);
    this.cannon.update(delta);
    this.particles.update(delta);

    this.cannon.updateTrajectory(14, 45, this.ballsLeft > 0 && (this.gameState === 'AIMING' || this.gameState === 'FIRING'));

    this.updateClearPercentageUI();

    if (this.hasFired) {
      if (this.currentClearPct >= this.targetPercentage && this.gameState !== 'VICTORY') {
        this.showWinModal();
      } else if (this.gameState === 'SETTLING') {
        this.settleTimer += delta;
        if (this.settleTimer > 2.8) {
          if (this.currentClearPct >= this.targetPercentage) {
            this.showWinModal();
          } else {
            this.showLossModal();
          }
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new SmashFestBeachGame();
});
