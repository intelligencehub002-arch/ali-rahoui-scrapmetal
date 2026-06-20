import { Vector2 } from './types';

export const distance = (p1: Vector2, p2: Vector2) => Math.hypot(p2.x - p1.x, p2.y - p1.y);

export const normalize = (v: Vector2): Vector2 => {
  const len = Math.hypot(v.x, v.y);
  return len === 0 ? { x: 0, y: 0 } : { x: v.x / len, y: v.y / len };
};

export const magnitude = (v: Vector2) => Math.hypot(v.x, v.y);

export const add = (v1: Vector2, v2: Vector2): Vector2 => ({ x: v1.x + v2.x, y: v1.y + v2.y });

export const sub = (v1: Vector2, v2: Vector2): Vector2 => ({ x: v1.x - v2.x, y: v1.y - v2.y });

export const mult = (v: Vector2, n: number): Vector2 => ({ x: v.x * n, y: v.y * n });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const randomRange = (min: number, max: number) => Math.random() * (max - min) + min;

export const clamp = (val: number, min: number, max: number) => Math.min(Math.max(val, min), max);
