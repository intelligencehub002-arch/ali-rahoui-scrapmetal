export interface Vector2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type EnemyType = 'drone' | 'scrapper' | 'sniper' | 'mech' | 'boss';
export type WeaponCategory = 'Handgun' | 'Rifle' | 'Heavy' | 'Melee' | 'Throwable';

export interface Weapon {
  id: string;
  name: string;
  category: WeaponCategory;
  damage: number;
  fireRate: number; // bullets per second
  bulletSpeed: number;
  piercing: number; // how many enemies it can hit
  spread: number; // radians
  pellets: number; // for shotgun
  color: string;
  size: number;
  automatic: boolean;
  unlocked: boolean;
  cost: number;
  explosive?: boolean;
  explosionRadius?: number;
  melee?: boolean;
  arcWeapon?: boolean;
}

export interface ToastItem {
  id: number;
  message: string;
  color: string;
  life: number;
}

export interface GameStateUI {
  hp: number;
  maxHp: number;
  scrap: number;
  wave: number;
  weapon: Weapon;
  equippedSlots: Weapon[];
  weaponIndex: number;
  bulletTime: number; // 0 to 100
  fusion: number; // 0 to 100
  toasts: ToastItem[];
}
