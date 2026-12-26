/**
 * DigO Studio — Skill & Scene Contract (v1.0.0)
 *
 * Kontrak data ringan berbasis tag agar AI/Skills (Claude, Gemini, dll.)
 * dan engine Game 3D / Animasi Shorts dapat memanggil karakter DigO Studio
 * secara konsisten tanpa menulis ulang kode geometri atau material.
 */

export const DIGOSTUDIO_CONTRACT_VERSION = '1.0.0' as const;

export const DIGOSTUDIO_SLOTS = [
  'baju',
  'luaran',
  'bawahan',
  'sepatu',
  'topi',
  'kacamata',
  'masker',
  'tas',
  'leher',
  'benda',
] as const;

export type CharacterSlotId = (typeof DIGOSTUDIO_SLOTS)[number];

export const DIGOSTUDIO_EXPRESSIONS = [
  'netral',
  'cemas',
  'panik',
  'fokus',
  'lega',
  'marah',
  'berpikir',
  'senang',
  'sedih',
  'terkejut',
  'ngantuk',
  'puas',
] as const;

export type ExpressionId = (typeof DIGOSTUDIO_EXPRESSIONS)[number];

export const DIGOSTUDIO_POSES = [
  'idle',
  'walk',
  'run',
  'jump',
  'wave',
  'salute',
  'hold_phone',
  'point',
  'sit',
  'shock',
  'speech',
  'hop_poci',
] as const;

export type PoseId = (typeof DIGOSTUDIO_POSES)[number];

export const DIGOSTUDIO_PRESET_IDS = [
  'warga_kampung',
  'pelajar_sd',
  'pelajar_smp',
  'santri',
  'ojol',
  'damkar',
  'tni',
  'polisi',
  'penjual_bakso',
  'kakek_nenek',
  'streamer',
  'pak_rt',
  'pejabat',
  'petualang',
  'poci',
] as const;

export type PresetId = (typeof DIGOSTUDIO_PRESET_IDS)[number];

export type RenderForm = '3d' | 'paper2d' | 'both';
export type MaterialPreset = 'kain' | 'lempung' | 'vinil' | 'kartun';
export type OutlineMode = 'stiker' | 'per_bagian' | 'tanpa';
export type StagePalette = 'kuning' | 'langit' | 'daun' | 'jambu' | 'pasir' | 'malam';
export type QualityPreset = 'hemat' | 'otomatis' | 'tinggi';
export type CameraPreset = 'depan' | 'serong' | 'samping' | 'belakang' | 'atas' | 'wajah';
export type DigOExportTarget = 'json_manifest' | 'glb_game' | 'skill_contract';

export interface SlotSelection {
  itemId: string;
  primaryColor: string;
  secondaryColor?: string;
  lockedByArchetype?: boolean;
}

export interface DisplaySettings {
  form: RenderForm;
  material: MaterialPreset;
  outline: OutlineMode;
  stagePalette: StagePalette;
  quality: QualityPreset;
  camera: CameraPreset;
}

export interface DigOSolverDecision {
  slot: CharacterSlotId;
  itemId: string | null;
  status: 'equipped' | 'skipped_conflict' | 'locked' | 'empty';
  reason: string;
}

export interface DigOSolverTrace {
  rawInput: string;
  normalizedTokens: string[];
  matchedArchetype: PresetId | null;
  decisions: DigOSolverDecision[];
}

export interface DigOValidationIssue {
  code:
    | 'SLOT_CONFLICT'
    | 'LOCKED_SLOT_OVERRIDE'
    | 'MISSING_SOCKET'
    | 'UNKNOWN_PRESET'
    | 'UNKNOWN_POSE'
    | 'UNKNOWN_EXPRESSION'
    | 'GLB_MATERIAL_WARNING'
    | 'INVALID_TIMELINE';
  severity: 'error' | 'warning';
  message: string;
  field?: string;
}

/**
 * Manifest karakter tunggal (Output 4.A — JSON Manifest).
 * Dipakai oleh: Studio Save/Load, Game 3D loader, dan Scene Skill Contract.
 */
export interface DigOCharacterManifest {
  schemaVersion: typeof DIGOSTUDIO_CONTRACT_VERSION;
  id: string;
  name: string;
  archetype: PresetId | 'custom';
  tags: string[];
  skinTone: string;
  eyeStyle: 'arc' | 'bean' | 'half_lid';
  slots: Partial<Record<CharacterSlotId, SlotSelection>>;
  expression: ExpressionId;
  pose: PoseId;
  display: DisplaySettings;
  updatedAt: string;
}

/**
 * Daftar aktor dalam satu adegan Shorts/Reels atau cut-scene game.
 */
export interface DigOSkillCastEntry {
  actorId: string;
  label: string;
  presetId: PresetId | 'custom';
  manifestOverride?: Partial<Pick<DigOCharacterManifest, 'slots' | 'skinTone' | 'eyeStyle' | 'display'>>;
  initialPosition: [number, number, number];
  initialYawDeg: number;
  scale?: number;
}

/**
 * Satu ketukan aksi/dialog pada timeline adegan.
 * Token AI cukup mengisi blok ini tanpa menulis geometri atau material.
 */
export interface DigOSkillBeat {
  beatId: string;
  startSec: number;
  durationSec: number;
  camera: CameraPreset | 'tracking' | 'push_in' | 'whip_pan';
  stagePalette?: StagePalette;
  subtitle?: string;
  speakerActorId?: string;
  actions: Array<{
    actorId: string;
    pose: PoseId;
    expression: ExpressionId;
    lookAtActorId?: string;
    moveTo?: [number, number, number];
  }>;
  sfxTag?: string;
}

/**
 * Kontrak adegan lengkap untuk AI/Skills & Render Pipeline (Output 4.D).
 */
export interface DigOSkillSceneContract {
  contractVersion: typeof DIGOSTUDIO_CONTRACT_VERSION;
  sceneId: string;
  title: string;
  target: 'shorts_9_16' | 'square_1_1' | 'landscape_16_9' | 'game_cutscene';
  fps: 24 | 30 | 60;
  defaultRenderForm: Exclude<RenderForm, 'both'>;
  cast: DigOSkillCastEntry[];
  beats: DigOSkillBeat[];
  exportTargets: DigOExportTarget[];
}

export interface DigOContractValidationResult {
  valid: boolean;
  issues: DigOValidationIssue[];
}

/**
 * Validator murni (zero dependency) untuk memeriksa konsistensi kontrak
 * sebelum dikirim ke renderer animasi atau exporter GLB.
 */
export function validateSkillContract(
  contract: DigOSkillSceneContract
): DigOContractValidationResult {
  const issues: DigOValidationIssue[] = [];
  const actorIds = new Set(contract.cast.map((c) => c.actorId));
  const presetSet = new Set<string>(DIGOSTUDIO_PRESET_IDS);
  const poseSet = new Set<string>(DIGOSTUDIO_POSES);
  const exprSet = new Set<string>(DIGOSTUDIO_EXPRESSIONS);

  for (const member of contract.cast) {
    if (member.presetId !== 'custom' && !presetSet.has(member.presetId)) {
      issues.push({
        code: 'UNKNOWN_PRESET',
        severity: 'error',
        message: `Preset "${member.presetId}" pada aktor "${member.actorId}" tidak terdaftar di DigO Studio.`,
        field: `cast.${member.actorId}.presetId`,
      });
    }
  }

  for (const beat of contract.beats) {
    if (beat.startSec < 0 || beat.durationSec <= 0) {
      issues.push({
        code: 'INVALID_TIMELINE',
        severity: 'error',
        message: `Timeline pada beat "${beat.beatId}" tidak valid (startSec >= 0 dan durationSec > 0).`,
        field: `beats.${beat.beatId}`,
      });
    }

    if (beat.speakerActorId && !actorIds.has(beat.speakerActorId)) {
      issues.push({
        code: 'INVALID_TIMELINE',
        severity: 'warning',
        message: `speakerActorId "${beat.speakerActorId}" pada beat "${beat.beatId}" tidak ada di cast.`,
        field: `beats.${beat.beatId}.speakerActorId`,
      });
    }

    for (const action of beat.actions) {
      if (!poseSet.has(action.pose)) {
        issues.push({
          code: 'UNKNOWN_POSE',
          severity: 'error',
          message: `Pose "${action.pose}" pada beat "${beat.beatId}" tidak dikenal.`,
          field: `beats.${beat.beatId}.actions.${action.actorId}.pose`,
        });
      }
      if (!exprSet.has(action.expression)) {
        issues.push({
          code: 'UNKNOWN_EXPRESSION',
          severity: 'error',
          message: `Ekspresi "${action.expression}" pada beat "${beat.beatId}" tidak dikenal.`,
          field: `beats.${beat.beatId}.actions.${action.actorId}.expression`,
        });
      }
    }
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
  };
}