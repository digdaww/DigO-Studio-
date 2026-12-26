import * as THREE from 'three';
import type { MaterialPreset } from '../types/skillContract';

const weaveCache = new Map<string, THREE.CanvasTexture>();

function getMicroTexture(preset: MaterialPreset): THREE.CanvasTexture | null {
  if (preset === 'vinil' || preset === 'kartun') return null;
  const cached = weaveCache.get(preset);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (preset === 'kain') {
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const bright = ((x + y) / 4) % 2 === 0 ? 142 : 114;
        ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else {
    // lempung subtle grain
    for (let i = 0; i < 160; i++) {
      const x = (i * 29) % size;
      const y = (i * 47) % size;
      const v = i % 2 === 0 ? 136 : 120;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  weaveCache.set(preset, tex);
  return tex;
}

/**
 * Lapis Inti (GLTF-Safe Core): selalu menggunakan MeshStandardMaterial standar
 * sehingga aman ketika diekspor menggunakan GLTFExporter.
 */
export function createDigOMaterial(
  color: string,
  preset: MaterialPreset
): THREE.MeshStandardMaterial {
  const bumpMap = getMicroTexture(preset);
  switch (preset) {
    case 'kain':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.92,
        metalness: 0.0,
        bumpMap,
        bumpScale: bumpMap ? 0.012 : 0,
      });
    case 'lempung':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0.0,
        bumpMap,
        bumpScale: bumpMap ? 0.008 : 0,
      });
    case 'vinil':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.05,
      });
    case 'kartun':
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 1.0,
        metalness: 0.0,
      });
  }
}
