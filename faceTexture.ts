import * as THREE from 'three';
import type { ExpressionId } from '../types/skillContract';

/**
 * Menggambar tekstur wajah minimalis DigO Studio (alis + mata + pipi merona opsional)
 * di atas Canvas transparan yang ditempel sebagai decal ringan di depan kepala squircle.
 */
export function createFaceTexture(
  expression: ExpressionId,
  eyeStyle: 'arc' | 'bean' | 'half_lid',
  blush = true
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const ink = '#2D2520';
  const lx = 84;
  const rx = 172;
  const ey = 132;

  // Pipi merona cozy
  if (blush) {
    ctx.fillStyle = 'rgba(232, 122, 74, 0.28)';
    ctx.beginPath();
    ctx.ellipse(58, 162, 18, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(198, 162, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawArcEye = (cx: number, cy: number, tilt: number, curve: number, width = 10) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-20, curve > 0 ? 4 : -2);
    ctx.quadraticCurveTo(0, -curve, 20, curve > 0 ? 4 : -2);
    ctx.stroke();
    ctx.restore();
  };

  const drawBeanEye = (cx: number, cy: number, sy = 1.25) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 9.5, 9.5 * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    // highlight kecil khas DigO
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
  };

  const drawBrow = (cx: number, cy: number, tilt: number, curve = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.quadraticCurveTo(0, -curve, 19, 0);
    ctx.stroke();
    ctx.restore();
  };

  const baseBrow = (lt: number, rt: number, dy = -30, curve = 2) => {
    drawBrow(lx, ey + dy, lt, curve);
    drawBrow(rx, ey + dy, rt, curve);
  };

  const drawDefaultEyes = () => {
    if (eyeStyle === 'bean') {
      drawBeanEye(lx, ey + 4, 1.22);
      drawBeanEye(rx, ey + 4, 1.22);
    } else if (eyeStyle === 'half_lid') {
      drawBeanEye(lx, ey + 6, 0.85);
      drawBeanEye(rx, ey + 6, 0.85);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(lx - 15, ey - 1);
      ctx.lineTo(lx + 15, ey - 1);
      ctx.moveTo(rx - 15, ey - 1);
      ctx.lineTo(rx + 15, ey - 1);
      ctx.stroke();
    } else {
      drawArcEye(lx, ey + 4, 0, 12, 10);
      drawArcEye(rx, ey + 4, 0, 12, 10);
    }
  };

  switch (expression) {
    case 'senang':
      drawArcEye(lx, ey + 6, 0, 18, 10);
      drawArcEye(rx, ey + 6, 0, 18, 10);
      break;
    case 'lega':
      drawArcEye(lx, ey + 4, -0.08, -10, 9);
      drawArcEye(rx, ey + 4, 0.08, -10, 9);
      break;
    case 'fokus':
      drawDefaultEyes();
      baseBrow(0.24, -0.24, -26, 0);
      break;
    case 'marah':
      drawDefaultEyes();
      baseBrow(0.36, -0.36, -24, -2);
      break;
    case 'cemas':
      drawDefaultEyes();
      baseBrow(-0.28, 0.28, -28, 4);
      break;
    case 'sedih':
      drawArcEye(lx, ey + 6, -0.14, -8, 9);
      drawArcEye(rx, ey + 6, 0.14, -8, 9);
      baseBrow(-0.3, 0.3, -24, 3);
      break;
    case 'panik':
      drawBeanEye(lx, ey + 4, 1.45);
      drawBeanEye(rx, ey + 4, 1.45);
      baseBrow(-0.34, 0.34, -36, 7);
      break;
    case 'terkejut':
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(lx, ey + 4, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ey + 4, 11, 0, Math.PI * 2);
      ctx.stroke();
      baseBrow(0, 0, -38, 8);
      break;
    case 'berpikir':
      drawDefaultEyes();
      drawBrow(lx, ey - 26, 0.06, 0);
      drawBrow(rx, ey - 36, -0.16, 6);
      break;
    case 'ngantuk':
      drawArcEye(lx, ey + 8, 0, -3, 9);
      drawArcEye(rx, ey + 8, 0, -3, 9);
      baseBrow(0, 0, -24, 0);
      break;
    case 'puas':
      drawArcEye(lx, ey + 6, 0.08, 12, 10);
      drawArcEye(rx, ey + 6, -0.08, 12, 10);
      baseBrow(-0.08, 0.08, -28, 3);
      break;
    case 'netral':
    default:
      drawDefaultEyes();
      break;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
