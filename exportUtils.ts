import type { DigOCharacterManifest } from '../types/skillContract';
import type { DigORigHandle } from '../engine/rigBuilder';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportManifestJson(manifest: DigOCharacterManifest): void {
  const json = JSON.stringify(manifest, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `${manifest.id}.digo.json`);
}

export async function copyManifestJson(manifest: DigOCharacterManifest): Promise<void> {
  const json = JSON.stringify(manifest, null, 2);
  await navigator.clipboard.writeText(json);
}

/**
 * Dynamic-import GLTFExporter agar bundle awal tetap ringan di HP.
 * Hanya mengekspor Lapis Inti (coreGroup) tanpa Studio Outline FX.
 */
export async function exportCharacterGlb(
  rig: DigORigHandle,
  manifest: DigOCharacterManifest
): Promise<void> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const exporter = new GLTFExporter();

  // Clone sementara dan buang mesh outline Studio-Only agar GLB bersih
  const clone = rig.coreGroup.clone(true);
  const toRemove: Array<{ parent: { remove: (o: never) => void }; child: never }> = [];
  clone.traverse((obj) => {
    if (obj.userData?.isStudioOutline && obj.parent) {
      toRemove.push({ parent: obj.parent as never, child: obj as never });
    }
  });
  toRemove.forEach(({ parent, child }) => parent.remove(child));

  return new Promise((resolve, reject) => {
    exporter.parse(
      clone,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result)], { type: 'application/json' });
        downloadBlob(blob, `${manifest.id}.glb`);
        resolve();
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}
