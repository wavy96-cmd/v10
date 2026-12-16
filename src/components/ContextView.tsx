import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ImagePlus,
  List,
  Loader2,
  Lock,
  Network,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CharacterPersonalAssets,
  CharacterPortrait,
  CharacterPresetFileV1,
  CharacterStartingStats,
  CharacterStateSnapshot,
  CompanionProfile,
  ContextConfig,
  MemoryManagerConfig,
  PlayerInfo,
  PortraitBankConfig,
  ShowbizPhoneState,
  ShowbizRegionId,
  Turn,
  ViewName,
  WorldGenreId,
  WorldInfo,
  WorldLorebookEntry,
} from '../types/ark';
import {
  resolveActiveSceneCharacters,
  type MemoryBackfillProgress,
} from '../utils/api';
import {
  buildCharacterPresetFile,
  computePersonalAssetsTotals,
  downloadCharacterPresetFile,
  formatUsdShort,
  mergePersonalAssetsWithEconomy,
  normalizeCharacterHandle,
  normalizePersonalAssets,
  parseAndValidateCharacterPresetJson,
  storeImportedCharacterAvatar,
} from '../utils/characterPreset';
import { prepareChatImageFile } from '../utils/chatImageUpload';
import {
  buildSuggestedEntitiesNote,
  COMPACT_PROSE_TARGET_LENGTH,
  detectEntitiesNoteMismatch,
} from '../utils/contextNote';
import {
  isInvalidNpcPortrait,
  normalizeCharacterKey,
  resolvePortraitRoleTier,
} from '../utils/characterUtils';
import { splitNarrativeAndMeta } from '../utils/saveParser';
import {
  extractMediaKey,
  isMediaRef,
  LAZY_UNLOAD_PAGE_RADIUS,
  revokeMediaKey,
} from '../utils/mediaMemoryManager';
import {
  clampMemoryTokenBudget,
  DEFAULT_MEMORY_TOKEN_BUDGET,
  estimateManualBackfillPlanSummary,
  getLastActiveMemorySessionKey,
  MANUAL_BACKFILL_BATCH_PAGES,
  MAX_AUTO_MEMORY_BOOKS,
  MAX_CORE_JOURNAL_EVENTS,
  MAX_DYNAMIC_NPC_DOSSIERS,
  MAX_MEMORY_TOKEN_BUDGET,
  MAX_NPC_DOSSIER_PROFILE_CHARS,
  MIN_MEMORY_TOKEN_BUDGET,
  purgeMemoryGarbage,
  resolveCompartmentCharBudgets,
  type MemoryGarbagePurgeResult,
} from '../utils/longTermMemory';
import { CharacterPersonalAssetsEditor } from './CharacterPersonalAssetsEditor';
import { CharacterRegionAndStatsEditor } from './CharacterRegionAndStatsEditor';
import {
  ContextCharacterControlPanel,
  type ControlViewMode,
} from './ContextCharacterControlPanel';
import { LorebookManagerSection } from './LorebookManagerSection';
import { MemoryManagerPanel } from './MemoryManagerPanel';
import { RelationshipNetworkGraph } from './RelationshipNetworkGraph';
import { ResolvedAvatarImage } from './ResolvedAvatarImage';

interface CleanupCandidate {
  portrait: CharacterPortrait;
  reason: 'mob' | 'stale_empty';
  estimatedBytes: number;
}

interface CleanupScanSummary {
  candidates: CleanupCandidate[];
  mobCount: number;
  staleEmptyCount: number;
  estimatedBytes: number;
  staleThreshold: number;
}

interface CleanupFeedbackState {
  status: 'cleaned' | 'already_clean' | 'restored';
  removedPortraits: CharacterPortrait[];
  removedStates: CharacterStateSnapshot[];
  mobCount: number;
  staleEmptyCount: number;
  estimatedBytes: number;
  staleThreshold: number;
}

function estimatePortraitMemoryBytes(p: CharacterPortrait): number {
  const imageLen = p.imageData
    ? isMediaRef(p.imageData)
      ? 96 * 1024 // Approximate decoded/blob footprint for vaulted portrait media
      : p.imageData.length
    : 0;
  const textLen =
    (p.name?.length || 0) +
    (p.role?.length || 0) +
    (p.appearance?.length || 0) +
    (p.personality?.length || 0) +
    (p.relationships?.length || 0) +
    (p.signature?.length || 0) +
    (p.prompt?.length || 0) +
    (p.contextSnippet?.length || 0);
  return imageLen + textLen * 2 + 256;
}

function formatFreedBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${Math.max(0, Math.round(bytes))} B`;
}

function scanPortraitBankJunk(params: {
  portraits: CharacterPortrait[];
  characterStates: CharacterStateSnapshot[];
  currentPage: number;
  turnCount: number;
  historyTurns: number;
}): CleanupScanSummary {
  const { portraits, characterStates, currentPage, turnCount, historyTurns } =
    params;
  const staleThreshold = Math.max(
    LAZY_UNLOAD_PAGE_RADIUS,
    Math.min(24, historyTurns || 12),
  );
  const referenceTurn = Math.max(currentPage, Math.max(0, turnCount - 1));

  const stateTurnByNameKey = new Map<string, number>();
  for (const st of characterStates) {
    const key = normalizeCharacterKey(st.name);
    if (!key || typeof st.lastTurnIndex !== 'number') continue;
    const prev = stateTurnByNameKey.get(key);
    if (prev === undefined || st.lastTurnIndex > prev) {
      stateTurnByNameKey.set(key, st.lastTurnIndex);
    }
  }

  const candidates: CleanupCandidate[] = [];
  let mobCount = 0;
  let staleEmptyCount = 0;
  let estimatedBytes = 0;

  for (const p of portraits) {
    // Always flag blatant non-person junk entries (companies, venues, colors, songs, 'nhóm chat')
    if (!p.isMc && isInvalidNpcPortrait(p)) {
      const bytes = estimatePortraitMemoryBytes(p);
      candidates.push({ portrait: p, reason: 'mob', estimatedBytes: bytes });
      mobCount += 1;
      estimatedBytes += bytes;
      continue;
    }

    // Always protect pinned profiles and AI-locked profiles
    if (p.pinned || p.aiAutoEnrichLocked) continue;

    const { tier } = resolvePortraitRoleTier(p);

    // Protect MC unless the user explicitly demoted the entry to Mob
    if (p.isMc && tier !== 'mob') continue;

    if (tier === 'mob') {
      const bytes = estimatePortraitMemoryBytes(p);
      candidates.push({ portrait: p, reason: 'mob', estimatedBytes: bytes });
      mobCount += 1;
      estimatedBytes += bytes;
      continue;
    }

    // Never auto-prune Main characters
    if (tier === 'main') continue;

    const hasImage = Boolean(p.imageData && p.imageData.trim().length > 0);
    const hasMeaningfulDesc = Boolean(
      (p.appearance && p.appearance.trim().length >= 12) ||
        (p.personality && p.personality.trim().length >= 8) ||
        (p.relationships && p.relationships.trim().length >= 6),
    );
    const isManualProfile = Boolean(p.appearanceManual || p.profileManual);

    // Check if the character lacks an image or meaningful description
    const isMissingImageOrDesc = isManualProfile
      ? !hasImage && !hasMeaningfulDesc
      : !hasImage || !hasMeaningfulDesc;

    if (!isMissingImageOrDesc) continue;

    const nameKey = normalizeCharacterKey(p.name);
    const stateTurn = nameKey ? stateTurnByNameKey.get(nameKey) : undefined;
    const lastSeen =
      typeof p.lastSeenTurnIndex === 'number' && typeof stateTurn === 'number'
        ? Math.max(p.lastSeenTurnIndex, stateTurn)
        : typeof p.lastSeenTurnIndex === 'number'
          ? p.lastSeenTurnIndex
          : stateTurn;

    const isFarOldTurn =
      typeof lastSeen === 'number'
        ? referenceTurn - lastSeen > staleThreshold
        : turnCount > staleThreshold && !isManualProfile;

    if (isFarOldTurn) {
      const bytes = estimatePortraitMemoryBytes(p);
      candidates.push({
        portrait: p,
        reason: 'stale_empty',
        estimatedBytes: bytes,
      });
      staleEmptyCount += 1;
      estimatedBytes += bytes;
    }
  }

  return {
    candidates,
    mobCount,
    staleEmptyCount,
    estimatedBytes,
    staleThreshold,
  };
}

interface ContextViewProps {
  context: ContextConfig;
  memory: MemoryManagerConfig;
  memorySessionKey?: string;
  portraitBank: PortraitBankConfig;
  world?: WorldInfo;
  player?: PlayerInfo;
  showbizPhone?: ShowbizPhoneState;
  activeCompanion?: CompanionProfile | null;
  turns?: Turn[];
  worldGenre?: WorldGenreId;
  turnCount: number;
  currentPage: number;
  hasProxyConfigured: boolean;
  isSyncingMemory: boolean;
  isSyncingStates: boolean;
  isSummarizing: boolean;
  onSaveContext: (next: ContextConfig) => void;
  onUpdateWorldLorebook?: (nextEntries: WorldLorebookEntry[]) => void;
  onUpdatePlayerProfile?: (nextPlayer: PlayerInfo, replaceEconomyAssets?: boolean) => void;
  onImportCharacterPreset?: (preset: CharacterPresetFileV1, safeAvatar?: string) => void;
  onOpenSwitchMainCharacter?: () => void;
  onNavigate: (view: ViewName) => void;
  onUpdateMemory: (
    updater: (prev: MemoryManagerConfig) => MemoryManagerConfig,
  ) => void;
  onUpdatePortraitBank: (
    updater: (prev: PortraitBankConfig) => PortraitBankConfig,
  ) => void;
  onSyncPortraitsFromCompanion: () => void;
  onExtractMemories: (turnIndex: number) => void;
  onExtractStates: (turnIndex: number) => void;
  onRunRollingSummary: (forceAllOlder?: boolean) => void;
  memoryBackfillProgress?: MemoryBackfillProgress | null;
  onStartMemoryBackfill?: (opts?: {
    forceOverwrite?: boolean;
    rebuildJournal?: boolean;
  }) => void;
  onStopMemoryBackfill?: () => void;
}

export const ContextView = memo(function ContextView({
  context,
  memory,
  memorySessionKey,
  portraitBank,
  world,
  player,
  showbizPhone,
  activeCompanion,
  turns,
  worldGenre,
  turnCount,
  currentPage,
  hasProxyConfigured,
  isSyncingMemory,
  isSyncingStates,
  isSummarizing,
  onSaveContext,
  onUpdateWorldLorebook,
  onUpdatePlayerProfile,
  onImportCharacterPreset,
  onOpenSwitchMainCharacter,
  onNavigate,
  onUpdateMemory,
  onUpdatePortraitBank,
  onSyncPortraitsFromCompanion,
  onExtractMemories,
  onExtractStates,
  onRunRollingSummary,
  memoryBackfillProgress,
  onStartMemoryBackfill,
  onStopMemoryBackfill,
}: ContextViewProps) {
  const [viewMode, setViewMode] = useState<ControlViewMode>('list');
  const [cleanupFeedback, setCleanupFeedback] =
    useState<CleanupFeedbackState | null>(null);
  const [memoryGarbageBusy, setMemoryGarbageBusy] = useState(false);
  const [memoryGarbageFeedback, setMemoryGarbageFeedback] = useState<
    MemoryGarbagePurgeResult['stats'] | null
  >(null);
  const [confirmRebuildJournalOpen, setConfirmRebuildJournalOpen] =
    useState(false);
  const [historyTurns, setHistoryTurns] = useState(
    String(context.historyTurns || 12),
  );
  const [targetLength, setTargetLength] = useState(
    context.targetLength || COMPACT_PROSE_TARGET_LENGTH,
  );
  const [entitiesNote, setEntitiesNote] = useState(context.entitiesNote || '');
  const [prevNoteBeforeSuggest, setPrevNoteBeforeSuggest] = useState<
    string | null
  >(null);
  const [dismissedSuggestionText, setDismissedSuggestionText] = useState('');

  // Main character profile & personal assets editor state (active save)
  const [mcEditorOpen, setMcEditorOpen] = useState(false);
  const [mcNameDraft, setMcNameDraft] = useState(player?.name || '');
  const [mcPronounDraft, setMcPronounDraft] = useState(player?.pronoun || '');
  const [mcHandleDraft, setMcHandleDraft] = useState(
    player?.handle || showbizPhone?.customHandle || '',
  );
  const [mcRoleDraft, setMcRoleDraft] = useState(player?.role || '');
  const [mcDescDraft, setMcDescDraft] = useState(player?.description || '');
  const [mcRulesDraft, setMcRulesDraft] = useState(player?.personalRules || '');
  const [mcBackstoryDraft, setMcBackstoryDraft] = useState(
    player?.backstory || '',
  );
  const [mcAvatarDraft, setMcAvatarDraft] = useState(player?.avatarData || '');
  const [mcRegionDraft, setMcRegionDraft] = useState<
    ShowbizRegionId | undefined
  >(player?.region || showbizPhone?.activeRegion || world?.region);
  const [mcStartingStatsDraft, setMcStartingStatsDraft] = useState<
    CharacterStartingStats | undefined
  >(player?.startingStats);
  const [mcAssetsDraft, setMcAssetsDraft] = useState<CharacterPersonalAssets>(() =>
    mergePersonalAssetsWithEconomy(player?.assets, showbizPhone?.economy),
  );
  const [charPresetMsg, setCharPresetMsg] = useState<{
    text: string;
    isErr?: boolean;
  } | null>(null);
  const [charPresetBusy, setCharPresetBusy] = useState(false);
  const charFileInputRef = useRef<HTMLInputElement | null>(null);
  const mcAvatarInputRef = useRef<HTMLInputElement | null>(null);

  const mainPortraitAvatar = useMemo(() => {
    const mcPortrait = (portraitBank.portraits || []).find((p) => p.isMc);
    return mcPortrait?.imageData || '';
  }, [portraitBank.portraits]);

  useEffect(() => {
    setMcNameDraft(player?.name || '');
    setMcPronounDraft(player?.pronoun || '');
    setMcHandleDraft(player?.handle || showbizPhone?.customHandle || '');
    setMcRoleDraft(player?.role || '');
    setMcDescDraft(player?.description || '');
    setMcRulesDraft(player?.personalRules || '');
    setMcBackstoryDraft(player?.backstory || '');
    setMcAvatarDraft(player?.avatarData || mainPortraitAvatar || '');
    setMcRegionDraft(
      player?.region || showbizPhone?.activeRegion || world?.region,
    );
    setMcStartingStatsDraft(player?.startingStats);
    setMcAssetsDraft(
      mergePersonalAssetsWithEconomy(player?.assets, showbizPhone?.economy),
    );
  }, [
    player,
    world?.region,
    showbizPhone?.activeRegion,
    showbizPhone?.customHandle,
    showbizPhone?.economy,
    mainPortraitAvatar,
  ]);

  const isShowbizWorld = (world?.genre || worldGenre) === 'showbiz';

  const liveMcTotals = useMemo(
    () => computePersonalAssetsTotals(mcAssetsDraft),
    [mcAssetsDraft],
  );

  const handleSaveMcProfile = () => {
    if (!onUpdatePlayerProfile) return;
    const cleanHandle = isShowbizWorld
      ? normalizeCharacterHandle(mcHandleDraft)
      : '';
    const normalizedAssets = isShowbizWorld
      ? normalizePersonalAssets(mcAssetsDraft)
      : undefined;
    onUpdatePlayerProfile(
      {
        ...player,
        name: mcNameDraft.trim(),
        pronoun: mcPronounDraft.trim(),
        ...(cleanHandle ? { handle: cleanHandle } : { handle: undefined }),
        role: mcRoleDraft.trim() || undefined,
        description: mcDescDraft.trim() || undefined,
        personalRules: mcRulesDraft.trim() || undefined,
        backstory: mcBackstoryDraft.trim() || undefined,
        avatarData: mcAvatarDraft.trim() || undefined,
        region: isShowbizWorld ? mcRegionDraft : undefined,
        startingStats: isShowbizWorld ? mcStartingStatsDraft : undefined,
        assets: normalizedAssets,
      },
      isShowbizWorld,
    );
    setCharPresetMsg({
      text: isShowbizWorld
        ? 'Đã lưu hồ sơ Nhân vật chính, khu vực, chỉ số khởi đầu & đồng bộ Tài sản riêng với Showbiz Phone.'
        : 'Đã lưu hồ sơ Nhân vật chính cho thế giới hiện tại.',
    });
  };

  const handleExportActiveCharacterPreset = async () => {
    if (charPresetBusy) return;
    setCharPresetBusy(true);
    setCharPresetMsg(null);
    try {
      const mergedAssets = mergePersonalAssetsWithEconomy(
        mcAssetsDraft,
        showbizPhone?.economy,
      );
      const startingNpcs = (activeCompanion?.npcs || []).slice(0, 20).map((n) => ({
        id: n.id,
        name: n.name,
        role: n.role || '',
        personality: n.personality || n.desc || '',
        appearance: n.appearance || '',
        initialLocation: n.currentLocation,
        privateSecret: n.privateSecret,
      }));
      const preset = await buildCharacterPresetFile({
        name: mcNameDraft || player?.name || 'Nhân vật chính',
        pronoun: mcPronounDraft || player?.pronoun || '',
        handle: mcHandleDraft || showbizPhone?.customHandle || '',
        role: mcRoleDraft,
        description: mcDescDraft,
        personalRules: mcRulesDraft,
        backstory: mcBackstoryDraft,
        absentAtStart: player?.absentAtStart,
        avatarData: mcAvatarDraft || mainPortraitAvatar || '',
        region: mcRegionDraft,
        startingStats: mcStartingStatsDraft,
        assets: mergedAssets,
        startingNpcs,
        worldName: world?.name,
        genre: world?.genre,
        genreLabel: world?.genreLabel,
      });
      const filename = downloadCharacterPresetFile(preset);
      setCharPresetMsg({ text: `Đã tải file nhân vật "${filename}".` });
    } catch {
      setCharPresetMsg({
        text: 'Không thể xuất file nhân vật. Vui lòng thử lại.',
        isErr: true,
      });
    } finally {
      setCharPresetBusy(false);
    }
  };

  const handleImportActiveCharacterPreset = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCharPresetBusy(true);
    setCharPresetMsg(null);
    try {
      const text = await file.text();
      const parsed = parseAndValidateCharacterPresetJson(text);
      if (!parsed.ok) {
        setCharPresetMsg({ text: parsed.error, isErr: true });
        return;
      }
      const safeAvatar = parsed.preset.character.avatarData
        ? await storeImportedCharacterAvatar(
            parsed.preset.character.avatarData,
            parsed.preset.character.name || 'mc',
          )
        : undefined;
      if (onImportCharacterPreset) {
        onImportCharacterPreset(parsed.preset, safeAvatar);
      } else if (onUpdatePlayerProfile) {
        const ch = parsed.preset.character;
        onUpdatePlayerProfile(
          {
            ...player,
            name: ch.name,
            pronoun: ch.pronoun,
            handle: ch.handle,
            role: ch.role,
            description: ch.description,
            personalRules: ch.personalRules,
            backstory: ch.backstory,
            avatarData: safeAvatar || ch.avatarData,
            region: ch.region || parsed.preset.meta?.region,
            startingStats: ch.startingStats,
            assets: normalizePersonalAssets(ch.assets),
            absentAtStart: ch.absentAtStart,
          },
          true,
        );
      }
      setMcEditorOpen(true);
      setCharPresetMsg({
        text: `Đã nạp hồ sơ "${parsed.preset.character.name}" và đồng bộ Tài sản riêng (BĐS & Garage) vào save hiện tại.`,
      });
    } catch {
      setCharPresetMsg({
        text: 'File không đọc được hoặc sai định dạng .json nhân vật.',
        isErr: true,
      });
    } finally {
      setCharPresetBusy(false);
    }
  };

  const handlePickActiveMcAvatar = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await prepareChatImageFile(file, {
        maxDimension: 512,
        quality: 0.82,
      });
      const stored = await storeImportedCharacterAvatar(
        prepared.dataUrl,
        mcNameDraft || 'mc',
      );
      if (stored) {
        setMcAvatarDraft(stored);
      }
    } catch {
      setCharPresetMsg({
        text: 'Không thể xử lý ảnh đại diện đã chọn.',
        isErr: true,
      });
    }
  };

  useEffect(() => {
    setHistoryTurns(String(context.historyTurns || 12));
    setTargetLength(context.targetLength || COMPACT_PROSE_TARGET_LENGTH);
    setEntitiesNote(context.entitiesNote || '');
  }, [context]);

  const suggestedEntitiesNote = useMemo(
    () =>
      buildSuggestedEntitiesNote({
        world,
        player,
        companion: activeCompanion,
        portraits: portraitBank.portraits || [],
        memory,
        turns,
      }),
    [world, player, activeCompanion, portraitBank.portraits, memory, turns],
  );

  const onlineCharacterNames = useMemo(() => {
    const list = turns || [];
    if (!list.length) return [];
    const safeIdx = Math.min(Math.max(0, currentPage), list.length - 1);
    const activeTurn = list[safeIdx];
    if (!activeTurn) return [];
    const rawAi = activeTurn.assistant || '';
    const cleanAi = splitNarrativeAndMeta(rawAi, false).mainText || rawAi;
    const cleanUser = activeTurn.user || '';
    if (!cleanAi.trim() && !cleanUser.trim()) return [];
    return resolveActiveSceneCharacters({
      currentUserText: cleanUser,
      currentAiText: cleanAi,
      recentTurns: [],
      mcName: player?.name || activeCompanion?.mc?.name || '',
      mcPronoun: activeCompanion?.mc?.pronoun || '',
      mcAbsentAtStart: Boolean(player?.absentAtStart),
      npcs: activeCompanion?.npcs || [],
      portraits: portraitBank.portraits || [],
      characterStates: memory?.characterStates || [],
    }).presentNames;
  }, [turns, currentPage, player, activeCompanion, portraitBank.portraits, memory]);

  const noteMismatch = useMemo(
    () =>
      detectEntitiesNoteMismatch(entitiesNote, suggestedEntitiesNote, {
        world,
        player,
        companion: activeCompanion,
        portraits: portraitBank.portraits || [],
      }),
    [
      entitiesNote,
      suggestedEntitiesNote,
      world,
      player,
      activeCompanion,
      portraitBank.portraits,
    ],
  );

  const cleanupScan = useMemo(
    () =>
      scanPortraitBankJunk({
        portraits: portraitBank.portraits || [],
        characterStates: memory.characterStates || [],
        currentPage,
        turnCount,
        historyTurns: context.historyTurns || 12,
      }),
    [
      portraitBank.portraits,
      memory.characterStates,
      currentPage,
      turnCount,
      context.historyTurns,
    ],
  );

  const handleCleanPortraitJunk = () => {
    if (cleanupScan.candidates.length === 0) {
      setCleanupFeedback({
        status: 'already_clean',
        removedPortraits: [],
        removedStates: [],
        mobCount: 0,
        staleEmptyCount: 0,
        estimatedBytes: 0,
        staleThreshold: cleanupScan.staleThreshold,
      });
      return;
    }

    const removedPortraits = cleanupScan.candidates.map((c) => c.portrait);
    const removeIds = new Set(removedPortraits.map((p) => p.id));
    const removeNameKeys = new Set(
      removedPortraits
        .map((p) => normalizeCharacterKey(p.name))
        .filter(Boolean),
    );

    // Immediately revoke any active Object URLs for vaulted portrait images to free RAM
    for (const p of removedPortraits) {
      if (p.imageData && isMediaRef(p.imageData)) {
        revokeMediaKey(extractMediaKey(p.imageData));
      }
    }

    const removedStates = (memory.characterStates || []).filter((st) => {
      if (st.isMc) return false;
      const key = normalizeCharacterKey(st.name);
      return Boolean(key && removeNameKeys.has(key));
    });
    const removeStateIds = new Set(removedStates.map((s) => s.id));

    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).filter((p) => !removeIds.has(p.id)),
    }));

    if (removeStateIds.size > 0) {
      onUpdateMemory((prev) => ({
        ...prev,
        characterStates: (prev.characterStates || []).filter(
          (st) => !removeStateIds.has(st.id),
        ),
      }));
    }

    setCleanupFeedback({
      status: 'cleaned',
      removedPortraits,
      removedStates,
      mobCount: cleanupScan.mobCount,
      staleEmptyCount: cleanupScan.staleEmptyCount,
      estimatedBytes: cleanupScan.estimatedBytes,
      staleThreshold: cleanupScan.staleThreshold,
    });
  };

  const handleUndoCleanup = () => {
    if (
      !cleanupFeedback ||
      cleanupFeedback.status !== 'cleaned' ||
      cleanupFeedback.removedPortraits.length === 0
    ) {
      return;
    }

    const toRestorePortraits = cleanupFeedback.removedPortraits;
    const toRestoreStates = cleanupFeedback.removedStates;

    onUpdatePortraitBank((prev) => {
      const existingIds = new Set((prev.portraits || []).map((p) => p.id));
      const merged = [
        ...(prev.portraits || []),
        ...toRestorePortraits.filter((p) => !existingIds.has(p.id)),
      ];
      return { ...prev, portraits: merged };
    });

    if (toRestoreStates.length > 0) {
      onUpdateMemory((prev) => {
        const existingIds = new Set(
          (prev.characterStates || []).map((s) => s.id),
        );
        return {
          ...prev,
          characterStates: [
            ...(prev.characterStates || []),
            ...toRestoreStates.filter((s) => !existingIds.has(s.id)),
          ],
        };
      });
    }

    setCleanupFeedback({
      ...cleanupFeedback,
      status: 'restored',
    });
  };

  const handleSave = () => {
    const parsedTurns = Math.min(
      100,
      Math.max(1, parseInt(historyTurns, 10) || 12),
    );
    onSaveContext({
      historyTurns: parsedTurns,
      targetLength: targetLength.trim() || COMPACT_PROSE_TARGET_LENGTH,
      entitiesNote,
    });
  };

  const handleApplySuggestedNote = () => {
    if (!suggestedEntitiesNote) return;
    if (entitiesNote.trim() !== suggestedEntitiesNote.trim()) {
      setPrevNoteBeforeSuggest(entitiesNote);
    }
    setEntitiesNote(suggestedEntitiesNote);
    setDismissedSuggestionText('');
    const parsedTurns = Math.min(
      100,
      Math.max(1, parseInt(historyTurns, 10) || 12),
    );
    onSaveContext({
      historyTurns: parsedTurns,
      targetLength: targetLength.trim() || COMPACT_PROSE_TARGET_LENGTH,
      entitiesNote: suggestedEntitiesNote,
    });
  };

  const handleUndoSuggestedNote = () => {
    if (prevNoteBeforeSuggest === null) return;
    const restored = prevNoteBeforeSuggest;
    setPrevNoteBeforeSuggest(null);
    setEntitiesNote(restored);
    const parsedTurns = Math.min(
      100,
      Math.max(1, parseInt(historyTurns, 10) || 12),
    );
    onSaveContext({
      historyTurns: parsedTurns,
      targetLength: targetLength.trim() || COMPACT_PROSE_TARGET_LENGTH,
      entitiesNote: restored,
    });
  };

  const handleTogglePin = (portraitId: string) => {
    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).map((p) =>
        p.id === portraitId
          ? { ...p, pinned: !p.pinned, updatedAt: Date.now() }
          : p,
      ),
    }));
  };

  const handleToggleAiLock = (portraitId: string) => {
    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).map((p) =>
        p.id === portraitId
          ? {
              ...p,
              aiAutoEnrichLocked: !p.aiAutoEnrichLocked,
              updatedAt: Date.now(),
            }
          : p,
      ),
    }));
  };

  const handleAssignRole = (portraitId: string, nextRole: string) => {
    const cleaned = nextRole.trim();
    if (!cleaned) return;
    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).map((p) =>
        p.id === portraitId
          ? { ...p, role: cleaned, updatedAt: Date.now() }
          : p,
      ),
    }));
  };

  const handleAddRelationshipTag = (
    sourceId: string,
    targetName: string,
    relationLabel: string,
  ) => {
    const cleanTarget = targetName.trim();
    const cleanRel = relationLabel.trim();
    if (!cleanTarget || !cleanRel) return;
    const newClause = `${cleanRel} với ${cleanTarget}`;
    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).map((p) => {
        if (p.id !== sourceId) return p;
        const existing = (p.relationships || '').trim();
        const nextRelationships = existing
          ? existing.toLowerCase().includes(newClause.toLowerCase())
            ? existing
            : `${existing.replace(/[;.\s]+$/, '')}; ${newClause}`
          : newClause;
        return {
          ...p,
          relationships: nextRelationships,
          updatedAt: Date.now(),
        };
      }),
    }));
  };

  const handleAssignFactionTag = (portraitId: string, factionName: string) => {
    const cleanFaction = String(factionName ?? '')
      .replace(/[\[\]]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanFaction) return;
    const tag = `[Phe: ${cleanFaction}]`;
    onUpdatePortraitBank((prev) => ({
      ...prev,
      portraits: (prev.portraits || []).map((p) => {
        if (p.id !== portraitId) return p;
        const existing = (p.relationships || '').trim();
        const stripped = existing
          .replace(
            /\[\s*(?:phe(?:\s*phái)?|tổ\s*chức|nhóm|tông\s*môn|gia\s*tộc|công\s*hội|bang|đội)\s*[:=]\s*[^\]]+\]\s*[;,.·•]?\s*/giu,
            '',
          )
          .trim();
        const nextRelationships = stripped ? `${tag}; ${stripped}` : tag;
        return {
          ...p,
          relationships: nextRelationships,
          updatedAt: Date.now(),
        };
      }),
    }));
  };

  const portraitCount = (portraitBank.portraits || []).length;
  const handleToggleViewMode = () => {
    setViewMode((prev) => (prev === 'list' ? 'network' : 'list'));
  };

  const resolvedMemoryTokenBudget = clampMemoryTokenBudget(
    memory.memoryTokenBudget ?? DEFAULT_MEMORY_TOKEN_BUDGET,
  );
  const memoryCompartmentBudgets = useMemo(
    () => resolveCompartmentCharBudgets(memory),
    [memory],
  );

  const handleMemoryTokenBudgetChange = (nextBudget: number) => {
    const clamped = clampMemoryTokenBudget(nextBudget);
    onUpdateMemory((prev) => ({
      ...prev,
      memoryTokenBudget: clamped,
    }));
  };

  const rebuildJournalPlanSummary = useMemo(
    () =>
      estimateManualBackfillPlanSummary({
        totalPages: turnCount,
        memory,
        shards: memory.longTermShards || [],
        forceOverwrite: true,
        hasProxy: hasProxyConfigured,
        batchSize: MANUAL_BACKFILL_BATCH_PAGES,
      }),
    [hasProxyConfigured, memory, turnCount],
  );

  const oldJournalCount = useMemo(() => {
    const entriesCnt = Array.isArray(memory.entries) ? memory.entries.length : 0;
    const cj = memory.coreJournal;
    const coreCnt =
      (cj?.companions?.length || 0) +
      (cj?.active_promises?.length || 0) +
      (cj?.key_events?.length || 0);
    const booksCnt = Array.isArray(memory.memoryBooks)
      ? memory.memoryBooks.length
      : 0;
    return { entriesCnt, coreCnt, booksCnt, total: entriesCnt + coreCnt + booksCnt };
  }, [memory.coreJournal, memory.entries, memory.memoryBooks]);

  const handlePurgeMemoryGarbage = async () => {
    if (memoryGarbageBusy) return;
    setMemoryGarbageBusy(true);
    try {
      const mcName = (player?.name || activeCompanion?.mc?.name || '').trim();
      const knownNames = [
        mcName,
        ...(activeCompanion?.npcs || []).map((n) => n.name),
        ...(portraitBank.portraits || []).map((p) => p.name),
      ]
        .map((n) => (n || '').trim())
        .filter(Boolean);
      const resolvedKey =
        (memorySessionKey || '').trim() || getLastActiveMemorySessionKey();
      const result = await purgeMemoryGarbage({
        memory,
        sessionKey: resolvedKey,
        knownNames,
        mcName,
      });
      onUpdateMemory(() => result.memory);
      setMemoryGarbageFeedback(result.stats);
    } finally {
      setMemoryGarbageBusy(false);
    }
  };

  return (
    <section className="space-y-3.5">
      {/* Top-Level ContextView Mode Bar with Dedicated 'Chuyển chế độ' & 'Dọn dẹp rác' */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#162032]/88 p-2 ring-1 ring-white/[0.08] shadow-[0_10px_28px_-16px_rgba(2,8,23,0.65)]">
        <div
          role="tablist"
          aria-label="Chế độ hiển thị Ngữ cảnh"
          className="inline-flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-400/35'
                : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Danh sách nhân vật</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'network'}
            onClick={() => setViewMode('network')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === 'network'
                ? 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-400/35'
                : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            <span>Sơ đồ mạng lưới quan hệ</span>
            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-200">
              {portraitCount}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleCleanPortraitJunk}
            title={`Quét Portrait Bank để dọn nhân vật Mob (chưa ghim/khóa) và hồ sơ thiếu ảnh/mô tả cách quá ${cleanupScan.staleThreshold} lượt truyện`}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all active:scale-[0.985] whitespace-nowrap ${
              cleanupScan.candidates.length > 0
                ? 'bg-amber-500/18 text-amber-100 ring-1 ring-inset ring-amber-400/40 hover:bg-amber-500/28'
                : 'bg-white/[0.055] text-slate-200 ring-1 ring-inset ring-white/[0.09] hover:bg-white/[0.10] hover:text-white'
            }`}
          >
            <Trash2
              className={`h-3.5 w-3.5 ${
                cleanupScan.candidates.length > 0
                  ? 'text-amber-300'
                  : 'text-slate-400'
              }`}
            />
            <span>Dọn dẹp rác</span>
            {cleanupScan.candidates.length > 0 && (
              <span className="rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-100">
                {cleanupScan.candidates.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleViewMode}
            title={
              viewMode === 'list'
                ? 'Chuyển sang Sơ đồ mạng lưới quan hệ'
                : 'Chuyển về Danh sách nhân vật'
            }
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-gradient-to-b from-sky-500/25 to-blue-600/25 px-3.5 text-xs font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/40 transition-all hover:from-sky-500/35 hover:to-blue-500/35 active:scale-[0.985] whitespace-nowrap"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />
            <span>Chuyển chế độ</span>
          </button>

          {viewMode === 'network' && (
            <button
              type="button"
              onClick={onSyncPortraitsFromCompanion}
              title="Quét nhân vật, mối quan hệ và trạng thái từ lượt truyện hiện tại (kèm hồ sơ Đồng nhân)"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-white/[0.055] px-3 text-xs font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.09] transition-colors hover:bg-white/[0.10] hover:text-white whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 text-sky-300" />
              <span>Đồng bộ NPC lượt này</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline PortraitBank Cleanup Feedback & 1-Click Undo Banner */}
      {cleanupFeedback && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs ring-1 ${
            cleanupFeedback.status === 'cleaned'
              ? 'bg-emerald-950/75 text-emerald-100 ring-emerald-400/30'
              : cleanupFeedback.status === 'restored'
                ? 'bg-sky-950/75 text-sky-100 ring-sky-400/30'
                : 'bg-[#162032]/88 text-slate-200 ring-white/[0.10]'
          }`}
        >
          <div className="flex min-w-0 items-start gap-2">
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                cleanupFeedback.status === 'cleaned'
                  ? 'text-emerald-400'
                  : cleanupFeedback.status === 'restored'
                    ? 'text-sky-400'
                    : 'text-slate-400'
              }`}
            />
            <div className="min-w-0 leading-relaxed">
              {cleanupFeedback.status === 'already_clean' && (
                <span>
                  Portrait Bank đang gọn sạch — không phát hiện nhân vật{' '}
                  <strong className="font-semibold text-slate-100">Mob</strong>{' '}
                  (chưa ghim/khóa) hoặc hồ sơ thiếu ảnh/mô tả cách quá{' '}
                  <span className="tabular-nums">
                    {cleanupFeedback.staleThreshold}
                  </span>{' '}
                  lượt cần dọn.
                </span>
              )}

              {cleanupFeedback.status === 'cleaned' && (
                <>
                  <span>
                    Đã dọn{' '}
                    <strong className="font-bold tabular-nums text-white">
                      {cleanupFeedback.removedPortraits.length}
                    </strong>{' '}
                    mục rác (
                    {[
                      cleanupFeedback.mobCount > 0
                        ? `${cleanupFeedback.mobCount} Mob`
                        : '',
                      cleanupFeedback.staleEmptyCount > 0
                        ? `${cleanupFeedback.staleEmptyCount} hồ sơ trống >${cleanupFeedback.staleThreshold} lượt`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    ) • Giải phóng khoảng{' '}
                    <strong className="font-semibold tabular-nums text-emerald-200">
                      {formatFreedBytes(cleanupFeedback.estimatedBytes)}
                    </strong>
                    {cleanupFeedback.removedStates.length > 0
                      ? ` & giảm ${cleanupFeedback.removedStates.length} trạng thái cũ`
                      : ''}
                    .
                  </span>
                  <div className="mt-0.5 truncate text-[11px] text-emerald-200/80">
                    Đã xóa:{' '}
                    {cleanupFeedback.removedPortraits
                      .slice(0, 5)
                      .map((p) => p.name)
                      .join(', ')}
                    {cleanupFeedback.removedPortraits.length > 5
                      ? ` và +${cleanupFeedback.removedPortraits.length - 5} mục khác`
                      : ''}
                  </div>
                </>
              )}

              {cleanupFeedback.status === 'restored' && (
                <span>
                  Đã hoàn tác và khôi phục{' '}
                  <strong className="font-bold tabular-nums text-white">
                    {cleanupFeedback.removedPortraits.length}
                  </strong>{' '}
                  hồ sơ nhân vật về Portrait Bank.
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {cleanupFeedback.status === 'cleaned' && (
              <button
                type="button"
                onClick={handleUndoCleanup}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-semibold text-white ring-1 ring-inset ring-white/15 transition-colors hover:bg-white/20"
              >
                <Undo2 className="h-3 w-3" />
                <span>Hoàn tác</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCleanupFeedback(null)}
              aria-label="Đóng thông báo dọn dẹp"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {viewMode === 'network' ? (
        <div className="rounded-2xl bg-[#162032]/88 p-4 sm:p-5 ring-1 ring-white/[0.08] shadow-[0_12px_32px_-16px_rgba(2,8,23,0.68)]">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-sky-400" />
                <h2 className="text-base font-bold tracking-tight text-slate-50">
                  Sơ đồ mạng lưới quan hệ
                </h2>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                Sơ đồ lực tương tác D3 từ danh sách Portrait Bank và thuộc tính{' '}
                <code className="text-slate-300">relationships</code>. Kéo thả
                các node để sắp xếp, rê chuột vào nhân vật để xem chú thích vai
                trò (tag màu), hoặc bấm vào node để đổi vai trò / khóa AI.
              </p>
            </div>
          </div>

          {/* Role Color Legend */}
          <div className="mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-xl bg-[#0e1625]/70 px-3 py-2 text-[11px] text-slate-400 ring-1 ring-inset ring-white/[0.06]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-400" />
              <span className="font-medium text-orange-200">Main</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              <span className="font-medium text-sky-200">NPC</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="font-medium text-slate-300">Mob</span>
            </span>
            <span className="inline-flex items-center gap-1 text-rose-300/90">
              <Lock className="h-3 w-3" />
              <span>Tạm khóa AI</span>
            </span>
          </div>

          <RelationshipNetworkGraph
            portraitBank={portraitBank}
            memory={memory}
            onTogglePin={handleTogglePin}
            onToggleAiLock={handleToggleAiLock}
            onAssignRole={handleAssignRole}
            onAddRelationshipTag={handleAddRelationshipTag}
            onAssignFactionTag={handleAssignFactionTag}
            onUpdatePortraitBank={onUpdatePortraitBank}
          />
        </div>
      ) : (
        <>
          {/* Active-Save Main Character Profile & Character Preset Export/Import */}
          {onUpdatePlayerProfile && (
            <div className="rounded-2xl bg-[#162032]/88 p-4 sm:p-5 ring-1 ring-white/[0.08] shadow-[0_12px_32px_-16px_rgba(2,8,23,0.68)] backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setMcEditorOpen((v) => !v)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-sky-400/30 bg-[#0d1526] flex items-center justify-center">
                    {mcAvatarDraft ? (
                      <ResolvedAvatarImage
                        src={mcAvatarDraft}
                        keyHint={`mc_ctx_${mcNameDraft || 'main'}`}
                        alt={mcNameDraft || 'Main'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserCheck className="h-4.5 w-4.5 text-sky-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate text-sm font-bold text-slate-50 sm:text-base">
                        Nhân vật chính: {mcNameDraft || 'Chưa đặt tên'}
                      </h2>
                      {isShowbizWorld && mcHandleDraft && (
                        <span className="truncate text-xs font-medium text-sky-300">
                          {normalizeCharacterHandle(mcHandleDraft)}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-400 tabular-nums">
                      {isShowbizWorld ? (
                        <>
                          Tài sản ròng ~{formatUsdShort(liveMcTotals.displayNetWorthUsd)} ·{' '}
                          {mcAssetsDraft.realEstate.length} BĐS ·{' '}
                          {mcAssetsDraft.garage.length} xe · Bấm để chỉnh sửa chi tiết
                        </>
                      ) : (
                        <>
                          {mcRoleDraft ? `${mcRoleDraft} · ` : ''}Bấm để chỉnh sửa
                          chi tiết hồ sơ nhân vật chính
                        </>
                      )}
                    </p>
                  </div>
                  {mcEditorOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {onOpenSwitchMainCharacter && (
                    <button
                      type="button"
                      onClick={onOpenSwitchMainCharacter}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 text-[11.5px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/45 transition-colors hover:bg-amber-500/32 active:scale-[0.985]"
                    >
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>Đổi Nhân Vật Chính</span>
                    </button>
                  )}
                  <input
                    ref={charFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void handleImportActiveCharacterPreset(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={charPresetBusy}
                    onClick={() => void handleExportActiveCharacterPreset()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 text-[11.5px] font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/40 hover:bg-sky-500/30 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>Lưu / Tải file nhân vật</span>
                  </button>
                  <button
                    type="button"
                    disabled={charPresetBusy}
                    onClick={() => charFileInputRef.current?.click()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 text-[11.5px] font-semibold text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/30 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" />
                    <span>Nạp file nhân vật</span>
                  </button>
                </div>
              </div>

              {charPresetMsg && (
                <div
                  className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ring-1 ring-inset ${
                    charPresetMsg.isErr
                      ? 'bg-rose-500/12 text-rose-200 ring-rose-400/35'
                      : 'bg-emerald-500/12 text-emerald-200 ring-emerald-400/35'
                  }`}
                >
                  {charPresetMsg.text}
                </div>
              )}

              {mcEditorOpen && (
                <div className="mt-3.5 space-y-3 border-t border-white/[0.07] pt-3.5">
                  <div
                    className={`grid grid-cols-1 gap-2.5 ${
                      isShowbizWorld ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                    }`}
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Tên hiển thị
                      </label>
                      <input
                        type="text"
                        value={mcNameDraft}
                        onChange={(e) => setMcNameDraft(e.target.value)}
                        className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Xưng hô
                      </label>
                      <input
                        type="text"
                        value={mcPronounDraft}
                        onChange={(e) => setMcPronounDraft(e.target.value)}
                        className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                      />
                    </div>
                    {isShowbizWorld && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-300">
                          @Tag / Handle MXH
                        </label>
                        <input
                          type="text"
                          value={mcHandleDraft}
                          onChange={(e) => setMcHandleDraft(e.target.value)}
                          placeholder="@handle"
                          className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Vai trò
                    </label>
                    <input
                      type="text"
                      value={mcRoleDraft}
                      onChange={(e) => setMcRoleDraft(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Mô tả ngắn (ngoại hình, thần thái, khí chất)
                    </label>
                    <textarea
                      rows={2}
                      value={mcDescDraft}
                      onChange={(e) => setMcDescDraft(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Quy tắc riêng / Ngôn ngữ nhân vật
                    </label>
                    <textarea
                      rows={2}
                      value={mcRulesDraft}
                      onChange={(e) => setMcRulesDraft(e.target.value)}
                      placeholder="VD: Nhạc 100% tiếng Anh kể cả khi nhập lyric tiếng Việt..."
                      className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Lịch sử cuộc đời &amp; Mối quan hệ tiền truyện (Backstory · Hội bạn · Đối thủ · Cơ ngơi)
                    </label>
                    <textarea
                      rows={4}
                      value={mcBackstoryDraft}
                      onChange={(e) => setMcBackstoryDraft(e.target.value)}
                      placeholder="VD: Xuất thân, dấu mốc sự nghiệp tiền truyện, hội bạn thân / cộng sự, đối thủ hoặc ân oán cũ, studio / công ty / cơ ngơi đang nắm giữ..."
                      className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-sky-400/75 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={
                        mcAvatarDraft.startsWith('data:') ||
                        mcAvatarDraft.startsWith('media:')
                          ? ''
                          : mcAvatarDraft
                      }
                      onChange={(e) => setMcAvatarDraft(e.target.value)}
                      placeholder={
                        mcAvatarDraft
                          ? 'Đang dùng ảnh đại diện hiện có (dán URL mới để thay)'
                          : 'Dán URL ảnh đại diện (https://...) hoặc chọn từ máy'
                      }
                      className="flex-1 min-w-[180px] rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3 py-1.5 text-xs text-slate-100 focus:border-sky-400/75 focus:outline-none"
                    />
                    <input
                      ref={mcAvatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePickActiveMcAvatar(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => mcAvatarInputRef.current?.click()}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-white/[0.07] px-2.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.12]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Chọn ảnh</span>
                    </button>
                  </div>

                  {isShowbizWorld && (
                    <>
                      <CharacterRegionAndStatsEditor
                        region={mcRegionDraft}
                        onChangeRegion={setMcRegionDraft}
                        startingStats={mcStartingStatsDraft}
                        onChangeStartingStats={setMcStartingStatsDraft}
                        compact
                      />

                      <CharacterPersonalAssetsEditor
                        value={mcAssetsDraft}
                        onChange={setMcAssetsDraft}
                        compact
                      />
                    </>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveMcProfile}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-500 to-teal-600 px-4 text-xs font-semibold text-white shadow-sm hover:from-emerald-400 hover:to-teal-500"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {isShowbizWorld
                          ? 'Lưu hồ sơ & Đồng bộ Tài sản'
                          : 'Lưu hồ sơ nhân vật'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#162032]/88 p-4 sm:p-5 ring-1 ring-white/[0.08] shadow-[0_12px_32px_-16px_rgba(2,8,23,0.68)] backdrop-blur-md">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2.5">
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-50">
                  Cửa sổ Ngữ cảnh &amp; Thực thể
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Điều chỉnh số lượt lịch sử gửi kèm và ghi chú thực thể/bối
                  cảnh.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-semibold text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.45)] transition-all hover:from-sky-400 hover:to-blue-500 active:scale-[0.985] whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Lưu Ngữ cảnh</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Số lượt lịch sử tối đa
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={historyTurns}
                  onChange={(e) => setHistoryTurns(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3.5 py-2 text-sm text-slate-100 tabular-nums focus:border-sky-400/75 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Mục tiêu độ dài hồi đáp (từ)
                </label>
                <input
                  type="text"
                  value={targetLength}
                  onChange={(e) => setTargetLength(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-400/75 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                />
              </div>
            </div>

            <div className="mt-3.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-300">
                  Ghi chú thực thể &amp; thế giới
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {prevNoteBeforeSuggest !== null && (
                    <button
                      type="button"
                      onClick={handleUndoSuggestedNote}
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 text-[11px] font-medium text-slate-300 ring-1 ring-inset ring-white/[0.1] transition-colors hover:bg-white/[0.12] hover:text-white"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Hoàn tác</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleApplySuggestedNote}
                    disabled={!suggestedEntitiesNote}
                    title="Tự tạo lại ghi chú khớp với thế giới, nhân vật và save đang mở rồi lưu ngay"
                    className="inline-flex min-h-[28px] items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 text-[11px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/30 transition-colors hover:bg-sky-500/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Sparkles className="h-3 w-3 text-sky-300" />
                    <span>Gợi ý lại theo bối cảnh</span>
                  </button>
                </div>
              </div>

              {noteMismatch.isMismatched &&
                suggestedEntitiesNote &&
                dismissedSuggestionText !== suggestedEntitiesNote && (
                  <div className="mb-2.5 rounded-xl bg-amber-950/45 p-3 text-xs ring-1 ring-inset ring-amber-400/25">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-amber-200">
                          {noteMismatch.reason}
                        </p>
                        <p className="mt-1 line-clamp-3 leading-relaxed text-amber-100/80">
                          <span className="font-medium text-amber-200/95">
                            Gợi ý khớp bối cảnh đang mở:{' '}
                          </span>
                          {suggestedEntitiesNote}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDismissedSuggestionText(suggestedEntitiesNote)
                        }
                        aria-label="Đóng gợi ý ghi chú"
                        className="rounded-lg p-1 text-amber-200/70 transition-colors hover:bg-white/[0.08] hover:text-amber-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApplySuggestedNote}
                        className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 text-[11px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/40 transition-colors hover:bg-amber-500/30 hover:text-white"
                      >
                        <Sparkles className="h-3 w-3 text-amber-300" />
                        <span>Áp dụng &amp; Lưu ngay</span>
                      </button>
                    </div>
                  </div>
                )}

              <textarea
                value={entitiesNote}
                onChange={(e) => setEntitiesNote(e.target.value)}
                rows={5}
                className="w-full rounded-xl border border-white/[0.09] bg-[#0e1625]/85 px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 focus:border-sky-400/75 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          </div>

          {/* World Lorebook (SillyTavern compatible keyword-activated entries) */}
          {onUpdateWorldLorebook && (
            <LorebookManagerSection
              entries={world?.lorebook || []}
              onChange={onUpdateWorldLorebook}
              worldName={world?.name}
            />
          )}

          {/* Portrait Bank Character Control Panel (Pin / Lock AI / Quick Role / Relationship Network) */}
          <ContextCharacterControlPanel
            portraitBank={portraitBank}
            memory={memory}
            worldGenre={worldGenre}
            onlineCharacterNames={onlineCharacterNames}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onUpdatePortraitBank={onUpdatePortraitBank}
            onSyncFromCompanion={onSyncPortraitsFromCompanion}
          />

          {/* Long-Term Memory Token Budget & Preset/Receipt Garbage Purge */}
          <div className="space-y-3 rounded-2xl bg-[#162032]/88 p-4 sm:p-5 ring-1 ring-violet-400/20 shadow-[0_12px_32px_-16px_rgba(2,8,23,0.68)] backdrop-blur-md">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 shrink-0 text-violet-300" />
                  <h2 className="text-base font-bold tracking-tight text-slate-50">
                    Ngân sách Token Trí nhớ &amp; Dọn rác
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Điều chỉnh trần token bơm trí nhớ dài hạn vào ngữ cảnh và quét xóa tự động Hồ sơ NPC giả (tên chứa dấu chấm tắt một chữ cái như{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    Y. ...
                  </code>
                  ,{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    X. ...
                  </code>
                  ,{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    A. ...
                  </code>
                  ,{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    B. ...
                  </code>{' '}
                  hoặc từ rác địa điểm/thiết bị/động từ/xưng hô), thẻ XML/HTML vỡ (
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    &lt;lk_
                  </code>
                  ,{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    lkstatus
                  </code>
                  ,{' '}
                  <code className="rounded bg-white/[0.07] px-1 py-0.5 text-[11px] text-amber-200">
                    UpdateVariable
                  </code>
                  ), lời bài hát rời rạc, thoại sinh hoạt vụn vặt &amp; các mục trùng lặp.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={memoryGarbageBusy || Boolean(memoryBackfillProgress?.running)}
                  onClick={() => void handlePurgeMemoryGarbage()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-500/18 px-3.5 text-xs font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/40 transition-all hover:bg-amber-500/28 active:scale-[0.985] disabled:opacity-50 whitespace-nowrap"
                >
                  {memoryGarbageBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  <span>
                    {memoryGarbageBusy
                      ? 'Đang dọn rác...'
                      : 'Dọn rác Trí nhớ (Xóa NPC giả / thẻ lk_ / lời hát)'}
                  </span>
                </button>

                {onStartMemoryBackfill && (
                  <button
                    type="button"
                    disabled={memoryGarbageBusy || Boolean(memoryBackfillProgress?.running)}
                    onClick={() => setConfirmRebuildJournalOpen((v) => !v)}
                    title="Xóa sạch 100% Sổ tay cũ, ReMemory cũ, Auto Memory Books cũ & tạo lại gọn gàng theo bước ngoặt (gộp lô 10 trang)"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-500/18 px-3.5 text-xs font-semibold text-rose-100 ring-1 ring-inset ring-rose-400/40 transition-all hover:bg-rose-500/28 active:scale-[0.985] disabled:opacity-50 whitespace-nowrap"
                  >
                    {memoryBackfillProgress?.running ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-300" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 text-rose-300" />
                    )}
                    <span>Xóa toàn bộ Sổ tay cũ &amp; Tạo lại từ đầu (Gộp lô)</span>
                  </button>
                )}
              </div>
            </div>

            {confirmRebuildJournalOpen && !memoryBackfillProgress?.running && onStartMemoryBackfill && (
              <div className="space-y-2.5 rounded-xl bg-rose-950/45 p-3.5 text-xs text-rose-100 ring-1 ring-inset ring-rose-400/35">
                <div className="leading-relaxed">
                  <p className="font-bold text-rose-200">
                    Xác nhận xóa sạch 100% Sổ tay cũ &amp; tạo lại từ đầu (Gộp lô {MANUAL_BACKFILL_BATCH_PAGES} trang)?
                  </p>
                  <p className="mt-1 text-rose-100/85">
                    Sẽ xóa toàn bộ{' '}
                    <strong className="text-white tabular-nums">{oldJournalCount.entriesCnt}</strong> mục Sổ tay,{' '}
                    <strong className="text-white tabular-nums">{oldJournalCount.coreCnt}</strong> mục ReMemory,{' '}
                    <strong className="text-white tabular-nums">{oldJournalCount.booksCnt}</strong> Auto Memory Books cùng tóm tắt cũ, sau đó chỉ trích xuất lại các{' '}
                    <strong className="text-white">sự kiện bước ngoặt thực sự</strong>
                    {turnCount > 1
                      ? ` qua ${rebuildJournalPlanSummary.estimatedTotalRequests} lượt gọi API gộp lô (cho ${turnCount} trang).`
                      : '.'}{' '}
                    <span className="text-emerald-200/95">
                      (Canon Facts, Lyric Vault &amp; Đồng hồ truyện được giữ nguyên.)
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRebuildJournalOpen(false);
                      onStartMemoryBackfill({
                        forceOverwrite: true,
                        rebuildJournal: true,
                      });
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-rose-500/35 px-3 text-xs font-bold text-white ring-1 ring-inset ring-rose-300/50 hover:bg-rose-500/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xác nhận xóa sạch &amp; Tạo lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRebuildJournalOpen(false)}
                    className="inline-flex min-h-[32px] items-center rounded-lg bg-white/[0.08] px-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.14]"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}

            {memoryBackfillProgress?.running && (
              <div className="space-y-2 rounded-xl bg-sky-950/45 p-3 text-xs text-sky-100 ring-1 ring-inset ring-sky-400/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sky-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                    <span>{memoryBackfillProgress.phaseLabel}</span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums text-[11px] text-sky-200/90">
                    <span>
                      Lô {memoryBackfillProgress.batchesDone}/{memoryBackfillProgress.totalBatches} ·{' '}
                      {memoryBackfillProgress.processedPages}/{memoryBackfillProgress.totalTargetPages} trang
                    </span>
                    {onStopMemoryBackfill && (
                      <button
                        type="button"
                        onClick={onStopMemoryBackfill}
                        className="rounded-md bg-rose-500/25 px-2 py-0.5 text-[11px] font-semibold text-rose-100 ring-1 ring-inset ring-rose-400/40 hover:bg-rose-500/40"
                      >
                        Dừng
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {memoryGarbageFeedback && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-950/65 px-3.5 py-2.5 text-xs text-emerald-100 ring-1 ring-inset ring-emerald-400/30"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="leading-relaxed">
                    {memoryGarbageFeedback.totalAffected === 0 ? (
                      <span>
                        Bộ nhớ dài hạn, Hồ sơ NPC &amp; Vector RAG đang sạch — không phát hiện Hồ sơ NPC giả, thẻ XML/HTML vỡ (<strong className="text-white">&lt;lk_*&gt;</strong>, <strong className="text-white">lkstatus</strong>, <strong className="text-white">UpdateVariable</strong>), lời bài hát, thoại sinh hoạt vụn hay mục trùng lặp nào cần xóa.
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <span>
                          Đã dọn sạch{' '}
                          <strong className="font-bold text-white tabular-nums">
                            {memoryGarbageFeedback.totalAffected}
                          </strong>{' '}
                          mục nhiễm rác (
                          {[
                            memoryGarbageFeedback.removedFakeNpcDossierCount > 0
                              ? `${memoryGarbageFeedback.removedFakeNpcDossierCount} Hồ sơ NPC giả`
                              : '',
                            memoryGarbageFeedback.cleanedDossierCount > 0
                              ? `${memoryGarbageFeedback.cleanedDossierCount} Hồ sơ NPC được làm sạch`
                              : '',
                            memoryGarbageFeedback.strippedTagCount > 0
                              ? `${memoryGarbageFeedback.strippedTagCount} cụm thẻ lk_/XML`
                              : '',
                            memoryGarbageFeedback.removedEntryCount > 0
                              ? `${memoryGarbageFeedback.removedEntryCount} Sổ tay`
                              : '',
                            memoryGarbageFeedback.removedBookCount > 0
                              ? `${memoryGarbageFeedback.removedBookCount} Auto Memory Book`
                              : '',
                            memoryGarbageFeedback.removedJournalCount > 0
                              ? `${memoryGarbageFeedback.removedJournalCount} Core Journal`
                              : '',
                            memoryGarbageFeedback.removedShardCount > 0
                              ? `${memoryGarbageFeedback.removedShardCount} mảnh ký ức`
                              : '',
                            memoryGarbageFeedback.removedVectorCount > 0
                              ? `${memoryGarbageFeedback.removedVectorCount} Vector RAG`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          ).
                        </span>
                        {memoryGarbageFeedback.removedFakeNpcNames.length > 0 && (
                          <div className="text-[11px] text-emerald-200/90">
                            Đã xóa tên NPC giả:{' '}
                            <span className="font-semibold text-white">
                              {memoryGarbageFeedback.removedFakeNpcNames.join(', ')}
                            </span>
                            {memoryGarbageFeedback.removedFakeNpcDossierCount >
                            memoryGarbageFeedback.removedFakeNpcNames.length
                              ? ` và ${
                                  memoryGarbageFeedback.removedFakeNpcDossierCount -
                                  memoryGarbageFeedback.removedFakeNpcNames.length
                                } tên khác`
                              : ''}
                            .
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng thông báo dọn rác trí nhớ"
                  onClick={() => setMemoryGarbageFeedback(null)}
                  className="rounded-lg p-1 text-emerald-200/75 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-2.5 rounded-xl bg-[#0e1625]/85 p-3.5 ring-1 ring-inset ring-white/[0.07]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="memoryTokenBudgetSlider"
                  className="text-xs font-semibold text-slate-200"
                >
                  Ngân sách Token Trí nhớ dài hạn
                </label>
                <span className="rounded-lg bg-violet-500/18 px-2.5 py-0.5 text-xs font-bold text-violet-100 ring-1 ring-inset ring-violet-400/35 tabular-nums">
                  {resolvedMemoryTokenBudget.toLocaleString('en-US')} tokens (~
                  {memoryCompartmentBudgets.totalChars.toLocaleString('en-US')} ký tự)
                </span>
              </div>

              <input
                id="memoryTokenBudgetSlider"
                type="range"
                min={MIN_MEMORY_TOKEN_BUDGET}
                max={MAX_MEMORY_TOKEN_BUDGET}
                step={500}
                value={resolvedMemoryTokenBudget}
                onChange={(e) =>
                  handleMemoryTokenBudgetChange(Number(e.target.value))
                }
                className="w-full cursor-pointer accent-violet-400"
              />

              <div className="flex items-center justify-between text-[10.5px] text-slate-400 tabular-nums">
                <span>
                  Tối thiểu: {MIN_MEMORY_TOKEN_BUDGET.toLocaleString('en-US')}
                </span>
                <span>
                  Khuyên dùng: {DEFAULT_MEMORY_TOKEN_BUDGET.toLocaleString('en-US')} tokens
                </span>
                <span>
                  Tối đa: {MAX_MEMORY_TOKEN_BUDGET.toLocaleString('en-US')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <div className="rounded-xl bg-emerald-500/[0.07] p-2.5 ring-1 ring-inset ring-emerald-400/25">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>Ngăn 1 · Hồ sơ Nhân vật (NPC) — Bảo vệ cố định</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300 tabular-nums">
                    Ưu tiên riêng ~
                    <strong className="text-emerald-100">
                      {memoryCompartmentBudgets.npcCompartmentChars.toLocaleString('en-US')}
                    </strong>{' '}
                    ký tự · Lưu tối đa{' '}
                    <strong className="text-white">{MAX_DYNAMIC_NPC_DOSSIERS}</strong> NPC · tới{' '}
                    <strong className="text-white">{MAX_NPC_DOSSIER_PROFILE_CHARS}</strong>{' '}
                    ký tự/NPC (không bị sự kiện phụ đẩy tràn).
                  </p>
                </div>

                <div className="rounded-xl bg-sky-500/[0.07] p-2.5 ring-1 ring-inset ring-sky-400/25">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>Ngăn 2 · Sự kiện Cốt truyện &amp; Vector RAG</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300 tabular-nums">
                    Ngân sách ~
                    <strong className="text-sky-100">
                      {memoryCompartmentBudgets.plotCompartmentChars.toLocaleString('en-US')}
                    </strong>{' '}
                    ký tự · Core Journal tối đa{' '}
                    <strong className="text-white">{MAX_CORE_JOURNAL_EVENTS}</strong> mục · Auto Books{' '}
                    <strong className="text-white">{MAX_AUTO_MEMORY_BOOKS}</strong> · Vector RAG top{' '}
                    <strong className="text-white">{memoryCompartmentBudgets.vectorRagMaxItems}</strong> đoạn nguyên văn.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* AI Memory & State Manager Hub */}
          <MemoryManagerPanel
            memory={memory}
            turnCount={turnCount}
            currentPage={currentPage}
            historyTurns={context.historyTurns || 12}
            hasProxyConfigured={hasProxyConfigured}
            isSyncingMemory={isSyncingMemory}
            isSyncingStates={isSyncingStates}
            isSummarizing={isSummarizing}
            onNavigate={onNavigate}
            onUpdateMemory={onUpdateMemory}
            onExtractMemories={onExtractMemories}
            onExtractStates={onExtractStates}
            onRunRollingSummary={onRunRollingSummary}
          />
        </>
      )}
    </section>
  );
});
