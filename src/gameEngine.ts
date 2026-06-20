import { Vector2, EnemyType, Weapon, GameStateUI } from './types';
import { distance, normalize, sub, mult, add, clamp, randomRange } from './mathUtils';
import { WEAPONS, GRENADE } from './weapons';
import { playSound, startBGM } from './audio';

interface Camera {
  x: number;
  y: number;
}

export class GameEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number = 0;
  height: number = 0;
  
  // State Setters for React UI
  setUiState: (state: Partial<GameStateUI>) => void;

  camera: Camera = { x: 0, y: 0 };
  
  // Player
  player: {
    pos: Vector2;
    vel: Vector2;
    radius: number;
    hp: number;
    maxHp: number;
    angle: number;
    speed: number;
    scrap: number;
    inventory: Weapon[];
    weaponIndex: number;
    lastShot: number;
    lastGrenade: number;
    dashCooldown: number;
  } = {
    pos: { x: 0, y: 0 },
    vel: { x: 0, y: 0 },
    radius: 12,
    hp: 100,
    maxHp: 100,
    angle: 0,
    speed: 300,
    scrap: 0,
    inventory: [
      WEAPONS.find(w => w.id === 'glock')!,
      WEAPONS.find(w => w.id === 'ak47')!, 
      WEAPONS.find(w => w.id === 'knife')!,
      WEAPONS.find(w => w.id === 'frag')!
    ], // Start with 4 slots
    weaponIndex: 0,
    lastShot: 0,
    lastGrenade: 0,
    dashCooldown: 0,
  };

  // Entities
  enemies: any[] = [];
  projectiles: any[] = [];
  particles: any[] = [];
  pickups: any[] = [];
  texts: any[] = [];

  // Input State
  keys: { [key: string]: boolean } = {};
  mouseX: number = 0;
  mouseY: number = 0;
  mouseDown: boolean = false;

  // Game State
  lastTime: number = 0;
  wave: number = 1;
  enemiesToSpawn: number = 10;
  spawnTimer: number = 0;
  bulletTime: number = 100;
  bulletTimeActive: boolean = false;
  fusionActive: boolean = false;
  fusionTimer: number = 0;
  bossSpawnedThisWave: boolean = false;

  toasts: { id: number; message: string; color: string; life: number }[] = [];
  toastIdPrefix: number = 0;
  recentKills: number[] = [];
  
  isGameOver: boolean = false;
  bgGridOffset = { x: 0, y: 0 };

  gameStarted: boolean = false;

  constructor(canvas: HTMLCanvasElement, setUiState: (state: Partial<GameStateUI>) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.setUiState = setUiState;
    
    this.resize();
    window.addEventListener('resize', this.resize);
    
    // Bind Inputs
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    
    this.initWave();
  }

  destroy = () => {
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
  };

  resize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  };

  startAudioEngine = () => {
    if (!this.gameStarted) {
      this.gameStarted = true;
      startBGM();
    }
  }

  handleKeyDown = (e: KeyboardEvent) => {
    this.startAudioEngine();
    this.keys[e.key.toLowerCase()] = true;

    // Weapon swap slots (1 to 4)
    if (e.key === '1') { this.player.weaponIndex = 0; this.updateUI(); }
    if (e.key === '2') { this.player.weaponIndex = 1; this.updateUI(); }
    if (e.key === '3') { this.player.weaponIndex = 2; this.updateUI(); }
    if (e.key === '4') { this.player.weaponIndex = 3; this.updateUI(); }

    if (e.key === 'q') {
      this.player.weaponIndex = (this.player.weaponIndex - 1 + this.player.inventory.length) % this.player.inventory.length;
      this.updateUI();
    }
    if (e.key === 'e') {
      this.player.weaponIndex = (this.player.weaponIndex + 1) % this.player.inventory.length;
      this.updateUI();
    }
    // Grenade
    if (e.key === 'g' && performance.now() - this.player.lastGrenade > 2000) {
      this.throwGrenade();
      this.player.lastGrenade = performance.now();
    }
    // Bullet Time (Shift)
    if (e.key === 'shift' && this.bulletTime > 20) {
      this.bulletTimeActive = true;
    }
    // Fusion (F)
    if (e.key === 'f' && this.player.scrap >= 50 && !this.fusionActive) {
      this.player.scrap -= 50;
      this.fusionActive = true;
      this.fusionTimer = 5; // 5 seconds
      this.addText(this.player.pos, "FUSION OVERDRIVE!", "#f0f");
      this.updateUI();
    }
    // Restart
    if (e.key === 'r' && this.isGameOver) {
      this.restart();
    }
  };

  handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.key.toLowerCase()] = false;
    if (e.key === 'shift') {
      this.bulletTimeActive = false;
    }
  };

  handleMouseMove = (e: MouseEvent) => {
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
  };

  handleMouseDown = (e: MouseEvent) => {
    this.startAudioEngine();
    if (e.button === 0) this.mouseDown = true;
  };

  handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDown = false;
  };

  addToast = (message: string, color: string) => {
    this.toasts.push({ id: this.toastIdPrefix++, message, color, life: 3.0 });
    this.updateUI();
  }

  updateUI = () => {
    this.setUiState({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      scrap: this.player.scrap,
      wave: this.wave,
      weapon: this.player.inventory[this.player.weaponIndex],
      equippedSlots: this.player.inventory,
      weaponIndex: this.player.weaponIndex,
      bulletTime: this.bulletTime,
      fusion: this.fusionTimer > 0 ? this.fusionTimer * 20 : 0,
      toasts: [...this.toasts]
    });
  };

  restart = () => {
    this.player.hp = this.player.maxHp = 100;
    this.player.scrap = 0;
    this.player.pos = { x: 0, y: 0 };
    this.player.inventory = [
      WEAPONS.find(w => w.id === 'glock')!,
      WEAPONS.find(w => w.id === 'ak47')!, 
      WEAPONS.find(w => w.id === 'knife')!,
      WEAPONS.find(w => w.id === 'frag')!
    ];
    this.player.weaponIndex = 0;
    this.wave = 1;
    this.enemiesToSpawn = 10;
    this.spawnTimer = 0;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.pickups = [];
    this.isGameOver = false;
    this.bulletTime = 100;
    this.bulletTimeActive = false;
    this.fusionActive = false;
    this.fusionTimer = 0;
    this.bossSpawnedThisWave = false;
    this.toasts = [];
    this.recentKills = [];
    this.initWave();
    this.updateUI();
  }

  buyWeapon = (weaponId: string) => {
    const w = WEAPONS.find(w => w.id === weaponId)!;
    if (this.player.scrap >= w.cost) {
      if (this.player.inventory.find(i => i.id === w.id)) return; // Already have it
      this.player.scrap -= w.cost;
      
      // Determine slot
      let slotIndex = 0;
      if (w.category === 'Handgun') slotIndex = 0;
      else if (w.category === 'Rifle' || w.category === 'Heavy') slotIndex = 1;
      else if (w.category === 'Melee') slotIndex = 2;
      else if (w.category === 'Throwable') slotIndex = 3;

      this.player.inventory[slotIndex] = w;
      this.player.weaponIndex = slotIndex;
      
      this.updateUI();
      this.addText(this.player.pos, `EQUIPPED: ${w.name}`, w.color);
    }
  }

  initWave = () => {
    this.enemiesToSpawn = 5 + this.wave * 5;
    this.addText(this.player.pos, `WAVE ${this.wave}`, "#fff", 2);
  };

  spawnEnemy = () => {
    let angle = Math.random() * Math.PI * 2;
    let dist = Math.random() * 200 + 600; // spawn offscreen
    let pos = { x: this.player.pos.x + Math.cos(angle) * dist, y: this.player.pos.y + Math.sin(angle) * dist };
    
    // Choose enemy type based on wave
    let type: EnemyType = 'drone';
    let hp = 30 + this.wave * 5;
    let speed = 150 + Math.random() * 50;
    let radius = 12;
    let color = '#ef4444'; // red-500

    const r = Math.random();
    if (this.wave % 5 === 0 && this.enemiesToSpawn === 1 && !this.bossSpawnedThisWave) {
      type = 'boss';
      hp = 500 * this.wave;
      speed = 100;
      radius = 40;
      color = '#dc2626'; // red-600
      this.bossSpawnedThisWave = true;
    } else if (this.wave > 2 && r < 0.3) {
      type = 'scrapper';
      hp *= 2;
      speed *= 0.7;
      radius = 18;
      color = '#f97316'; // orange-500
    } else if (this.wave > 4 && r < 0.5) {
      type = 'sniper';
      hp *= 1.5;
      speed *= 0.5;
      radius = 14;
      color = '#8b5cf6'; // violet-500
    } else if (this.wave > 6 && r < 0.6) {
      type = 'mech';
      hp *= 5;
      speed *= 0.4;
      radius = 30;
      color = '#ec4899'; // pink-500
    }

    this.enemies.push({ pos, vel: {x:0, y:0}, hp, maxHp: hp, speed, radius, color, type, lastShot: 0 });
  };

  throwGrenade = () => {
    const grenadeWeapon = this.player.inventory[3];
    if (!grenadeWeapon) return;

    const mouseWorld = { x: this.mouseX + this.camera.x, y: this.mouseY + this.camera.y };
    let dir = normalize(sub(mouseWorld, this.player.pos));
    
    this.projectiles.push({
      pos: { ...this.player.pos },
      vel: mult(dir, grenadeWeapon.bulletSpeed),
      life: 1.5, // explodes in 1.5s
      damage: grenadeWeapon.damage,
      owner: 'player',
      weapon: grenadeWeapon,
      piercing: grenadeWeapon.piercing,
      hitIds: new Set()
    });
  }

  fireWeapon = (time: number) => {
    const weapon = this.player.inventory[this.player.weaponIndex];
    if (!weapon) return;
    if (time - this.player.lastShot < 1000 / weapon.fireRate) return;
    
    // Auto click check
    if (!weapon.automatic && this.mouseDown && time - this.player.lastShot < 1000) {
      // Allow holding for automatic, but if not automatic, require fresh click.
      // Simplification: We'll just enforce fireRate logic. Not true semi-auto, but good enough for twin stick.
    }

    this.player.lastShot = time;

    // Melee Logic
    if (weapon.melee) {
      playSound('melee');
      // create a quick slash particle effect and damage in arc
      this.createMeleeSlash(weapon);
      return;
    }

    // Audio SFX
    if (weapon.category === 'Handgun') playSound('shoot_handgun');
    else if (weapon.id === 'energy_rifle') playSound('shoot_energy');
    else if (weapon.category === 'Heavy') playSound('shoot_heavy');
    else playSound('shoot_rifle');

    // Ranged
    let pellets = weapon.pellets;
    if (this.fusionActive) pellets *= 2; // Fusion bonus

    for (let i = 0; i < pellets; i++) {
        let spread = (Math.random() - 0.5) * weapon.spread;
        if (this.fusionActive) spread *= 1.5; // wilder

        let angle = this.player.angle + spread;
        let dir = { x: Math.cos(angle), y: Math.sin(angle) };

        this.projectiles.push({
          pos: { ...this.player.pos },
          vel: mult(dir, weapon.bulletSpeed),
          life: 2.0,
          damage: weapon.damage,
          owner: 'player',
          weapon: weapon,
          piercing: weapon.piercing,
          hitIds: new Set()
        });
    }

    // Screen shake or kickback
    this.camera.x += (Math.random()-0.5) * 5;
    this.camera.y += (Math.random()-0.5) * 5;
  };

  createMeleeSlash = (weapon: Weapon) => {
    const reach = 60;
    const arc = Math.PI / 2; // 90 degrees
    
    // Hit detection
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      let e = this.enemies[i];
      let dist = distance(this.player.pos, e.pos);
      if (dist < reach + e.radius) {
        let dirToEnemy = normalize(sub(e.pos, this.player.pos));
        let angleToEnemy = Math.atan2(dirToEnemy.y, dirToEnemy.x);
        
        let diff = Math.abs(angleToEnemy - this.player.angle);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        
        if (diff < arc / 2) {
          e.hp -= weapon.damage;
          this.createParticles(e.pos, weapon.color, 5);
          // Knockback
          e.pos = add(e.pos, mult(dirToEnemy, 20));
          if (e.hp <= 0) this.killEnemy(i);
        }
      }
    }

    // Visual
    this.particles.push({
      pos: { ...this.player.pos },
      vel: { x: 0, y: 0 },
      life: 0.15,
      type: 'slash',
      angle: this.player.angle,
      color: weapon.color,
      radius: reach
    });
  }

  killEnemy = (index: number) => {
    playSound('kill');
    const e = this.enemies[index];
    
    // Toast logic
    if (e.type === 'boss') {
      this.addToast("BOSS EXECUTION", "#ec4899");
    }

    this.recentKills.push(performance.now());
    this.recentKills = this.recentKills.filter(t => performance.now() - t < 1500);
    if (this.recentKills.length === 3) {
      this.addToast("MULTI-KILL", "#facc15");
    } else if (this.recentKills.length === 5) {
      this.addToast("ULTRA-KILL", "#ef4444");
    }

    // Spawn Scrap
    const scrapAmount = Math.floor(e.maxHp / 10);
    for(let i=0; i<scrapAmount; i++) {
       this.pickups.push({
         pos: { ...e.pos },
         vel: { x: (Math.random()-0.5)*100, y: (Math.random()-0.5)*100 },
         life: 10, // 10 seconds to pickup
         type: 'scrap'
       });
    }

    this.createParticles(e.pos, e.color, 20);
    this.enemies.splice(index, 1);
  };

  createParticles = (pos: Vector2, color: string, count: number, speedMult: number = 1) => {
    for (let i = 0; i < count; i++) {
      let angle = Math.random() * Math.PI * 2;
      let speed = Math.random() * 100 * speedMult;
      this.particles.push({
        pos: { ...pos },
        vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        life: Math.random() * 0.5 + 0.2, // 0.2 - 0.7 sec
        maxLife: 0.7,
        color,
        type: 'spark',
        radius: Math.random() * 3 + 1
      });
    }
  };

  createExplosion = (pos: Vector2, radius: number, damage: number, color: string) => {
    playSound('explosion');
    this.createParticles(pos, color, 40, 3);
    this.camera.x += (Math.random()-0.5) * 20;
    this.camera.y += (Math.random()-0.5) * 20;

    // Damage enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      let e = this.enemies[i];
      let dist = distance(pos, e.pos);
      if (dist < radius + e.radius) {
        e.hp -= damage;
        if (e.hp <= 0) this.killEnemy(i);
      }
    }
    // Also damage player if too close!
    if (distance(pos, this.player.pos) < radius) {
       this.player.hp -= damage * 0.3;
       this.addText(this.player.pos, `-${Math.floor(damage * 0.3)}`, '#f00');
       playSound('hit');
       if(this.player.hp <= 0) this.isGameOver = true;
       this.updateUI();
    }
  }

  addText = (pos: Vector2, text: string, color: string, life = 1) => {
    this.texts.push({
      pos: { ...pos },
      text, color, life, maxLife: life
    });
  }

  update = (time: number) => {
    if (this.lastTime === 0) this.lastTime = time;
    let dt = (time - this.lastTime) / 1000; // delta time in seconds
    this.lastTime = time;

    // Cap dt to prevent huge jumps if tab was suspended
    if (dt > 0.1) dt = 0.1;

    if (this.isGameOver) return; // Freeze simulation

    // Bullet Time logic
    if (this.bulletTimeActive) {
      dt *= 0.3; // Slow down the world
      this.bulletTime -= 20 * (time - this.lastTime)/1000; // Consume meter
      if (this.bulletTime <= 0) {
        this.bulletTime = 0;
        this.bulletTimeActive = false;
      }
      this.updateUI();
    } else {
      if (this.bulletTime < 100) {
        this.bulletTime += 5 * dt; // Recover slowly
        this.updateUI();
      }
    }

    // Fusion Logic
    if (this.fusionActive) {
      this.fusionTimer -= dt;
      if(this.fusionTimer <= 0) {
         this.fusionActive = false;
         this.fusionTimer = 0;
      }
      this.updateUI();
    }

    // --- Player Movement (Real Time) ---
    // Note: Player moves in real time even in bullet time to feel powerful
    let pdt = this.bulletTimeActive ? dt / 0.3 : dt; 

    let moveDir = { x: 0, y: 0 };
    if (this.keys['arrowup']) moveDir.y -= 1;
    if (this.keys['arrowdown']) moveDir.y += 1;
    if (this.keys['arrowleft']) moveDir.x -= 1;
    if (this.keys['arrowright']) moveDir.x += 1;

    if (moveDir.x !== 0 || moveDir.y !== 0) {
      moveDir = normalize(moveDir);
      this.player.pos.x += moveDir.x * this.player.speed * pdt;
      this.player.pos.y += moveDir.y * this.player.speed * pdt;
    }

    // Keep player in bounds (optional, but good for arena)
    const bounds = 2000;
    this.player.pos.x = clamp(this.player.pos.x, -bounds, bounds);
    this.player.pos.y = clamp(this.player.pos.y, -bounds, bounds);

    // Aim angle
    const mouseWorld = { x: this.mouseX + this.camera.x, y: this.mouseY + this.camera.y };
    this.player.angle = Math.atan2(mouseWorld.y - this.player.pos.y, mouseWorld.x - this.player.pos.x);

    // Camera follow and smooth damp
    const targetCamX = this.player.pos.x - this.width / 2;
    const targetCamY = this.player.pos.y - this.height / 2;
    this.camera.x += (targetCamX - this.camera.x) * 10 * pdt;
    this.camera.y += (targetCamY - this.camera.y) * 10 * pdt;

    // Shooting
    if (this.mouseDown) {
      this.fireWeapon(time);
    }

    // --- Spawning ---
    if (this.enemiesToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.enemiesToSpawn--;
        this.spawnTimer = Math.max(0.2, 1.5 - this.wave * 0.1); 
      }
    } else if (this.enemies.length === 0) {
      // Wave Complete
      this.wave++;
      this.initWave();
      // Heal player slightly between waves
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.updateUI();
    }

    // --- Update Enemies ---
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      let e = this.enemies[i];
      let distToPlayer = distance(e.pos, this.player.pos);
      
      // Behavior AI
      if (e.type === 'sniper' || e.type === 'mech') {
         // Try to maintain distance
         let idealDist = e.type === 'sniper' ? 400 : 200;
         if (distToPlayer > idealDist) {
            let dir = normalize(sub(this.player.pos, e.pos));
            e.pos = add(e.pos, mult(dir, e.speed * dt));
         } else if (distToPlayer < idealDist - 50) {
             let dir = normalize(sub(e.pos, this.player.pos));
             e.pos = add(e.pos, mult(dir, e.speed * dt)); // retreat
         }

         // Shoot
         e.lastShot -= dt;
         if (e.lastShot <= 0) {
            let fireRate = e.type === 'sniper' ? 2 : 0.5; // per sec
            e.lastShot = fireRate;
            let dir = normalize(sub(this.player.pos, e.pos));
            this.projectiles.push({
              pos: { ...e.pos },
              vel: mult(dir, e.type === 'sniper' ? 800 : 400),
              life: 3,
              damage: e.type === 'sniper' ? 30 : 15,
              owner: 'enemy',
              weapon: { color: e.color, size: e.type==='sniper'? 4 : 6 },
              piercing: 1,
              hitIds: new Set()
            });
         }
      } else {
         // Chase
         let dir = normalize(sub(this.player.pos, e.pos));
         e.pos = add(e.pos, mult(dir, e.speed * dt));
      }

      // Enemy Player Collision (Melee damage)
      if (distToPlayer < e.radius + this.player.radius) {
         this.player.hp -= 20 * dt; // Continuous damage
         if (this.player.hp <= 0 && !this.isGameOver) {
             this.isGameOver = true;
         }
         this.updateUI();
         
         // Push away slightly
         let pushDir = normalize(sub(this.player.pos, e.pos));
         this.player.pos = add(this.player.pos, mult(pushDir, 50 * dt));
      }
    }

    // --- Update Projectiles ---
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      let p = this.projectiles[i];
      p.life -= dt;
      p.pos = add(p.pos, mult(p.vel, dt));

      if (p.life <= 0) {
        if (p.weapon.explosive) {
           this.createExplosion(p.pos, p.weapon.explosionRadius, p.damage, p.weapon.color);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check collisions
      let hit = false;
      if (p.owner === 'player') {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          let e = this.enemies[j];
          if (distance(p.pos, e.pos) < e.radius + (p.weapon.size || 2)) {
            // Already hit this enemy once (for piercing)
            if (p.hitIds.has(j)) continue;

            p.hitIds.add(j);
            e.hp -= p.damage;
            p.piercing--;
            
            this.createParticles(p.pos, e.color, 5);

            if (p.weapon.explosive) {
               this.createExplosion(p.pos, p.weapon.explosionRadius, p.damage, p.weapon.color);
               p.piercing = 0; // explode immediately destroys projectile
            }

            if (e.hp <= 0) {
              this.killEnemy(j);
            }
            if (p.piercing <= 0) {
              hit = true;
              break;
            }
          }
        }
      } else {
         // Enemy projectile hitting player
         let distToPlayer = distance(p.pos, this.player.pos);
         if (distToPlayer < this.player.radius + (p.weapon.size || 2)) {
             this.player.hp -= p.damage;
             hit = true;
             playSound('hit');
             this.addText(this.player.pos, `-${p.damage}`, '#f00');
             if (this.player.hp <= 0) this.isGameOver = true;
             this.updateUI();
             this.createParticles(p.pos, '#f00', 10);
         } else if (!p.nearMissTracked && distToPlayer < (this.player.radius + 20)) {
             p.nearMissTracked = true;
             // If player is moving, it's a dodge
             if (this.keys['arrowup'] || this.keys['arrowdown'] || this.keys['arrowleft'] || this.keys['arrowright']) {
                 this.addToast("PERFECT DODGE", "#38bdf8"); // sky-400
                 this.bulletTime = Math.min(100, this.bulletTime + 15);
                 this.updateUI();
             }
         }
      }

      if (hit) {
        this.projectiles.splice(i, 1);
      }
    }

    // --- Update Pickups ---
    for (let i = this.pickups.length - 1; i >= 0; i--) {
       let p = this.pickups[i];
       p.life -= dt;
       
       // Friction
       p.vel.x *= 0.95;
       p.vel.y *= 0.95;
       p.pos = add(p.pos, mult(p.vel, dt));

       // Magnetic to player
       let dist = distance(p.pos, this.player.pos);
       if (dist < 150) {
           let dir = normalize(sub(this.player.pos, p.pos));
           p.pos = add(p.pos, mult(dir, 300 * dt));
       }

       if (dist < this.player.radius + 10) {
           this.player.scrap += 1;
           this.updateUI();
           this.pickups.splice(i, 1);
           continue;
       }

       if (p.life <= 0) {
          this.pickups.splice(i, 1);
       }
    }

    // --- Update Particles ---
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.pos = add(p.pos, mult(p.vel, dt));
    }

    // --- Update Texts ---
    for (let i = this.texts.length - 1; i >= 0; i--) {
       let t = this.texts[i];
       t.life -= dt;
       t.pos.y -= 20 * dt; // Float up
       if (t.life <= 0) {
         this.texts.splice(i, 1);
       }
    }

    // --- Update Toasts ---
    let toastsChanged = false;
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) {
        this.toasts.splice(i, 1);
        toastsChanged = true;
      }
    }
    if (toastsChanged) {
      this.updateUI();
    }
  };

  draw = () => {
    // Clear & Background
    this.ctx.fillStyle = '#0f172a'; // slate-900
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.save();
    this.ctx.translate(-this.camera.x, -this.camera.y);

    // Draw Grid (Cyberpunk floor)
    this.ctx.strokeStyle = '#1e293b'; // slate-800
    this.ctx.lineWidth = 2;
    const gridSize = 100;
    const startX = Math.floor(this.camera.x / gridSize) * gridSize;
    const startY = Math.floor(this.camera.y / gridSize) * gridSize;

    this.ctx.beginPath();
    for (let x = startX; x < this.camera.x + this.width; x += gridSize) {
      this.ctx.moveTo(x, this.camera.y);
      this.ctx.lineTo(x, this.camera.y + this.height);
    }
    for (let y = startY; y < this.camera.y + this.height; y += gridSize) {
      this.ctx.moveTo(this.camera.x, y);
      this.ctx.lineTo(this.camera.x + this.width, y);
    }
    this.ctx.stroke();

    // Set Global Effects
    this.ctx.globalCompositeOperation = 'lighter';

    // Pickups (Scrap)
    for (let p of this.pickups) {
      this.ctx.fillStyle = '#fde047'; // yellow-300
      this.ctx.globalAlpha = p.life < 2 ? p.life / 2 : 1;
      this.ctx.beginPath();
      this.ctx.arc(p.pos.x, p.pos.y, 4, 0, Math.PI * 2);
      this.ctx.fill();
      // Glow
      this.ctx.shadowColor = '#fde047';
      this.ctx.shadowBlur = 10;
      this.ctx.fill();
      this.ctx.shadowBlur = 0;
    }
    this.ctx.globalAlpha = 1;

    // Particles
    for (let p of this.particles) {
      if (p.type === 'slash') {
         this.ctx.strokeStyle = p.color;
         this.ctx.lineWidth = 4;
         this.ctx.beginPath();
         this.ctx.arc(p.pos.x, p.pos.y, p.radius, p.angle - Math.PI/4, p.angle + Math.PI/4);
         this.ctx.stroke();
         this.ctx.shadowColor = p.color;
         this.ctx.shadowBlur = 15;
         this.ctx.stroke();
         this.ctx.shadowBlur = 0;
      } else {
        this.ctx.fillStyle = p.color;
        this.ctx.globalAlpha = p.life / p.maxLife;
        this.ctx.beginPath();
        this.ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    this.ctx.globalAlpha = 1;

    this.ctx.globalCompositeOperation = 'source-over'; // Reset for characters

    // Enemies
    for (let e of this.enemies) {
      // Body
      this.ctx.fillStyle = e.color;
      this.ctx.beginPath();
      this.ctx.arc(e.pos.x, e.pos.y, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Eye glow
      this.ctx.fillStyle = '#fff';
      this.ctx.beginPath();
      let dirToPlayer = normalize(sub(this.player.pos, e.pos));
      this.ctx.arc(e.pos.x + dirToPlayer.x * (e.radius/2), e.pos.y + dirToPlayer.y * (e.radius/2), e.radius/3, 0, Math.PI * 2);
      this.ctx.fill();

      // HP Bar
      if (e.hp < e.maxHp) {
         this.ctx.fillStyle = '#000';
         this.ctx.fillRect(e.pos.x - 15, e.pos.y - e.radius - 10, 30, 4);
         this.ctx.fillStyle = '#ef4444';
         this.ctx.fillRect(e.pos.x - 15, e.pos.y - e.radius - 10, 30 * (e.hp / e.maxHp), 4);
      }
    }

    // Player
    if (!this.isGameOver) {
      this.ctx.save();
      this.ctx.translate(this.player.pos.x, this.player.pos.y);
      this.ctx.rotate(this.player.angle);

      // Player Body
      this.ctx.fillStyle = '#38bdf8'; // sky-400
      this.ctx.beginPath();
      this.ctx.arc(0, 0, this.player.radius, 0, Math.PI * 2);
      this.ctx.fill();
      
      this.ctx.shadowColor = '#38bdf8';
      this.ctx.shadowBlur = this.fusionActive ? 20 : 10;
      this.ctx.fill();
      this.ctx.shadowBlur = 0;

      // Gun barrel / Sword hold
      let wpn = this.player.inventory[this.player.weaponIndex];
      this.ctx.fillStyle = wpn.color;
      if (wpn.melee) {
         // Draw stick
         this.ctx.fillRect(this.player.radius - 2, -2, 20, 4); 
      } else {
         this.ctx.fillRect(this.player.radius, -this.player.radius/2, 15, this.player.radius);
      }

      this.ctx.restore();
    }

    this.ctx.globalCompositeOperation = 'lighter';
    // Projectiles
    for (let p of this.projectiles) {
      this.ctx.fillStyle = p.weapon.color;
      this.ctx.beginPath();
      
      if (p.weapon.explosive) {
         this.ctx.arc(p.pos.x, p.pos.y, p.weapon.size, 0, Math.PI * 2);
         this.ctx.fill();
         // Pulse effect
         this.ctx.beginPath();
         this.ctx.arc(p.pos.x, p.pos.y, p.weapon.size * 2 + Math.sin(performance.now()/50)*2, 0, Math.PI*2);
         this.ctx.strokeStyle = p.weapon.color;
         this.ctx.stroke();
      } else {
         // Line based bullet
         let length = 10 + (p.weapon.size * 2);
         let dir = normalize(p.vel);
         this.ctx.moveTo(p.pos.x, p.pos.y);
         this.ctx.lineTo(p.pos.x - dir.x * length, p.pos.y - dir.y * length);
         this.ctx.lineWidth = p.weapon.size || 2;
         this.ctx.strokeStyle = p.weapon.color;
         this.ctx.stroke();
         
         this.ctx.shadowColor = p.weapon.color;
         this.ctx.shadowBlur = 10;
         this.ctx.stroke();
         this.ctx.shadowBlur = 0;
      }
    }

    this.ctx.globalCompositeOperation = 'source-over';

    // Floating Texts
    this.ctx.font = 'bold 16px monospace';
    this.ctx.textAlign = 'center';
    for(let t of this.texts) {
       this.ctx.fillStyle = t.color;
       this.ctx.globalAlpha = t.life / t.maxLife;
       this.ctx.fillText(t.text, t.pos.x, t.pos.y);
    }
    this.ctx.globalAlpha = 1;

    this.ctx.restore();

    // Vignette / Post Processing
    if (this.bulletTimeActive) {
      this.ctx.fillStyle = 'rgba(139, 92, 246, 0.1)'; // purple tint
      this.ctx.fillRect(0, 0, this.width, this.height);
    }
    if (this.isGameOver) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.fillStyle = '#ef4444';
      this.ctx.font = 'bold 48px monospace';
      this.ctx.textAlign = 'center';
      this.ctx.fillText("SYSTEM FAILURE", this.width / 2, this.height / 2);
      this.ctx.fillStyle = '#fff';
      this.ctx.font = '24px monospace';
      this.ctx.fillText("Press 'R' to Reboot", this.width / 2, this.height / 2 + 50);
    }
  };

  loop = (time: number) => {
    this.update(time);
    this.draw();
    requestAnimationFrame(this.loop);
  };

  start = () => {
    requestAnimationFrame(this.loop);
  };
}
