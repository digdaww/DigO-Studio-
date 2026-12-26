import * as THREE from 'three';
import type {
  DigOCharacterManifest,
  OutlineMode,
  PoseId,
} from '../types/skillContract';
import { createDigOMaterial } from './materials';
import { createFaceTexture } from './faceTexture';

export interface DigORigHandle {
  root: THREE.Group;
  coreGroup: THREE.Group; // Aman untuk GLTFExporter
  outlineGroup: THREE.Group; // Studio-Only FX (dilepas saat export .glb)
  pivots: {
    pelvis: THREE.Group;
    torso: THREE.Group;
    head: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    legL: THREE.Group;
    legR: THREE.Group;
  };
  dispose: () => void;
}

const OUTLINE_CREAM = 0xfff8eb;
const OUTLINE_DARK = 0x2d2520;

function addOutlineHull(
  mesh: THREE.Mesh,
  mode: OutlineMode,
  targetGroup: THREE.Group
): THREE.Mesh | null {
  if (mode === 'tanpa') return null;
  const isSticker = mode === 'stiker';
  const mat = new THREE.MeshBasicMaterial({
    color: isSticker ? OUTLINE_CREAM : OUTLINE_DARK,
    side: THREE.BackSide,
  });
  const hull = new THREE.Mesh(mesh.geometry, mat);
  const scale = isSticker ? 1.1 : 1.045;
  hull.scale.setScalar(scale);
  hull.userData.isStudioOutline = true;
  mesh.add(hull);
  targetGroup.userData.count = (targetGroup.userData.count ?? 0) + 1;
  return hull;
}

/**
 * Membangun Hierarchical Pivot Rig tunggal untuk DigO Studio.
 * Kepala menggunakan siluet "soft squircle" khas DigO.
 */
export function buildDigORig(manifest: DigOCharacterManifest): DigORigHandle {
  const root = new THREE.Group();
  root.name = `DigO_${manifest.id}`;

  const coreGroup = new THREE.Group();
  coreGroup.name = 'CoreRig';
  root.add(coreGroup);

  const outlineGroup = new THREE.Group();
  outlineGroup.name = 'StudioOutlineMeta';
  root.add(outlineGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const matPreset = manifest.display.material;
  const outlineMode = manifest.display.outline;

  const makeMat = (color: string) => {
    const m = createDigOMaterial(color, matPreset);
    disposables.push(m);
    return m;
  };

  const makeMesh = (
    geo: THREE.BufferGeometry,
    color: string,
    name: string,
    outline = true
  ) => {
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, makeMat(color));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (outline) addOutlineHull(mesh, outlineMode, outlineGroup);
    return mesh;
  };

  const isPoci = manifest.archetype === 'poci';

  const pelvis = new THREE.Group();
  pelvis.name = 'PelvisPivot';
  pelvis.position.set(0, 0.78, 0);
  coreGroup.add(pelvis);

  const torso = new THREE.Group();
  torso.name = 'TorsoPivot';
  torso.position.set(0, 0.02, 0);
  pelvis.add(torso);

  const shirtColor = manifest.slots.baju?.primaryColor ?? '#4F8A6B';
  const outerColor = manifest.slots.luaran?.primaryColor;
  const pantsColor = manifest.slots.bawahan?.primaryColor ?? '#355689';
  const shoeColor = manifest.slots.sepatu?.primaryColor ?? '#2D2520';

  if (isPoci) {
    // Kain kafan cozy stylized (terkunci sebagai 1 siluet lucu)
    const bodyMesh = makeMesh(
      new THREE.CapsuleGeometry(0.32, 0.72, 10, 20),
      shirtColor,
      'PociBody'
    );
    bodyMesh.position.set(0, 0.04, 0);
    torso.add(bodyMesh);

    const knot = makeMesh(
      new THREE.TorusGeometry(0.16, 0.055, 8, 16),
      manifest.slots.topi?.primaryColor ?? '#DED5C3',
      'PociNeckTie'
    );
    knot.position.set(0, -0.52, 0);
    knot.rotation.x = Math.PI / 2;
    torso.add(knot);
  } else {
    // Torso capsule lembut
    const torsoMesh = makeMesh(
      new THREE.CapsuleGeometry(0.28, 0.34, 8, 18),
      outerColor ?? shirtColor,
      'TorsoMesh'
    );
    torsoMesh.position.set(0, 0.32, 0);
    torso.add(torsoMesh);

    // Aksen kerah/baju dalam saat pakai luaran
    if (outerColor) {
      const innerPanel = makeMesh(
        new THREE.BoxGeometry(0.18, 0.36, 0.14),
        shirtColor,
        'InnerShirtPanel',
        false
      );
      innerPanel.position.set(0, 0.34, 0.22);
      torso.add(innerPanel);
    }

    // Dasi / leher
    if (manifest.slots.leher) {
      const tie = makeMesh(
        new THREE.ConeGeometry(0.055, 0.28, 4),
        manifest.slots.leher.primaryColor,
        'NeckTie',
        false
      );
      tie.position.set(0, 0.33, 0.30);
      tie.rotation.z = Math.PI;
      torso.add(tie);
    }

    // Tas punggung (socket_tas)
    if (manifest.slots.tas) {
      const bag = makeMesh(
        new THREE.BoxGeometry(0.42, 0.44, 0.22),
        manifest.slots.tas.primaryColor,
        'Backpack'
      );
      bag.position.set(0, 0.33, -0.32);
      torso.add(bag);
    }
  }

  // HEAD (Soft Squircle khas DigO!)
  const head = new THREE.Group();
  head.name = 'HeadPivot';
  head.position.set(0, isPoci ? 0.68 : 0.92, 0);
  torso.add(head);

  const headGeo = new THREE.SphereGeometry(0.42, 24, 20);
  // Subtle squircle flattening khas DigO
  const posAttr = headGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const factor = 1.04 - 0.06 * Math.abs(y / 0.42);
    posAttr.setXYZ(i, x * factor, y * 0.94, z * 0.96);
  }
  headGeo.computeVertexNormals();

  const headMesh = makeMesh(headGeo, manifest.skinTone, 'HeadSquircle');
  head.add(headMesh);

  // Face decal (alis + mata + pipi merona)
  const faceTex = createFaceTexture(manifest.expression, manifest.eyeStyle, !isPoci);
  disposables.push(faceTex);
  const faceGeo = new THREE.PlaneGeometry(0.62, 0.62);
  disposables.push(faceGeo);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: true,
    depthWrite: false,
  });
  disposables.push(faceMat);
  const facePlane = new THREE.Mesh(faceGeo, faceMat);
  facePlane.name = 'FaceDecal';
  facePlane.position.set(0, -0.02, 0.415);
  head.add(facePlane);

  // Topi / Headgear (socket_topi)
  if (manifest.slots.topi) {
    const topId = manifest.slots.topi.itemId;
    const topCol = manifest.slots.topi.primaryColor;
    if (topId === 'ikat_poci') {
      const band = makeMesh(new THREE.TorusGeometry(0.20, 0.06, 8, 16), topCol, 'PociHeadTie');
      band.position.set(0, 0.36, 0);
      band.rotation.x = Math.PI / 2;
      head.add(band);
      const tuft = makeMesh(new THREE.ConeGeometry(0.14, 0.24, 10), topCol, 'PociTuft');
      tuft.position.set(0, 0.48, 0);
      head.add(tuft);
    } else if (topId === 'topi_rimba') {
      const brim = makeMesh(new THREE.CylinderGeometry(0.56, 0.6, 0.05, 22), topCol, 'ExplorerBrim');
      brim.position.set(0, 0.28, 0);
      head.add(brim);
      const crown = makeMesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 18), topCol, 'ExplorerCrown');
      crown.position.set(0, 0.42, 0);
      head.add(crown);
    } else {
      // Peci hitam klasik
      const peci = makeMesh(new THREE.CylinderGeometry(0.35, 0.37, 0.20, 20), topCol, 'PeciHat');
      peci.position.set(0, 0.33, 0);
      head.add(peci);
    }
  }

  // Kacamata (socket_kacamata)
  if (manifest.slots.kacamata) {
    const gc = manifest.slots.kacamata.primaryColor;
    const lensGeo = new THREE.TorusGeometry(0.095, 0.018, 8, 18);
    const lGlass = makeMesh(lensGeo.clone(), gc, 'GlassL', false);
    lGlass.position.set(-0.13, -0.02, 0.425);
    head.add(lGlass);
    const rGlass = makeMesh(lensGeo, gc, 'GlassR', false);
    rGlass.position.set(0.13, -0.02, 0.425);
    head.add(rGlass);
    const bridge = makeMesh(new THREE.BoxGeometry(0.09, 0.022, 0.022), gc, 'GlassBridge', false);
    bridge.position.set(0, -0.02, 0.425);
    head.add(bridge);
  }

  // Arms & Legs (disembunyikan khusus untuk siluet Poci)
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();

  armL.name = 'ArmLPivot';
  armR.name = 'ArmRPivot';
  legL.name = 'LegLPivot';
  legR.name = 'LegRPivot';

  if (!isPoci) {
    armL.position.set(-0.34, 0.48, 0);
    armR.position.set(0.34, 0.48, 0);
    torso.add(armL, armR);

    const sleeveColor = outerColor ?? shirtColor;
    const armLM = makeMesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 12), sleeveColor, 'ArmLMesh');
    armLM.position.set(0, -0.17, 0);
    armL.add(armLM);
    const handL = makeMesh(new THREE.SphereGeometry(0.09, 12, 12), manifest.skinTone, 'HandL');
    handL.position.set(0, -0.36, 0);
    armL.add(handL);

    const armRM = makeMesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 12), sleeveColor, 'ArmRMesh');
    armRM.position.set(0, -0.17, 0);
    armR.add(armRM);
    const handR = makeMesh(new THREE.SphereGeometry(0.09, 12, 12), manifest.skinTone, 'HandR');
    handR.position.set(0, -0.36, 0);
    armR.add(handR);

    // Properti tangan kanan (socket_benda)
    if (manifest.slots.benda) {
      const propId = manifest.slots.benda.itemId;
      const propCol = manifest.slots.benda.primaryColor;
      if (propId === 'tongkat_kayu') {
        const staff = makeMesh(new THREE.CylinderGeometry(0.028, 0.032, 0.92, 10), propCol, 'Staff');
        staff.position.set(0.05, -0.32, 0.14);
        staff.rotation.x = 0.28;
        armR.add(staff);
      } else if (propId === 'map_dokumen') {
        const folder = makeMesh(new THREE.BoxGeometry(0.24, 0.30, 0.05), propCol, 'Folder');
        folder.position.set(0.04, -0.34, 0.16);
        folder.rotation.x = -0.3;
        armR.add(folder);
      }
    }

    // Legs
    legL.position.set(-0.14, 0.0, 0);
    legR.position.set(0.14, 0.0, 0);
    pelvis.add(legL, legR);

    const legLM = makeMesh(new THREE.CapsuleGeometry(0.10, 0.36, 6, 12), pantsColor, 'LegLMesh');
    legLM.position.set(0, -0.28, 0);
    legL.add(legLM);
    const legRM = makeMesh(new THREE.CapsuleGeometry(0.10, 0.36, 6, 12), pantsColor, 'LegRMesh');
    legRM.position.set(0, -0.28, 0);
    legR.add(legRM);

    const shoeGeo = new THREE.BoxGeometry(0.22, 0.13, 0.32);
    const shoeL = makeMesh(shoeGeo.clone(), shoeColor, 'ShoeL');
    shoeL.position.set(0, -0.54, 0.05);
    legL.add(shoeL);
    const shoeR = makeMesh(shoeGeo, shoeColor, 'ShoeR');
    shoeR.position.set(0, -0.54, 0.05);
    legR.add(shoeR);
  }

  return {
    root,
    coreGroup,
    outlineGroup,
    pivots: { pelvis, torso, head, armL, armR, legL, legR },
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.userData.isStudioOutline && m.material instanceof THREE.Material) {
            m.material.dispose();
          }
        }
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Animator prosedural real-time untuk semua 12 pose DigO Studio.
 */
export function applyPose(handle: DigORigHandle, pose: PoseId, t: number): void {
  const { pelvis, torso, head, armL, armR, legL, legR } = handle.pivots;

  // Reset transformasi lembut
  pelvis.position.set(0, 0.78, 0);
  pelvis.rotation.set(0, 0, 0);
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  armL.rotation.set(0, 0, 0.12);
  armR.rotation.set(0, 0, -0.12);
  legL.rotation.set(0, 0, 0);
  legR.rotation.set(0, 0, 0);

  switch (pose) {
    case 'idle':
      torso.position.y = 0.02 + Math.sin(t * 2.2) * 0.015;
      head.rotation.z = Math.sin(t * 1.4) * 0.03;
      break;
    case 'wave':
      torso.position.y = 0.02 + Math.sin(t * 2.5) * 0.012;
      armR.rotation.z = -2.4 + Math.sin(t * 7.5) * 0.28;
      armR.rotation.x = -0.15;
      head.rotation.z = -0.06;
      break;
    case 'walk': {
      const s = Math.sin(t * 5.2);
      pelvis.position.y = 0.78 + Math.abs(s) * 0.04;
      legL.rotation.x = s * 0.52;
      legR.rotation.x = -s * 0.52;
      armL.rotation.x = -s * 0.45;
      armR.rotation.x = s * 0.45;
      break;
    }
    case 'run': {
      const s = Math.sin(t * 9.5);
      pelvis.position.y = 0.78 + Math.abs(s) * 0.08;
      torso.rotation.x = 0.18;
      legL.rotation.x = s * 0.85;
      legR.rotation.x = -s * 0.85;
      armL.rotation.x = -s * 0.78;
      armR.rotation.x = s * 0.78;
      break;
    }
    case 'salute':
      armR.rotation.x = -1.6;
      armR.rotation.z = -1.1;
      head.rotation.y = 0.06;
      break;
    case 'speech':
      armR.rotation.x = -0.75 + Math.sin(t * 4.2) * 0.18;
      armL.rotation.x = -0.35 + Math.cos(t * 3.8) * 0.12;
      head.rotation.y = Math.sin(t * 1.8) * 0.14;
      break;
    case 'point':
      armR.rotation.x = -1.35;
      armR.rotation.z = -0.12;
      head.rotation.y = -0.08;
      break;
    case 'hold_phone':
      armR.rotation.x = -1.05;
      armR.rotation.z = 0.25;
      head.rotation.x = 0.18;
      break;
    case 'shock':
      pelvis.position.y = 0.82 + Math.sin(t * 14) * 0.015;
      armL.rotation.z = 1.9;
      armR.rotation.z = -1.9;
      head.rotation.x = -0.12;
      break;
    case 'jump':
      pelvis.position.y = 0.78 + Math.max(0, Math.sin(t * 4.5)) * 0.36;
      armL.rotation.z = 0.8;
      armR.rotation.z = -0.8;
      break;
    case 'sit':
      pelvis.position.y = 0.56;
      legL.rotation.x = -1.35;
      legR.rotation.x = -1.35;
      armL.rotation.x = -0.35;
      armR.rotation.x = -0.35;
      break;
    case 'hop_poci': {
      const hop = Math.abs(Math.sin(t * 4.0));
      pelvis.position.y = 0.78 + hop * 0.38;
      torso.rotation.x = 0.08 * Math.sin(t * 4.0);
      head.rotation.z = 0.06 * Math.sin(t * 2.0);
      break;
    }
  }
}
