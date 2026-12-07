import * as THREE from 'three';
import { planksTexture, logTexture, stoneTexture, roofTexture, snowTextures, metalTexture, fabricTexture, barkTexture } from '../core/textures.js';

let M = null;
export function materials() {
  if (M) return M;
  const floor = planksTexture('floor', { base: [118, 78, 48], plank: 48 });
  const wall = planksTexture('wall', { base: [156, 116, 76], plank: 64, vertical: true, variance: 0.14 });
  const ceil = planksTexture('ceil', { base: [130, 96, 64], plank: 72, variance: 0.1 });
  const dark = planksTexture('dark', { base: [72, 48, 32], plank: 96, variance: 0.12 });
  const deck = planksTexture('deck', { base: [92, 74, 60], plank: 56, variance: 0.25 });
  const logs = logTexture();
  const stone = stoneTexture();
  const snow = snowTextures();
  M = {
    floor: new THREE.MeshStandardMaterial({ map: floor.map, normalMap: floor.normalMap, roughness: 0.72 }),
    wall: new THREE.MeshStandardMaterial({ map: wall.map, normalMap: wall.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.8 }),
    ceiling: new THREE.MeshStandardMaterial({ map: ceil.map, normalMap: ceil.normalMap, roughness: 0.85 }),
    darkWood: new THREE.MeshStandardMaterial({ map: dark.map, normalMap: dark.normalMap, roughness: 0.6 }),
    deck: new THREE.MeshStandardMaterial({ map: deck.map, normalMap: deck.normalMap, roughness: 0.9 }),
    logs: new THREE.MeshStandardMaterial({ map: logs.map, normalMap: logs.normalMap, roughness: 0.88 }),
    stone: new THREE.MeshStandardMaterial({ map: stone.map, normalMap: stone.normalMap, roughness: 0.92 }),
    roof: new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.6, metalness: 0.3 }),
    snow: new THREE.MeshStandardMaterial({ map: snow.map, normalMap: snow.normalMap, roughness: 0.85, color: 0xf2f6ff }),
    metal: new THREE.MeshStandardMaterial({ map: metalTexture(), roughness: 0.38, metalness: 0.85 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.45, metalness: 0.7 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x8a3b22, roughness: 0.55, metalness: 0.4 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.35, metalness: 0.1 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.5 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0xcfc6b1, roughness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),
    sofa: new THREE.MeshStandardMaterial({ map: fabricTexture('sofa', [112, 62, 46]), roughness: 0.95 }),
    blanket: new THREE.MeshStandardMaterial({ map: fabricTexture('bed', [58, 78, 104]), roughness: 0.95 }),
    linen: new THREE.MeshStandardMaterial({ map: fabricTexture('linen', [214, 208, 196]), roughness: 0.95 }),
    bark: new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 1 }),
    soot: new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, emissive: new THREE.Color(0xffa860), emissiveIntensity: 0, depthWrite: false }),
    lampOff: new THREE.MeshStandardMaterial({ color: 0xf3e3c3, roughness: 0.6, emissive: new THREE.Color(0xffc985), emissiveIntensity: 0 }),
    red: new THREE.MeshStandardMaterial({ color: 0x8c1d18, roughness: 0.5 }),
    green: new THREE.MeshStandardMaterial({ color: 0x2f4a32, roughness: 0.6 }),
    jerry: new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.4, metalness: 0.3 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xece3cc, roughness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.3, metalness: 1 }),
  };
  // Lampen-Materialien, die bei Strom leuchten
  M.lampMats = [M.lampOff];
  return M;
}
