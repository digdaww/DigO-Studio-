import { useCallback, useRef, useState } from 'react';
import {
  type CameraPreset,
  type CharacterSlotId,
  type DigOCharacterManifest,
  type MaterialPreset,
  type OutlineMode,
  type QualityPreset,
  type RenderForm,
  type StagePalette,
  DIGOSTUDIO_SLOTS,
} from './types/skillContract';
import {
  COLOR_SWATCHES,
  EXPRESSION_META,
  POSE_META,
  STAGE_COLORS,
  STARTER_PRESETS,
} from './data/presets';
import { StageCanvas } from './components/StageCanvas';
import type { DigORigHandle } from './engine/rigBuilder';
import { copyManifestJson, exportCharacterGlb, exportManifestJson } from './exporters/exportUtils';

type StudioTab = 'tokoh' | 'baju' | 'gerak' | 'wajah' | 'berkas' | 'periksa';

const TABS: Array<{ id: StudioTab; label: string; icon: string }> = [
  { id: 'tokoh', label: 'Tokoh', icon: '👤' },
  { id: 'baju', label: 'Baju', icon: '👕' },
  { id: 'gerak', label: 'Gerak', icon: '🏃' },
  { id: 'wajah', label: 'Wajah', icon: '😊' },
  { id: 'berkas', label: 'Berkas', icon: '📦' },
  { id: 'periksa', label: 'Periksa', icon: '🔍' },
];

const CAMERA_LABELS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'depan', label: 'Depan' },
  { id: 'serong', label: 'Serong' },
  { id: 'samping', label: 'Samping' },
  { id: 'belakang', label: 'Belakang' },
  { id: 'atas', label: 'Atas' },
  { id: 'wajah', label: 'Wajah' },
];

export default function App() {
  const [manifest, setManifest] = useState<DigOCharacterManifest>(() => ({
    ...STARTER_PRESETS[0],
  }));
  const [history, setHistory] = useState<DigOCharacterManifest[]>([]);
  const [future, setFuture] = useState<DigOCharacterManifest[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('tokoh');
  const [activeSlot, setActiveSlot] = useState<CharacterSlotId>('baju');
  const [showDisplay, setShowDisplay] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [exportingGlb, setExportingGlb] = useState(false);
  const rigRef = useRef<DigORigHandle | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const commit = useCallback(
    (updater: (prev: DigOCharacterManifest) => DigOCharacterManifest) => {
      setManifest((prev) => {
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        setHistory((h) => [...h.slice(-19), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [manifest, ...f]);
    setManifest(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, manifest]);
    setManifest(next);
  };

  const handleRandom = () => {
    const preset = STARTER_PRESETS[Math.floor(Math.random() * STARTER_PRESETS.length)];
    const expr = EXPRESSION_META[Math.floor(Math.random() * EXPRESSION_META.length)].id;
    const pose = POSE_META[Math.floor(Math.random() * POSE_META.length)].id;
    commit(() => ({ ...preset, expression: expr, pose }));
    notify(`Acak: ${preset.name}`);
  };

  const handleExportGlb = async () => {
    if (!rigRef.current) return;
    setExportingGlb(true);
    try {
      await exportCharacterGlb(rigRef.current, manifest);
      notify('File .GLB berhasil diekspor!');
    } catch {
      notify('Gagal ekspor GLB, coba ulangi.');
    } finally {
      setExportingGlb(false);
    }
  };

  const setDisplay = <K extends keyof DigOCharacterManifest['display']>(
    key: K,
    val: DigOCharacterManifest['display'][K]
  ) => {
    commit((m) => ({ ...m, display: { ...m.display, [key]: val } }));
  };

  const handleSlotColor = (color: string) => {
    commit((m) => {
      const existing = m.slots[activeSlot];
      return {
        ...m,
        slots: {
          ...m.slots,
          [activeSlot]: existing
            ? { ...existing, primaryColor: color }
            : { itemId: `${activeSlot}_custom`, primaryColor: color },
        },
      };
    });
  };

  const stageInfo = STAGE_COLORS[manifest.display.stagePalette];
  const equippedCount = Object.keys(manifest.slots).length;

  return (
    <div className="flex h-full w-full flex-col bg-digo-cream text-digo-cocoa md:flex-row">
      {/* PANGGUNG 3D / 2D KERTAS */}
      <div className="relative h-[46%] w-full shrink-0 md:h-full md:flex-1">
        <StageCanvas manifest={manifest} onRigReady={(r) => { rigRef.current = r; }} />

        {/* Header Brand Melayang */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-full bg-digo-panel/90 px-3 py-1.5 shadow-sm backdrop-blur">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-digo-apricot text-xs font-extrabold text-white">
              D
            </span>
            <div className="leading-tight">
              <div className="text-xs font-bold tracking-tight">DigO Studio</div>
              <div className="text-[10px] opacity-60">v0.1 · Fase 1</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-digo-panel/90 text-sm shadow-sm disabled:opacity-35"
              aria-label="Undo"
            >
              ↩
            </button>
            <button
              onClick={handleRedo}
              disabled={future.length === 0}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-digo-panel/90 text-sm shadow-sm disabled:opacity-35"
              aria-label="Redo"
            >
              ↪
            </button>
            <button
              onClick={handleRandom}
              className="rounded-full bg-digo-panel/90 px-3 py-2 text-xs font-bold shadow-sm active:scale-95"
            >
              Acak
            </button>
          </div>
        </div>

        {/* Nama Karakter & Kontrol Kamera Bawah */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
          <div
            className={`rounded-xl px-2.5 py-1 backdrop-blur ${
              stageInfo.dark ? 'bg-black/35 text-white' : 'bg-white/60 text-digo-cocoa'
            }`}
          >
            <div className="text-xs font-bold leading-tight">{manifest.name}</div>
            <div className="text-[10px] opacity-75">
              {manifest.display.material} · {manifest.display.outline}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowDisplay((v) => !v)}
              className={`rounded-full px-3 py-2 text-xs font-bold shadow-sm transition ${
                showDisplay ? 'bg-digo-apricot text-white' : 'bg-digo-panel/95 text-digo-cocoa'
              }`}
            >
              Tampilan
            </button>
          </div>
        </div>

        {/* Popover Tampilan */}
        {showDisplay && (
          <div className="digo-scroll absolute bottom-14 right-3 z-20 max-h-[65%] w-64 overflow-y-auto rounded-2xl border border-digo-cocoa/10 bg-digo-panel p-3 shadow-xl">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Bentuk
            </div>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {([
                ['3d', '3D'],
                ['paper2d', '2D kertas'],
                ['both', 'Keduanya'],
              ] as Array<[RenderForm, string]>).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setDisplay('form', id)}
                  className={`rounded-lg py-1.5 text-[11px] font-bold ${
                    manifest.display.form === id
                      ? 'bg-digo-cocoa text-digo-cream'
                      : 'bg-digo-sand text-digo-cocoa'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Kamera
            </div>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {CAMERA_LABELS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setDisplay('camera', c.id)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold ${
                    manifest.display.camera === c.id
                      ? 'bg-digo-apricot text-white'
                      : 'bg-digo-sand'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Warna panggung
            </div>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {(Object.keys(STAGE_COLORS) as StagePalette[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setDisplay('stagePalette', p)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                    manifest.display.stagePalette === p
                      ? 'bg-digo-cocoa text-white'
                      : 'bg-digo-sand'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ background: STAGE_COLORS[p].bg }}
                  />
                  {STAGE_COLORS[p].label}
                </button>
              ))}
            </div>

            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Bahan 3D
            </div>
            <div className="mb-3 grid grid-cols-2 gap-1">
              {(['kain', 'lempung', 'vinil', 'kartun'] as MaterialPreset[]).map((mat) => (
                <button
                  key={mat}
                  onClick={() => setDisplay('material', mat)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize ${
                    manifest.display.material === mat
                      ? 'bg-digo-cocoa text-white'
                      : 'bg-digo-sand'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>

            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Outline 3D
            </div>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {([
                ['stiker', 'Stiker'],
                ['per_bagian', 'Bagian'],
                ['tanpa', 'Tanpa'],
              ] as Array<[OutlineMode, string]>).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setDisplay('outline', id)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold ${
                    manifest.display.outline === id
                      ? 'bg-digo-cocoa text-white'
                      : 'bg-digo-sand'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
              Mutu gambar
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['hemat', 'otomatis', 'tinggi'] as QualityPreset[]).map((q) => (
                <button
                  key={q}
                  onClick={() => setDisplay('quality', q)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize ${
                    manifest.display.quality === q
                      ? 'bg-digo-apricot text-white'
                      : 'bg-digo-sand'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {toast && (
          <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-full bg-digo-cocoa px-3.5 py-1.5 text-xs font-semibold text-digo-cream shadow-lg">
            {toast}
          </div>
        )}
      </div>

      {/* RAIL TAB (Horizontal di HP, Vertikal di Desktop) */}
      <nav className="flex shrink-0 items-center justify-around border-y border-digo-cocoa/10 bg-digo-sand/65 px-1 py-1.5 md:h-full md:w-[74px] md:flex-col md:justify-start md:gap-1 md:border-y-0 md:border-l md:py-4">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex min-h-[44px] min-w-[50px] flex-col items-center justify-center rounded-xl px-1.5 py-1 text-[10px] font-bold transition md:w-14 ${
                active
                  ? 'bg-digo-panel text-digo-apricot shadow-sm'
                  : 'text-digo-cocoa/65 hover:bg-digo-panel/50'
              }`}
            >
              <span className="text-base leading-none">{t.icon}</span>
              <span className="mt-1">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* INSPECTOR PANEL */}
      <aside className="digo-scroll flex-1 overflow-y-auto bg-digo-panel p-4 md:h-full md:w-[320px] md:flex-none md:border-l md:border-digo-cocoa/10">
        {activeTab === 'tokoh' && (
          <div>
            <h2 className="mb-1 text-sm font-extrabold">Preset Karakter Fase 1</h2>
            <p className="mb-3 text-xs opacity-65">
              Pilih cepat 4 karakter inti DigO Studio (termasuk Pejabat, Petualang &amp; Poci).
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {STARTER_PRESETS.map((p) => {
                const selected = manifest.id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => commit(() => ({ ...p, display: { ...p.display, form: manifest.display.form } }))}
                    className={`min-h-[72px] rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${
                      selected
                        ? 'border-digo-apricot bg-digo-cream'
                        : 'border-transparent bg-digo-sand/60 hover:bg-digo-sand'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{p.name}</div>
                    <div className="mt-1 text-[10px] opacity-65">
                      {p.tags.slice(0, 3).join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'baju' && (
          <div>
            <h2 className="mb-2 text-sm font-extrabold">10 Slot &amp; Warna</h2>
            <div className="mb-3 grid grid-cols-5 gap-1.5">
              {DIGOSTUDIO_SLOTS.map((slot) => {
                const equipped = Boolean(manifest.slots[slot]);
                const active = activeSlot === slot;
                return (
                  <button
                    key={slot}
                    onClick={() => setActiveSlot(slot)}
                    className={`relative rounded-xl px-1 py-2 text-[10px] font-bold capitalize ${
                      active ? 'bg-digo-cocoa text-digo-cream' : 'bg-digo-sand/70'
                    }`}
                  >
                    {equipped && (
                      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-digo-apricot" />
                    )}
                    {slot}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-digo-cream p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold capitalize">Slot: {activeSlot}</span>
                <span className="text-[10px] opacity-60">
                  {manifest.slots[activeSlot]?.itemId ?? 'kosong'}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => handleSlotColor(hex)}
                    className="h-9 w-full rounded-full border border-black/15 shadow-sm active:scale-90"
                    style={{ background: hex }}
                    aria-label={hex}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'gerak' && (
          <div>
            <h2 className="mb-2 text-sm font-extrabold">12 Pose &amp; Gerak</h2>
            <div className="grid grid-cols-2 gap-2">
              {POSE_META.map((p) => (
                <button
                  key={p.id}
                  onClick={() => commit((m) => ({ ...m, pose: p.id }))}
                  className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold transition ${
                    manifest.pose === p.id
                      ? 'bg-digo-apricot text-white'
                      : 'bg-digo-sand/70 hover:bg-digo-sand'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'wajah' && (
          <div>
            <h2 className="mb-2 text-sm font-extrabold">Gaya Mata DigO</h2>
            <div className="mb-3 grid grid-cols-3 gap-1.5">
              {([
                ['arc', 'Arc ^^'],
                ['bean', 'Bean'],
                ['half_lid', 'Half-Lid'],
              ] as Array<[DigOCharacterManifest['eyeStyle'], string]>).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => commit((m) => ({ ...m, eyeStyle: id }))}
                  className={`min-h-[44px] rounded-xl text-xs font-bold ${
                    manifest.eyeStyle === id
                      ? 'bg-digo-cocoa text-digo-cream'
                      : 'bg-digo-sand/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <h2 className="mb-2 text-sm font-extrabold">12 Ekspresi</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {EXPRESSION_META.map((e) => (
                <button
                  key={e.id}
                  onClick={() => commit((m) => ({ ...m, expression: e.id }))}
                  className={`min-h-[44px] rounded-xl px-2 text-[11px] font-bold ${
                    manifest.expression === e.id
                      ? 'bg-digo-apricot text-white'
                      : 'bg-digo-sand/70'
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'berkas' && (
          <div className="space-y-2.5">
            <h2 className="text-sm font-extrabold">Ekspor Karakter</h2>
            <button
              onClick={() => {
                exportManifestJson(manifest);
                notify('Manifest JSON diunduh.');
              }}
              className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-digo-cocoa text-xs font-bold text-digo-cream active:scale-[0.99]"
            >
              Unduh JSON Manifest (.digo.json)
            </button>
            <button
              onClick={async () => {
                await copyManifestJson(manifest);
                notify('JSON disalin ke clipboard.');
              }}
              className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-digo-sand text-xs font-bold active:scale-[0.99]"
            >
              Salin JSON ke Clipboard
            </button>
            <button
              disabled={exportingGlb}
              onClick={handleExportGlb}
              className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-digo-apricot text-xs font-bold text-white disabled:opacity-50"
            >
              {exportingGlb ? 'Menyiapkan .GLB…' : 'Ekspor Model Game (.GLB)'}
            </button>
            <p className="text-[11px] opacity-65">
              Outline Studio-Only otomatis dibersihkan saat ekspor .GLB agar aman di game 3D.
            </p>
          </div>
        )}

        {activeTab === 'periksa' && (
          <div className="space-y-2">
            <h2 className="text-sm font-extrabold">Diagnostik Studio</h2>
            <div className="rounded-xl bg-digo-sage/15 p-3 text-xs">
              <div className="font-bold text-digo-sage">GLB-Safe Material OK</div>
              <div className="mt-0.5 opacity-80">
                Bahan aktif: <span className="capitalize">{manifest.display.material}</span>{' '}
                (MeshStandardMaterial)
              </div>
            </div>
            <div className="rounded-xl bg-digo-sand/70 p-3 text-xs">
              <div className="font-bold">Ringkasan Slot</div>
              <div className="mt-0.5 opacity-80">
                {equippedCount} dari 10 slot terisi · Schema v{manifest.schemaVersion}
              </div>
            </div>
            <div className="rounded-xl bg-digo-sand/70 p-3 text-xs">
              <div className="font-bold">Mode 3D ↔ 2D Kertas</div>
              <div className="mt-0.5 opacity-80">
                Single Source of Truth aktif ({manifest.display.form}).
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
