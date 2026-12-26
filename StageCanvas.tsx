import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  CameraPreset,
  DigOCharacterManifest,
  QualityPreset,
} from '../types/skillContract';
import { STAGE_COLORS } from '../data/presets';
import { applyPose, buildDigORig, type DigORigHandle } from '../engine/rigBuilder';

interface StageCanvasProps {
  manifest: DigOCharacterManifest;
  onRigReady?: (rig: DigORigHandle | null) => void;
}

const CAMERA_ANGLES: Record<CameraPreset, { yaw: number; pitch: number; dist: number; targetY: number }> = {
  depan: { yaw: 0, pitch: 0.08, dist: 3.6, targetY: 1.15 },
  serong: { yaw: 0.52, pitch: 0.16, dist: 3.65, targetY: 1.15 },
  samping: { yaw: Math.PI / 2, pitch: 0.08, dist: 3.6, targetY: 1.15 },
  belakang: { yaw: Math.PI, pitch: 0.10, dist: 3.6, targetY: 1.15 },
  atas: { yaw: 0.2, pitch: 1.05, dist: 3.9, targetY: 1.05 },
  wajah: { yaw: 0.14, pitch: 0.08, dist: 1.95, targetY: 1.65 },
};

function getMaxDpr(quality: QualityPreset): number {
  if (quality === 'hemat') return 1;
  if (quality === 'tinggi') return Math.min(window.devicePixelRatio || 1, 2);
  return Math.min(window.devicePixelRatio || 1, 1.5);
}

export function StageCanvas({ manifest, onRigReady }: StageCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const paperCanvasRef = useRef<HTMLCanvasElement>(null);
  const rigRef = useRef<DigORigHandle | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
  const orbitRef = useRef({ ...CAMERA_ANGLES.serong, dragging: false, lastX: 0, lastY: 0 });
  const poseRef = useRef(manifest.pose);
  const formRef = useRef(manifest.display.form);
  const [paperUrl, setPaperUrl] = useState<string>('');

  poseRef.current = manifest.pose;
  formRef.current = manifest.display.form;

  // Update orbit target saat preset kamera berubah
  useEffect(() => {
    const preset = CAMERA_ANGLES[manifest.display.camera];
    orbitRef.current.yaw = preset.yaw;
    orbitRef.current.pitch = preset.pitch;
    orbitRef.current.dist = preset.dist;
    orbitRef.current.targetY = preset.targetY;
  }, [manifest.display.camera]);

  // Setup Three.js scene sekali
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const w = Math.max(host.clientWidth, 1);
    const h = Math.max(host.clientHeight, 1);

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    cameraRef.current = camera;

    const ortho = new THREE.OrthographicCamera(-1.15, 1.15, 1.45, -1.15, 0.1, 20);
    ortho.position.set(0, 1.12, 4.5);
    ortho.lookAt(0, 1.12, 0);
    orthoCamRef.current = ortho;

    const renderer = new THREE.WebGLRenderer({
      antialias: manifest.display.quality !== 'hemat',
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(getMaxDpr(manifest.display.quality));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = manifest.display.quality === 'tinggi';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Cozy studio lighting
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd8c3a5, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff3dc, 1.45);
    key.position.set(2.5, 4.2, 3.2);
    key.castShadow = true;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xf6b99c, 0.55);
    rim.position.set(-2.5, 2.0, -2.5);
    scene.add(rim);

    // Podium contact shadow oval
    const discGeo = new THREE.CircleGeometry(1.1, 36);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.08,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.01;
    scene.add(disc);

    const resize = () => {
      if (!host) return;
      const nw = Math.max(host.clientWidth, 1);
      const nh = Math.max(host.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const onDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.yaw -= dx * 0.012;
      orbitRef.current.pitch = Math.max(
        -0.15,
        Math.min(1.25, orbitRef.current.pitch + dy * 0.01)
      );
    };
    const onUp = () => {
      orbitRef.current.dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf = 0;
    const clock = new THREE.Clock();
    const renderLoop = () => {
      raf = requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();
      if (rigRef.current) {
        applyPose(rigRef.current, poseRef.current, t);
      }
      const { yaw, pitch, dist, targetY } = orbitRef.current;
      const cx = Math.sin(yaw) * Math.cos(pitch) * dist;
      const cy = targetY + Math.sin(pitch) * dist;
      const cz = Math.cos(yaw) * Math.cos(pitch) * dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, targetY, 0);
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      discGeo.dispose();
      discMat.dispose();
      renderer.dispose();
      if (dom.parentNode === host) host.removeChild(dom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update DPR & quality
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setPixelRatio(getMaxDpr(manifest.display.quality));
    renderer.shadowMap.enabled = manifest.display.quality === 'tinggi';
  }, [manifest.display.quality]);

  // Rebuild rig saat manifest berubah + snapshot mode 2D kertas
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const rig = buildDigORig(manifest);
    rigRef.current = rig;
    scene.add(rig.root);
    applyPose(rig, manifest.pose, 0);
    onRigReady?.(rig);

    // Auto-snapshot untuk mode 2D kertas dari rig yang sama (Single Source of Truth)
    const renderer = rendererRef.current;
    const ortho = orthoCamRef.current;
    if (renderer && ortho && (manifest.display.form === 'paper2d' || manifest.display.form === 'both')) {
      renderer.render(scene, ortho);
      try {
        setPaperUrl(renderer.domElement.toDataURL('image/png'));
      } catch {
        setPaperUrl('');
      }
    }
  }, [manifest, onRigReady]);

  const stage = STAGE_COLORS[manifest.display.stagePalette];
  const form = manifest.display.form;

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${stage.bg} 0%, ${stage.floor} 100%)`,
      }}
    >
      {/* Mode 3D / Keduanya */}
      <div
        ref={hostRef}
        className={`h-full transition-all ${
          form === 'both' ? 'w-1/2 ml-auto' : form === 'paper2d' ? 'opacity-0 pointer-events-none absolute inset-0' : 'w-full'
        }`}
      />

      {/* Mode 2D kertas (auto-snapshot ortografis dari rig 3D) */}
      {(form === 'paper2d' || form === 'both') && (
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center p-4 ${
            form === 'both' ? 'w-1/2 border-r border-digo-cocoa/10' : 'w-full'
          }`}
        >
          <div className="relative flex flex-col items-center">
            <canvas ref={paperCanvasRef} className="hidden" />
            {paperUrl ? (
              <img
                src={paperUrl}
                alt="2D kertas preview"
                className="max-h-[260px] w-auto rounded-2xl border-4 border-[#FFF8EB] bg-white/15 object-contain shadow-xl sm:max-h-[340px]"
              />
            ) : null}
            <span className="mt-2 rounded-full bg-digo-cocoa/80 px-2.5 py-0.5 text-[11px] font-semibold text-digo-cream">
              2D Kertas
            </span>
          </div>
        </div>
      )}

      {form === 'both' && (
        <span className="pointer-events-none absolute bottom-14 right-4 rounded-full bg-digo-cocoa/80 px-2.5 py-0.5 text-[11px] font-semibold text-digo-cream">
          3D Live
        </span>
      )}
    </div>
  );
}
