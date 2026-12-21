import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Anchor,
  Archive,
  ArrowLeft,
  Award,
  Backpack,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  Coins,
  Compass,
  Crown,
  Edit3,
  Flame,
  Gem,
  Heart,
  HelpCircle,
  Landmark,
  Map as MapIcon,
  MapPin,
  Megaphone,
  PawPrint,
  RefreshCw,
  Save,
  ScrollText,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Shirt,
  Skull,
  Sparkles,
  Square,
  Swords,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  UserRound,
  Users,
  Wallet,
  Watch,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type {
  ApocalypseSubMode,
  CanonFactsState,
  CanonNpcKnowledgeGroup,
  CharacterPortrait,
  CharacterStateSnapshot,
  CompanionNpc,
  DouluoEraId,
  DynamicNpcDossier,
  LongTermMemoryShard,
  LongTermShardImportance,
  MacroJournalEntry,
  MemoryEntry,
  MemoryManagerConfig,
  MicroJournalEntry,
  MvuEquipmentLoadout,
  MvuEquipmentSlotKey,
  MvuEquippedItem,
  MvuInventoryItem,
  MvuObjectiveItem,
  MvuRelationItem,
  MvuRumorItem,
  MvuSnapshot,
  MvuTechniqueItem,
  MvuTechniqueMove,
  MvuTycoonCashbackAssetCategory,
  MvuTycoonCashbackQuestItem,
  MvuTycoonCashbackRelationItem,
  PlayerInfo,
  PokemonStarterProfile,
  ShowbizPhoneState,
  Turn,
  TycoonCashbackProfile,
  WorkingScratchpadState,
  WorldInfo,
  WorldLorebookEntry,
} from '../types/ark';
import {
  computeElapsedDaysFromDateLabel,
  computeJournalLastSummarizedPage,
  computeMemoryBackfillPlan,
  createEmptyCanonFacts,
  deleteLongTermMemoryShardById,
  estimateManualBackfillPlanSummary,
  EXTENDED_VR_MEMORY_BADGE_LABEL,
  getLongTermMemoriesBySession,
  hasCanonFactsContent,
  hasWorkingScratchpadContent,
  isExtendedVrMemoryWorld,
  MANUAL_BACKFILL_BATCH_PAGES,
  mergeLongTermShardsWithFallback,
  mergeMemoryWithExtrasCache,
  normalizeHierarchicalJournalState,
  normalizeMemoryTextKey,
  sanitizeCanonFacts,
  sanitizeDynamicNpcDossierList,
  sanitizeLongTermMemoryShard,
  sanitizeMacroJournalList,
  sanitizeMicroJournalList,
  sanitizeWorkingScratchpad,
  stripVectorsFromLongTermShards,
  upsertLongTermMemoryShards,
  writeMemoryExtrasCache,
} from '../utils/longTermMemory';
import type { MemoryBackfillProgress } from '../utils/api';
import {
  extractMartialFragmentBaseKey,
  getMvuAffinityMeta,
  getMvuEquipmentSlotMeta,
  getMvuFlavorMeta,
  getMvuVitalPercent,
  inferEquipmentSlotFromItem,
  isMvuVitalDanger,
  isSillyTavernCardWorld,
  MVU_EQUIPMENT_SLOT_KEYS,
  normalizeMvuEntityKey,
  parseMvuAffinity,
  reconcileMvuSnapshotJianghuRealm,
  reconcileMvuSnapshotWuxiaPvc,
  resolveMvuFactionAlignment,
  resolveMvuMoveStatusTone,
  resolveMvuQualityTier,
  resolveMvuRumorStatusTone,
  resolveMvuTitleTier,
  resolveTechniqueFragmentProgress,
  resolveTechniqueLayerProgress,
  resolveTechniqueMoves,
  resolveTechniqueQuality,
  sanitizeMvuSnapshotInventory,
  type MvuAffinityTone,
  type MvuFactionAlignment,
  type MvuGenreFlavor,
  type MvuItemQualityTier,
  type MvuMoveStatusTone,
  type MvuRumorStatusTone,
  type MvuTitleTier,
} from '../utils/mvuState';
import { WuxiaWorldMapTab } from './WuxiaWorldMapTab';
import { WuxiaLeaderboardTab } from './WuxiaLeaderboardTab';
import { OnePieceJournalMvu } from './OnePieceJournalMvu';
import { WuxiaChronicleMvu } from './WuxiaChronicleMvu';
import { XianxiaJadeSlipMvu } from './XianxiaJadeSlipMvu';
import { SillyTavernCardMvu } from './SillyTavernCardMvu';
import { ShowbizMagazineMvu } from './ShowbizMagazineMvu';
import { PokemonRotomMvu } from './PokemonRotomMvu';
import { HongKongTriadMvu } from './HongKongTriadMvu';
import { EsportsProMvu } from './EsportsProMvu';
import { HunterJujutsuMvu } from './HunterJujutsuMvu';
import { CourtIntrigueMvu } from './CourtIntrigueMvu';
import { DongKinhMvu } from './DongKinhMvu';
import { ApocalypseMvu } from './ApocalypseMvu';
import { DouluoMvu } from './DouluoMvu';
import { CyberpunkMvu } from './CyberpunkMvu';
import { FootballCareerMvu } from './FootballCareerMvu';
import { WebnovelCareerMvu } from './WebnovelCareerMvu';
import { TycoonMvu } from './TycoonMvu';
import { SandboxGodMvu } from './SandboxGodMvu';
import { BeastTamerMvu } from './BeastTamerMvu';
import { RealWorldSimMvu } from './RealWorldSimMvu';
import { HuangTianHouThuMvu } from './HuangTianHouThuMvu';
import { EidolonVrmmoMvu } from './EidolonVrmmoMvu';
import { KairoStudioMvu } from './KairoStudioMvu';
import { KhacBietVanTuongMvu } from './KhacBietVanTuongMvu';
import { ImmortalCourtMvu } from './ImmortalCourtMvu';
import { isImmortalCourtWorld } from '../utils/immortalCourtMvuHelper';
import { ResolvedAvatarImage } from './ResolvedAvatarImage';
import { MvuPortraitPickerModal } from './MvuPortraitPickerModal';
import {
  createDefaultTycoonCashbackMeta,
  formatCashbackCompactMoney,
  formatCashbackMoney,
  getTycoonCashbackBranchRules,
  inferTycoonCashbackRelationGender,
  parseCashbackMoneyRmb,
  resolveTycoonCashbackCurrency,
  resolveTycoonCashbackSystemType,
  syncTycoonCashbackSnapshotFromMeta,
} from '../utils/tycoonCashbackMvuHelper';
import {
  MVU_PORTRAIT_CLEARED_SENTINEL,
  resolveEffectiveMvuPortrait,
  type MvuSessionImageOption,
} from '../utils/portraitImageCompress';
import {
  resolveWuxiaMountProfile,
  resolveWuxiaPetProfile,
  WUXIA_MOUNT_CATALOG,
  WUXIA_PET_CATALOG,
} from '../data/wuxiaMountPetCatalog';

type MvuTabId =
  | 'destiny'
  | 'techniques'
  | 'inventory'
  | 'relations'
  | 'rumors'
  | 'leaderboard'
  | 'map';

interface MvuPanelModalProps {
  open: boolean;
  onClose: () => void;
  flavor: MvuGenreFlavor;
  mcName: string;
  mcAvatarData?: string;
  sessionGallery?: MvuSessionImageOption[];
  storyDateLabel?: string;
  isTransmigratorHint?: boolean;
  snapshot: MvuSnapshot | null;
  world?: WorldInfo;
  lorebook?: WorldLorebookEntry[];
  player?: PlayerInfo;
  pokemonStarter?: PokemonStarterProfile;
  apocalypseSubMode?: ApocalypseSubMode;
  douluoEra?: DouluoEraId;
  showbizPhone?: ShowbizPhoneState;
  portraits?: CharacterPortrait[];
  companionNpcs?: CompanionNpc[];
  characterStates?: CharacterStateSnapshot[];
  memoryEntries?: MemoryEntry[];
  memoryConfig?: MemoryManagerConfig;
  memorySessionKey?: string;
  turns?: Turn[];
  currentPageIndex: number;
  sourcePageIndex: number | null;
  isLiveStream?: boolean;
  onInjectAction: (actionText: string) => void;
  onUpdateSnapshot?: (nextSnapshot: MvuSnapshot, notice?: string) => void;
  onUpdatePortrait?: (nextPortrait: string | null) => void;
  onUpdateMemory?: (
    updater: (prev: MemoryManagerConfig) => MemoryManagerConfig,
  ) => void;
  memoryBackfillProgress?: MemoryBackfillProgress | null;
  onStartMemoryBackfill?: (options?: { forceOverwrite?: boolean }) => void;
  onStopMemoryBackfill?: () => void;
  hasProxyForMemory?: boolean;
  cardVars?: Record<string, unknown> | null;
}

interface QuickActionDef {
  id: string;
  label: string;
  prompt: string;
  primary?: boolean;
}

function getTitleBadgeClass(tier: MvuTitleTier, isEmpty: boolean): string {
  if (isEmpty) {
    return 'bg-white/[0.05] text-slate-400 ring-white/[0.10]';
  }
  switch (tier) {
    case 'tan_tu':
      return 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/42';
    case 'cao_thu':
      return 'bg-sky-500/18 text-sky-200 ring-sky-400/42';
    case 'tuyet_the':
      return 'bg-violet-500/20 text-violet-200 ring-violet-400/45';
    case 'than_thoai':
      return 'bg-gradient-to-r from-amber-500/28 to-orange-500/24 text-amber-100 ring-amber-400/55';
    case 'ma_dau':
      return 'bg-rose-600/26 text-rose-100 ring-rose-500/52';
    default:
      return 'bg-slate-400/14 text-slate-100 ring-slate-300/30';
  }
}

function getFactionBadgeClass(
  alignment: MvuFactionAlignment,
  isEmpty: boolean,
): string {
  if (isEmpty) {
    return 'bg-white/[0.05] text-slate-300 ring-white/[0.10]';
  }
  switch (alignment) {
    case 'hiep':
      return 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/40';
    case 'ac':
      return 'bg-rose-600/24 text-rose-200 ring-rose-500/46';
    default:
      return 'bg-indigo-500/18 text-indigo-200 ring-indigo-400/40';
  }
}

function getGuildBadgeClass(isEmpty: boolean): string {
  if (isEmpty) {
    return 'bg-white/[0.05] text-slate-400 ring-white/[0.10]';
  }
  return 'bg-amber-500/18 text-amber-200 ring-amber-400/45';
}

function getQualityBadgeClass(tier: MvuItemQualityTier): string {
  switch (tier) {
    case 'than_thoai':
      return 'bg-gradient-to-r from-amber-500/28 to-orange-500/24 text-amber-100 ring-amber-400/55';
    case 'tuyet_the':
      return 'bg-violet-500/22 text-violet-200 ring-violet-400/48';
    case 'thuong_pham':
      return 'bg-sky-500/18 text-sky-200 ring-sky-400/42';
    default:
      return 'bg-slate-400/14 text-slate-200 ring-slate-300/28';
  }
}

/** GPU-friendly quality glow border for 5 PVC slots & high-grade Cổ Phổ / Thần Công */
function getQualityGlowCardClass(tier: MvuItemQualityTier): string {
  switch (tier) {
    case 'than_thoai':
      return 'border-amber-400/55 bg-gradient-to-br from-amber-500/[0.08] via-orange-500/[0.03] to-transparent shadow-[0_0_16px_rgba(251,191,36,0.20)]';
    case 'tuyet_the':
      return 'border-violet-400/50 bg-gradient-to-br from-violet-500/[0.08] via-purple-500/[0.03] to-transparent shadow-[0_0_14px_rgba(167,139,250,0.18)]';
    case 'thuong_pham':
      return 'border-sky-400/42 bg-gradient-to-br from-sky-500/[0.07] via-emerald-500/[0.02] to-transparent shadow-[0_0_12px_rgba(56,189,248,0.14)]';
    default:
      return 'border-white/[0.09] bg-white/[0.02]';
  }
}

function getQualityIconRingClass(tier: MvuItemQualityTier): string {
  switch (tier) {
    case 'than_thoai':
      return 'bg-amber-500/20 text-amber-200 ring-amber-400/55';
    case 'tuyet_the':
      return 'bg-violet-500/20 text-violet-200 ring-violet-400/50';
    case 'thuong_pham':
      return 'bg-sky-500/18 text-sky-200 ring-sky-400/45';
    default:
      return 'bg-slate-500/15 text-slate-300 ring-slate-400/30';
  }
}

interface MvuGenreTheme {
  modalShell: string;
  headerBg: string;
  tabBarBg: string;
  footerBg: string;
  cardSurface: string;
  drawerSurface: string;
  noticeCard: string;
  accentText: string;
  secondaryAccentText: string;
  accentBorder: string;
  accentSoftBg: string;
  accentBarBg: string;
  primaryActionBtn: string;
  qiBarGradient: string;
  layerBarGradient: string;
  fragmentBarGradient: string;
  qiLabel: string;
  hpLabel: string;
  currencyLabel: string;
  reputationLabel: string;
  themeTagline: string;
}

function getGenreTheme(flavor: MvuGenreFlavor): MvuGenreTheme {
  if (flavor === 'xianxia') {
    return {
      modalShell:
        'bg-[#0a1419] border-emerald-400/32 shadow-[0_20px_60px_rgba(0,0,0,0.72)]',
      headerBg:
        'bg-gradient-to-r from-[#081218] via-[#0d1c22] to-[#131426] border-emerald-400/18',
      tabBarBg: 'bg-[#071015] border-emerald-400/15',
      footerBg: 'bg-[#071015] border-emerald-400/15',
      cardSurface: 'border-emerald-300/[0.12] bg-[#101e24]/85',
      drawerSurface: 'bg-[#081217]/90 border-emerald-300/[0.08]',
      noticeCard:
        'border-emerald-400/22 bg-gradient-to-br from-emerald-500/[0.06] via-[#101e24]/90 to-violet-500/[0.06]',
      accentText: 'text-emerald-300',
      secondaryAccentText: 'text-violet-300',
      accentBorder: 'border-emerald-400/35',
      accentSoftBg:
        'bg-gradient-to-br from-emerald-500/20 to-violet-500/18 text-emerald-100 ring-emerald-300/40',
      accentBarBg: 'bg-gradient-to-r from-emerald-400 to-violet-400',
      primaryActionBtn:
        'bg-emerald-500/20 text-emerald-100 ring-1 ring-inset ring-emerald-400/42 hover:bg-emerald-500/30',
      qiBarGradient: 'from-teal-500 via-emerald-400 to-violet-400',
      layerBarGradient: 'from-emerald-500 via-teal-400 to-cyan-300',
      fragmentBarGradient: 'from-violet-500 via-fuchsia-400 to-amber-300',
      qiLabel: 'Linh Lực',
      hpLabel: 'Khí Huyết',
      currencyLabel: 'Linh Thạch',
      reputationLabel: 'Đạo Tâm · Sát Nghiệp',
      themeTagline: 'Ngọc Bích · Linh Khí',
    };
  }
  if (flavor === 'one_piece') {
    return {
      modalShell:
        'bg-[#0a1626] border-amber-400/38 shadow-[0_20px_60px_rgba(0,0,0,0.74)]',
      headerBg:
        'bg-gradient-to-r from-[#081322] via-[#0e2038] to-[#1a1c26] border-amber-400/20',
      tabBarBg: 'bg-[#07111e] border-sky-400/16',
      footerBg: 'bg-[#07111e] border-sky-400/16',
      cardSurface: 'border-sky-300/[0.13] bg-[#0f2036]/85',
      drawerSurface: 'bg-[#081322]/90 border-sky-300/[0.09]',
      noticeCard:
        'border-amber-400/28 bg-gradient-to-br from-amber-500/[0.08] via-[#11233a]/90 to-sky-500/[0.05]',
      accentText: 'text-amber-300',
      secondaryAccentText: 'text-sky-300',
      accentBorder: 'border-amber-400/38',
      accentSoftBg:
        'bg-gradient-to-br from-sky-500/22 to-amber-500/18 text-amber-100 ring-amber-300/42',
      accentBarBg: 'bg-gradient-to-r from-sky-400 to-amber-400',
      primaryActionBtn:
        'bg-sky-500/22 text-sky-100 ring-1 ring-inset ring-sky-400/44 hover:bg-sky-500/32',
      qiBarGradient: 'from-sky-600 via-cyan-400 to-amber-300',
      layerBarGradient: 'from-sky-500 via-cyan-400 to-amber-300',
      fragmentBarGradient: 'from-amber-500 via-yellow-400 to-orange-400',
      qiLabel: 'Thể Lực / Haki',
      hpLabel: 'Sinh Lực',
      currencyLabel: 'Berry',
      reputationLabel: 'Truy Nã · Danh Tiếng',
      themeTagline: 'Hải Đồ · Lệnh Truy Nã',
    };
  }
  if (flavor === 'modern_life') {
    return {
      modalShell:
        'bg-[#0c121e] border-sky-400/30 shadow-[0_20px_60px_rgba(0,0,0,0.75)]',
      headerBg:
        'bg-gradient-to-r from-[#0a101b] via-[#111c2e] to-[#12182b] border-sky-400/18',
      tabBarBg: 'bg-[#090f19] border-sky-400/15',
      footerBg: 'bg-[#090f19] border-sky-400/15',
      cardSurface: 'border-sky-300/[0.12] bg-[#121c2e]/88',
      drawerSurface: 'bg-[#0b1322]/92 border-sky-300/[0.08]',
      noticeCard:
        'border-sky-400/24 bg-gradient-to-br from-sky-500/[0.07] via-[#121c2e]/92 to-indigo-500/[0.06]',
      accentText: 'text-sky-300',
      secondaryAccentText: 'text-emerald-300',
      accentBorder: 'border-sky-400/35',
      accentSoftBg:
        'bg-gradient-to-br from-sky-500/20 to-indigo-500/18 text-sky-100 ring-sky-300/40',
      accentBarBg: 'bg-gradient-to-r from-sky-400 to-emerald-400',
      primaryActionBtn:
        'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-400/42 hover:bg-sky-500/30',
      qiBarGradient: 'from-sky-500 via-cyan-400 to-emerald-300',
      layerBarGradient: 'from-sky-500 via-indigo-400 to-cyan-300',
      fragmentBarGradient: 'from-emerald-500 via-teal-400 to-sky-300',
      qiLabel: 'Thể Lực / Tinh Thần',
      hpLabel: 'Sức Khỏe',
      currencyLabel: 'Tiền Mặt / Số Dư',
      reputationLabel: 'Danh Tiếng · Uy Tín',
      themeTagline: 'Đô Thị · Đời Thường',
    };
  }
  if (flavor === 'western_fantasy') {
    return {
      modalShell:
        'bg-[#110d1b] border-violet-400/35 shadow-[0_20px_60px_rgba(0,0,0,0.78)]',
      headerBg:
        'bg-gradient-to-r from-[#0e0a18] via-[#191229] to-[#211524] border-violet-400/20',
      tabBarBg: 'bg-[#0c0915] border-violet-400/16',
      footerBg: 'bg-[#0c0915] border-violet-400/16',
      cardSurface: 'border-violet-300/[0.13] bg-[#181228]/90',
      drawerSurface: 'bg-[#0f0b1a]/92 border-violet-300/[0.09]',
      noticeCard:
        'border-amber-400/26 bg-gradient-to-br from-violet-500/[0.08] via-[#191229]/92 to-amber-500/[0.07]',
      accentText: 'text-violet-300',
      secondaryAccentText: 'text-amber-300',
      accentBorder: 'border-violet-400/38',
      accentSoftBg:
        'bg-gradient-to-br from-violet-500/24 to-amber-500/18 text-violet-100 ring-violet-300/42',
      accentBarBg: 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-400',
      primaryActionBtn:
        'bg-violet-500/22 text-violet-100 ring-1 ring-inset ring-violet-400/44 hover:bg-violet-500/32',
      qiBarGradient: 'from-violet-600 via-fuchsia-400 to-cyan-300',
      layerBarGradient: 'from-violet-500 via-purple-400 to-amber-300',
      fragmentBarGradient: 'from-amber-500 via-yellow-400 to-violet-400',
      qiLabel: 'Ma Lực (Mana)',
      hpLabel: 'Sinh Mệnh',
      currencyLabel: 'Tiền Vàng · Ma Tinh',
      reputationLabel: 'Danh Vọng · Công Huân',
      themeTagline: 'Kỳ Ảo · Huyền Bí',
    };
  }
  return {
    modalShell:
      'bg-[#15110f] border-amber-600/38 shadow-[0_20px_60px_rgba(0,0,0,0.78)]',
    headerBg:
      'bg-gradient-to-r from-[#110d0b] via-[#1b1411] to-[#231412] border-amber-600/22',
    tabBarBg: 'bg-[#0f0c0a] border-amber-700/20',
    footerBg: 'bg-[#0f0c0a] border-amber-700/20',
    cardSurface: 'border-amber-500/[0.14] bg-[#1c1613]/90',
    drawerSurface: 'bg-[#120e0c]/92 border-amber-500/[0.09]',
    noticeCard:
      'border-amber-500/26 bg-gradient-to-br from-amber-600/[0.08] via-[#1c1613]/92 to-red-900/[0.09]',
    accentText: 'text-amber-300',
    secondaryAccentText: 'text-red-300',
    accentBorder: 'border-amber-600/38',
    accentSoftBg:
      'bg-gradient-to-br from-amber-600/24 to-red-700/22 text-amber-100 ring-amber-400/42',
    accentBarBg: 'bg-gradient-to-r from-amber-500 via-amber-400 to-red-500',
    primaryActionBtn:
      'bg-amber-600/24 text-amber-100 ring-1 ring-inset ring-amber-400/44 hover:bg-amber-600/34',
    qiBarGradient: 'from-amber-600 via-amber-400 to-yellow-200',
    layerBarGradient: 'from-amber-600 via-orange-400 to-yellow-300',
    fragmentBarGradient: 'from-red-600 via-amber-500 to-yellow-300',
    qiLabel: 'Nội Lực',
    hpLabel: 'Khí Huyết',
    currencyLabel: 'Quan Ngân · Toái Ngân',
    reputationLabel: 'Hiệp Nghĩa · Ác Danh · Truy Nã',
    themeTagline: 'Thủy Mặc · Vàng Đồng',
  };
}

function getAffinityBarStyle(tone: MvuAffinityTone): {
  text: string;
  bar: string;
} {
  switch (tone) {
    case 'hostile':
      return {
        text: 'text-rose-300',
        bar: 'bg-gradient-to-l from-red-600 to-rose-400',
      };
    case 'wary':
      return {
        text: 'text-amber-300',
        bar: 'bg-gradient-to-l from-amber-600 to-amber-400',
      };
    case 'friendly':
      return {
        text: 'text-emerald-300',
        bar: 'bg-gradient-to-r from-emerald-600 to-teal-300',
      };
    case 'devoted':
      return {
        text: 'text-amber-200',
        bar: 'bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-300',
      };
    default:
      return {
        text: 'text-slate-300',
        bar: 'bg-slate-400/70',
      };
  }
}

function buildObjectiveActionPrompt(
  item: MvuObjectiveItem,
  mcName: string,
): string {
  const actor = mcName.trim() || 'Ta';
  const locHint = item.location?.trim() ? ` tại ${item.location.trim()}` : '';
  return `${actor} tập trung đẩy nhanh mục tiêu "${item.title}"${locHint}, chủ động tìm cách thực hiện bước tiếp theo dựa trên tình hình hiện tại.`;
}

function getEquipmentSlotIcon(slot: MvuEquipmentSlotKey) {
  switch (slot) {
    case 'outfit':
      return Shirt;
    case 'weapon':
      return Swords;
    case 'mount':
      return Wind;
    case 'pet':
      return PawPrint;
    case 'accessory':
      return Gem;
  }
}

function isEmptyPlaceholder(val?: string): boolean {
  const s = (val || '').trim();
  return !s || /^(?:chưa\s*có|chưa\s*gia\s*nhập|không|none|n\/a|-|—)$/i.test(s);
}

function buildTechniqueQuickActions(
  item: MvuTechniqueItem,
  mcName: string,
  flavor: MvuGenreFlavor,
): QuickActionDef[] {
  const actor = mcName.trim() || 'Nhân vật chính';
  const cat = (item.category || '').toLowerCase();
  const combined = `${cat} ${item.name}`.toLowerCase();

  if (flavor === 'one_piece') {
    if (/haki|bá\s*vương|vũ\s*trang|quan\s*sát/i.test(combined)) {
      return [
        {
          id: 'activate_haki',
          label: 'Kích hoạt Haki',
          primary: true,
          prompt: `${actor} tập trung ý chí, kích hoạt ${item.name} bao phủ quanh thân để nắm bắt thế cục và sẵn sàng giao chiến.`,
        },
        {
          id: 'sense_haki',
          label: 'Duy trì / Tôi luyện',
          prompt: `${actor} thả lỏng hô hấp, duy trì trạng thái cảm ứng của ${item.name} để rèn giũa độ sắc bén trong thực chiến.`,
        },
      ];
    }
    if (/trái\s*ác\s*quỷ|năng\s*lực|devil\s*fruit|gear|thức\s*tỉnh/i.test(combined)) {
      return [
        {
          id: 'df_cast',
          label: 'Kích hoạt năng lực',
          primary: true,
          prompt: `${actor} vận dụng năng lực ${item.name}, lập tức tung đòn áp đảo theo đúng diễn biến trước mắt.`,
        },
        {
          id: 'df_prep',
          label: 'Tích lực / Vào thế',
          prompt: `${actor} âm thầm kích hoạt trước năng lực ${item.name}, giữ thế chủ động đề phòng biến cố bất ngờ.`,
        },
      ];
    }
    return [
      {
        id: 'op_cast',
        label: 'Tung tuyệt kỹ',
        primary: true,
        prompt: `${actor} dồn lực vào thế tấn, tung ra tuyệt kỹ ${item.name} ứng biến ngay trong khoảnh khắc hiện tại.`,
      },
      {
        id: 'op_ready',
        label: 'Vào thế chiến đấu',
        prompt: `${actor} hạ trọng tâm, chuẩn bị sẵn thế tung ${item.name} phòng khi giao tranh nổ ra.`,
      },
    ];
  }

  if (flavor === 'wuxia' && /khinh\s*công|thân\s*pháp|bộ\s*pháp/i.test(combined)) {
    return [
      {
        id: 'qinggong',
        label: 'Thi triển khinh công',
        primary: true,
        prompt: `${actor} mũi chân điểm nhẹ mặt đất, vận khởi ${item.name} lướt thân hình chuyển vị theo đúng tình thế trước mắt.`,
      },
      {
        id: 'qinggong_ready',
        label: 'Tụ khí giữ bộ',
        prompt: `${actor} âm thầm đề khí đan điền, sẵn sàng đạp bộ tung ${item.name} để tiến lui linh hoạt.`,
      },
    ];
  }

  const isPassive =
    /tâm\s*pháp|nội\s*công|công\s*pháp|khẩu\s*quyết|hô\s*hấp|đạo\s*kinh/i.test(
      cat,
    ) || /tâm\s*pháp|nội\s*công|quyết|kinh/i.test(item.name);

  if (isPassive) {
    return [
      {
        id: 'channel',
        label: 'Vận công',
        primary: true,
        prompt:
          flavor === 'xianxia'
            ? `${actor} âm thầm vận chuyển ${item.name}, điều động linh lực tuần hoàn trong kinh mạch để giữ vững trạng thái sẵn sàng.`
            : `${actor} khẽ điều tức vận chuyển ${item.name}, tụ hội nội lực dọc theo kỳ kinh bát mạch giữ thế chủ động.`,
      },
      {
        id: 'practice',
        label: 'Tham ngộ / Tu luyện',
        prompt:
          flavor === 'xianxia'
            ? `${actor} tranh thủ lắng tâm tham ngộ yếu quyết của ${item.name}, tìm kiếm cơ hội tinh tiến thêm một bậc.`
            : `${actor} tĩnh tâm nghiền ngẫm khẩu quyết ${item.name}, tìm cách thuần thục thêm nội kình.`,
      },
    ];
  }

  return [
    {
      id: 'cast',
      label: flavor === 'xianxia' ? 'Thi triển' : 'Xuất chiêu',
      primary: true,
      prompt:
        flavor === 'xianxia'
          ? `${actor} thúc động linh lực, thi triển ${item.name} hướng về phía trước theo đúng thế cục hiện tại.`
          : `${actor} dồn nội lực vào thế thủ, tung ra chiêu ${item.name} ứng biến ngay trong khoảnh khắc này.`,
    },
    {
      id: 'ready',
      label: 'Tích thế / Chuẩn bị',
      prompt:
        flavor === 'xianxia'
          ? `${actor} âm thầm tụ khí, chuẩn bị sẵn thế thi triển ${item.name} phòng khi biến cố ập tới.`
          : `${actor} trầm vai tụ lực, ngầm bày sẵn thế xuất chiêu ${item.name} để đề phòng bất trắc.`,
    },
  ];
}

function getMoveKindBadgeClass(kind?: string): string {
  const lower = (kind || '').toLowerCase();
  if (/nộ\s*chiêu/.test(lower)) {
    return 'bg-rose-500/18 text-rose-200 ring-rose-400/35';
  }
  if (/hư\s*chiêu/.test(lower)) {
    return 'bg-sky-500/18 text-sky-200 ring-sky-400/35';
  }
  if (/giá\s*chiêu/.test(lower)) {
    return 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/35';
  }
  if (/tâm\s*pháp/.test(lower)) {
    return 'bg-violet-500/18 text-violet-200 ring-violet-400/35';
  }
  if (/khinh\s*công/.test(lower)) {
    return 'bg-cyan-500/18 text-cyan-200 ring-cyan-400/35';
  }
  return 'bg-amber-500/18 text-amber-200 ring-amber-400/35';
}

function getMoveStatusBadgeClass(tone: MvuMoveStatusTone): string {
  if (tone === 'learned') {
    return 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30';
  }
  if (tone === 'training') {
    return 'bg-amber-500/15 text-amber-200 ring-amber-400/30';
  }
  return 'bg-white/[0.05] text-slate-400 ring-white/[0.10]';
}

function buildMoveQuickAction(
  techName: string,
  move: MvuTechniqueMove,
  mcName: string,
  flavor: MvuGenreFlavor,
): { label: string; prompt: string; tone: MvuMoveStatusTone } {
  const actor = mcName.trim() || 'Nhân vật chính';
  const tone = resolveMvuMoveStatusTone(move.status);
  const kindLabel = move.kind ? ` (${move.kind})` : '';
  const isMental = /tâm\s*pháp/i.test(move.kind || '');
  const isMovement = /khinh\s*công/i.test(move.kind || '');

  if (tone === 'locked') {
    return {
      tone,
      label: 'Lĩnh ngộ',
      prompt:
        flavor === 'xianxia'
          ? `${actor} tĩnh tâm tham ngộ yếu quyết của chiêu "${move.name}"${kindLabel} thuộc bộ ${techName}, từng bước mở khóa pháp môn vận hành.`
          : `${actor} tĩnh tâm nghiền ngẫm khẩu quyết chiêu "${move.name}"${kindLabel} trong bộ ${techName}, tìm cách khai thông đường kình để bước đầu lĩnh ngộ.`,
    };
  }

  if (tone === 'training') {
    return {
      tone,
      label: 'Rèn luyện',
      prompt:
        flavor === 'xianxia'
          ? `${actor} vận chuyển linh lực, chuyên tâm diễn luyện chiêu "${move.name}"${kindLabel} thuộc ${techName} để tăng độ thuần thục và tiến độ tầng.`
          : `${actor} thu liễm tâm thần, lặp đi lặp lại rèn luyện chiêu "${move.name}"${kindLabel} của bộ ${techName} nhằm nâng cao độ thuần thục.`,
    };
  }

  if (isMental) {
    return {
      tone,
      label: 'Vận công',
      prompt:
        flavor === 'xianxia'
          ? `${actor} âm thầm thúc động "${move.name}"${kindLabel} thuộc ${techName}, điều hòa linh lực trong đan điền và kinh mạch.`
          : `${actor} trầm khí vận chuyển "${move.name}"${kindLabel} của bộ ${techName}, thúc đẩy nội lực tuần hoàn ổn định khí tức.`,
    };
  }

  if (isMovement) {
    return {
      tone,
      label: 'Thi triển',
      prompt:
        flavor === 'xianxia'
          ? `${actor} đề tụ linh khí dưới chân, thi triển thân pháp "${move.name}"${kindLabel} thuộc ${techName} lướt đi nhẹ nhàng theo thế cục.`
          : `${actor} đề khí đan điền, tung thân pháp "${move.name}"${kindLabel} của bộ ${techName} chuyển vị linh hoạt trong chớp mắt.`,
    };
  }

  return {
    tone,
    label: flavor === 'xianxia' ? 'Thi triển' : 'Xuất chiêu',
    prompt:
      flavor === 'xianxia'
        ? `${actor} thúc động linh lực, thi triển chiêu "${move.name}"${kindLabel} thuộc bộ ${techName} ứng biến ngay theo thế cục trước mắt.`
        : `${actor} dồn nội kình vào thế thủ, tung ra chiêu "${move.name}"${kindLabel} trong bộ ${techName} ứng đối ngay khoảnh khắc này.`,
  };
}

function buildInventoryQuickActions(
  item: MvuInventoryItem,
  mcName: string,
  flavor: MvuGenreFlavor,
): QuickActionDef[] {
  const actor = mcName.trim() || 'Nhân vật chính';
  const rawType = `${item.category || ''} ${item.name}`.toLowerCase();
  const inferredSlot = inferEquipmentSlotFromItem(item);

  // 1. Y phục / Giáp trụ
  if (inferredSlot === 'outfit') {
    return [
      {
        id: 'wear_outfit',
        label: 'Thay mặc y phục',
        primary: true,
        prompt: `${actor} thay lên người bộ ${item.name}, chỉnh lại vạt áo và đai lưng gọn gàng rồi sải bước tiến vào tình thế trước mắt.`,
      },
      {
        id: 'inspect_outfit',
        label: 'Xem kỹ ngoại trang',
        prompt: `${actor} nâng bộ ${item.name} lên xem kỹ chất vải, đường thêu và khí chất tỏa ra từ y phục.`,
      },
    ];
  }

  // 2. Binh khí / Vũ khí PVC
  if (inferredSlot === 'weapon') {
    return [
      {
        id: 'draw_weapon',
        label: flavor === 'xianxia' ? 'Tế ra thần binh' : 'Rút binh khí',
        primary: true,
        prompt: `${actor} tháo bỏ binh khí cũ, rút ${item.name} ra nắm chặt trong tay, chuẩn bị ứng biến trước mọi động tĩnh.`,
      },
      {
        id: 'inspect_weapon',
        label: 'Kiểm tra binh khí',
        prompt: `${actor} khẽ miết dọc thân ${item.name}, kiểm tra độ sắc bén và khí tức lưu chuyển trên binh khí.`,
      },
    ];
  }

  // 3. Tọa kỵ / Linh sủng
  if (inferredSlot === 'mount' || inferredSlot === 'pet') {
    const isMount = inferredSlot === 'mount';
    return [
      {
        id: 'summon_companion',
        label: isMount ? 'Gọi tọa kỵ' : 'Gọi linh sủng',
        primary: true,
        prompt: isMount
          ? `${actor} gọi ${item.name} tới bên cạnh, vỗ nhẹ trấn an rồi sẵn sàng thúc kỵ lên đường.`
          : `${actor} gọi ${item.name} tới bên cạnh, khẽ ra hiệu để nó đi cùng và cảnh giới xung quanh.`,
      },
      {
        id: 'care_companion',
        label: 'Chăm sóc / Huấn luyện',
        prompt: `${actor} vỗ về ${item.name} đang quấn quýt bên cạnh, kiểm tra thể trạng và giữ sự ăn ý giữa hai bên.`,
      },
    ];
  }

  // 4. Trân ngoạn / Bối sức / Gia viên PVC
  if (inferredSlot === 'accessory') {
    return [
      {
        id: 'wear_accessory',
        label: 'Đeo / Mang theo',
        primary: true,
        prompt: `${actor} đeo ${item.name} lên người ngay ngắn, để khí chất và ánh sắc của trân vật hiện rõ trước mắt mọi người.`,
      },
      {
        id: 'inspect_accessory',
        label: 'Ngắm nghía kỹ',
        prompt: `${actor} cầm ${item.name} trong lòng bàn tay quan sát tỉ mỉ từng hoa văn và huyền cơ ẩn bên trong.`,
      },
    ];
  }

  // 5. Đan dược / Lương thực
  if (
    /đan|dược|thuốc|hoàn|tán\s*dược|thảo|linh\s*quả|hồi\s*phục|giải\s*độc|lương\s*thực|lương\s*khô|bánh|thịt|trà|tửu|rượu/i.test(
      rawType,
    )
  ) {
    return [
      {
        id: 'consume',
        label: 'Sử dụng ngay',
        primary: true,
        prompt: `${actor} lấy ${item.name} ra sử dụng ngay để hồi phục trạng thái và ổn định khí tức.`,
      },
      {
        id: 'inspect',
        label: 'Kiểm tra / Mang sẵn',
        prompt: `${actor} lấy ${item.name} ra kiểm tra kỹ rồi cất vào vị trí dễ rút nhất trên người.`,
      },
    ];
  }

  // 6. Bí kíp / Tàn quyển
  if (
    /bí\s*kíp|tàn\s*quyển|cổ\s*phổ|kiếm\s*phổ|đao\s*phổ|thương\s*phổ|ngọc\s*giản|quyển|sách|bản\s*đồ|mật\s*thư|poneglyph|công\s*pháp/i.test(
      rawType,
    )
  ) {
    return [
      {
        id: 'study',
        label: 'Mở ra lĩnh ngộ',
        primary: true,
        prompt: `${actor} mở ${item.name} ra nghiền ngẫm lĩnh ngộ, cẩn thận đối chiếu từng dòng khẩu quyết và yếu chỉ ghi bên trong.`,
      },
      {
        id: 'keep',
        label: 'Cất giữ kín đáo',
        prompt: `${actor} kiểm tra lại ${item.name} rồi thu cất cẩn thận vào nơi kín đáo trong hành trang.`,
      },
    ];
  }

  // 7. Tiền tệ (Ngân lượng / Linh thạch / Berry)
  if (
    /linh\s*thạch|ngân\s*lượng|bạc|vàng|tiền|kim\s*nguyên\s*bảo|berry|beli|tệ/i.test(
      rawType,
    )
  ) {
    return [
      {
        id: 'spend',
        label: flavor === 'one_piece' ? 'Chi tiêu Berry' : 'Lấy ra chi dùng',
        primary: true,
        prompt: `${actor} lấy ra một phần ${item.name} từ trong hành trang, chuẩn bị giao dịch hoặc lo liệu việc trước mắt.`,
      },
      {
        id: 'count',
        label: 'Kiểm đếm',
        prompt: `${actor} khẽ kiểm đếm lại lượng ${item.name} hiện có để tính toán bước đi tiếp theo.`,
      },
    ];
  }

  // 8. Den Den Mushi / Log Pose / Vivre Card (One Piece)
  if (
    flavor === 'one_piece' &&
    /den\s*den\s*mushi|log\s*pose|vivre\s*card|la\s*bàn/i.test(rawType)
  ) {
    return [
      {
        id: 'use_nav',
        label: 'Kiểm tra / Sử dụng',
        primary: true,
        prompt: `${actor} lấy ${item.name} ra kiểm tra tín hiệu và hướng chỉ dẫn ngay lúc này.`,
      },
      {
        id: 'keep_nav',
        label: 'Cất giữ cẩn thận',
        prompt: `${actor} kiểm tra lại tình trạng của ${item.name} rồi cất gọn vào nơi an toàn bên người.`,
      },
    ];
  }

  return [
    {
      id: 'use',
      label: 'Lấy ra xem xét',
      primary: true,
      prompt: `${actor} lấy ${item.name} ra kiểm tra kỹ lưỡng và tùy cơ ứng dụng vào tình huống trước mắt.`,
    },
    {
      id: 'inspect',
      label: 'Cất giữ cẩn thận',
      prompt: `${actor} xem lại ${item.name} một lượt rồi cất gọn vào hành trang phòng khi cần dùng.`,
    },
  ];
}

function buildRelationQuickActions(
  item: MvuRelationItem,
  mcName: string,
  flavor: MvuGenreFlavor,
): QuickActionDef[] {
  const actor = mcName.trim() || 'Nhân vật chính';
  const isFaction =
    /môn\s*phái|tông\s*môn|thế\s*lực|gia\s*tộc|bang\s*phái|bang\s*hội|giáo|hải\s*quân|chính\s*quyền|đảo\s*quốc|băng\s*hải\s*tặc|faction|sect|clan|crew|navy/i.test(
      item.kind || '',
    );

  if (isFaction) {
    return [
      {
        id: 'inquire',
        label: 'Nghe ngóng tin tức',
        primary: true,
        prompt: `${actor} khẽ dò hỏi tin tức và động tĩnh gần đây của ${item.name} quanh vùng.`,
      },
      {
        id: 'contact',
        label: 'Tìm đến / Liên hệ',
        prompt: `${actor} cân nhắc tìm đường liên hệ hoặc tới tiếp xúc với người của ${item.name}.`,
      },
    ];
  }

  return [
    {
      id: 'approach',
      label: 'Tiếp cận / Bắt chuyện',
      primary: true,
      prompt: `${actor} chủ động bước tới gần ${item.name}, mở lời bắt chuyện và thăm dò tình hình hiện tại.`,
    },
    {
      id: 'message',
      label:
        flavor === 'xianxia'
          ? 'Truyền âm'
          : flavor === 'one_piece'
            ? 'Liên lạc / Nhắn tin'
            : 'Gửi lời / Mật đàm',
      prompt:
        flavor === 'xianxia'
          ? `${actor} khẽ vận linh thức truyền âm cho ${item.name}, kín đáo trao đổi chuyện cần bàn.`
          : flavor === 'one_piece'
            ? `${actor} tìm cách gọi Den Den Mushi hoặc gửi tin riêng cho ${item.name} để trao đổi tình hình.`
            : `${actor} hạ thấp giọng tìm cách mật đàm hoặc gửi lời nhắn riêng tới ${item.name}.`,
    },
    {
      id: 'observe',
      label: flavor === 'one_piece' ? 'Cảm nhận khí tức' : 'Dò xét thái độ',
      prompt: `${actor} giữ khoảng cách quan sát thần sắc, cử chỉ và thực lực của ${item.name}.`,
    },
  ];
}

function getAttitudeToneClass(attitude: string): string {
  const s = (attitude || '').toLowerCase();
  if (
    /thù|địch|ghét|sát\s*ý|căm|nghi\s*kỵ|đối\s*địch|phản|oán|truy\s*bắt|cảnh\s*giác\s*cao/i.test(
      s,
    )
  ) {
    return 'text-rose-300';
  }
  if (
    /thân|tin|kính|trung|hảo|yêu|thích|quý|đồng\s*minh|đồng\s*đội|tôn\s*trọng|ân\s*tình|ấm\s*áp|ngưỡng/i.test(
      s,
    )
  ) {
    return 'text-emerald-300';
  }
  return 'text-amber-200/90';
}

function getRumorStatusBadgeClass(tone: MvuRumorStatusTone): string {
  switch (tone) {
    case 'hot':
      return 'bg-rose-500/20 text-rose-200 ring-rose-400/45';
    case 'verified':
      return 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/42';
    default:
      return 'bg-amber-500/15 text-amber-200 ring-amber-400/38';
  }
}

function getRumorStatusIcon(tone: MvuRumorStatusTone) {
  switch (tone) {
    case 'hot':
      return Flame;
    case 'verified':
      return CheckCircle2;
    default:
      return HelpCircle;
  }
}

function buildRumorQuickActions(
  item: MvuRumorItem,
  mcName: string,
  flavor: MvuGenreFlavor,
): QuickActionDef[] {
  const actor = mcName.trim() || 'Ta';
  const rawSource = (item.source || '').trim();
  const isGenericSource =
    !rawSource ||
    /^(?:truyền\s*ngôn\s*chưa\s*rõ\s*nguồn|giang\s*hồ\s*truyền\s*tai|chưa\s*rõ|không\s*rõ)$/i.test(
      rawSource,
    );
  const sourcePlace = isGenericSource
    ? flavor === 'xianxia'
      ? 'phường thị gần nhất'
      : 'tửu lâu gần nhất'
    : rawSource;

  const investigatePrompt =
    flavor === 'xianxia'
      ? `${actor} ghé tới ${sourcePlace} dò la thêm thực hư và manh mối xoay quanh tin đồn "${item.title}".`
      : `${actor} ghé tới ${sourcePlace} gọi trà rượu, lặng lẽ dò la thêm thực hư và đầu mối xoay quanh tin đồn "${item.title}".`;

  const travelPrompt =
    flavor === 'xianxia'
      ? `${actor} thu xếp hành trang, trực tiếp lên đường tới nơi liên quan đến "${item.title}" để tự mình kiểm chứng thực hư và tìm cơ duyên.`
      : `${actor} thu xếp hành trang, trực tiếp lên đường hướng về nơi liên quan đến "${item.title}" để tự mình kiểm chứng thực hư.`;

  return [
    {
      id: 'investigate',
      label: 'Dò la tin đồn',
      prompt: investigatePrompt,
      primary: true,
    },
    {
      id: 'verify',
      label: 'Lên đường kiểm chứng',
      prompt: travelPrompt,
    },
  ];
}

function defaultCategoryForSlot(
  slot: MvuEquipmentSlotKey,
  flavor: MvuGenreFlavor,
): string {
  if (slot === 'outfit') return flavor === 'xianxia' ? 'Pháp Y' : 'Y phục';
  if (slot === 'weapon') return flavor === 'xianxia' ? 'Pháp bảo' : 'Binh khí';
  if (slot === 'mount')
    return flavor === 'one_piece' ? 'Chiến thuyền' : 'Tọa kỵ';
  if (slot === 'pet') return 'Linh sủng';
  return flavor === 'one_piece' ? 'Bảo vật' : 'Trân ngoạn';
}

function getCashbackAssetCategoryMeta(category: MvuTycoonCashbackAssetCategory) {
  switch (category) {
    case 'real_estate':
      return { label: 'Bất động sản', Icon: Building2, color: 'text-amber-300' };
    case 'supercar':
      return { label: 'Siêu xe', Icon: Car, color: 'text-sky-300' };
    case 'equity':
      return { label: 'Cổ phần', Icon: TrendingUp, color: 'text-emerald-300' };
    case 'luxury':
      return { label: 'Đồ hiệu', Icon: Watch, color: 'text-violet-300' };
    default:
      return { label: 'Tài sản khác', Icon: Gem, color: 'text-slate-300' };
  }
}

function parseCashbackPointsFromReward(rewardText: string): number {
  const m = /(\d+)\s*(?:điểm|diem|pts|points)/i.exec(rewardText || '');
  if (!m) return 150;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 150;
}

function parseCashbackBonusFromReward(quest: MvuTycoonCashbackQuestItem): number {
  if (quest.cashbackMultiplier && quest.cashbackMultiplier > 1) {
    return Math.round(quest.targetAmount * quest.cashbackMultiplier);
  }
  const reward = quest.reward || '';
  const multMatch = /x(\d+(?:\.\d+)?)/i.exec(reward);
  if (multMatch) {
    const mult = Number(multMatch[1]);
    if (Number.isFinite(mult) && mult > 1) {
      return Math.round(quest.targetAmount * mult);
    }
  }
  const moneyMatch =
    /(?:S\$|¥|￥|\$|€|£|₩|\+)\s*([0-9][0-9.,]*)\s*(ức|tỷ|ty|triệu|trieu|vạn|van|nghìn|nghin|k|m|b)?(?:\s*(?:đ|₫|vnd|usd|eur|gbp|sgd|aed|jpy|krw|cny|tệ))?/i.exec(
      reward,
    ) ||
    /([0-9][0-9.,]*)\s*(ức|tỷ|ty|triệu|trieu|vạn|van|nghìn|nghin|k|m|b)?\s*(?:đ|₫|vnd|aed|tệ|yên|won)\b/i.exec(
      reward,
    );
  if (moneyMatch) {
    const parsed = parseCashbackMoneyRmb(
      `${moneyMatch[1]} ${moneyMatch[2] || ''}`,
      0,
    );
    if (parsed > 0) return parsed;
  }
  return 0;
}

type CashbackRelationGender = 'female' | 'male';

interface CashbackEnrichedRelation {
  rel: MvuTycoonCashbackRelationItem;
  gender: CashbackRelationGender;
  initial: string;
  roleLabel: string;
  attitudeLabel: string;
  attitudeClass: string;
  latestNote: string;
  affinity: number;
  romancePct: number;
}

function readCashbackRecordString(
  rec: Record<string, unknown> | null | undefined,
  keys: RegExp[],
): string {
  if (!rec) return '';
  for (const [k, v] of Object.entries(rec)) {
    if (typeof v !== 'string') continue;
    const trimmed = v.trim();
    if (!trimmed) continue;
    if (keys.some((rx) => rx.test(k))) return trimmed;
  }
  return '';
}

function readCashbackRecordNumber(
  rec: Record<string, unknown> | null | undefined,
  keys: RegExp[],
): number | null {
  if (!rec) return null;
  for (const [k, v] of Object.entries(rec)) {
    if (!keys.some((rx) => rx.test(k))) continue;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const m = /-?\d+(?:\.\d+)?/.exec(v);
      if (m) {
        const parsed = Number(m[0]);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return null;
}

function findCashbackStatRelationRecord(
  statData: Record<string, unknown> | undefined,
  name: string,
): Record<string, unknown> | null {
  if (!statData || typeof statData !== 'object') return null;
  const targetKey = normalizeMvuEntityKey(name);
  if (!targetKey) return null;

  const isPlainObj = (val: unknown): val is Record<string, unknown> =>
    Boolean(val) && typeof val === 'object' && !Array.isArray(val);

  const checkContainer = (
    container: Record<string, unknown>,
    depth: number,
  ): Record<string, unknown> | null => {
    for (const [key, value] of Object.entries(container)) {
      if (isPlainObj(value)) {
        if (normalizeMvuEntityKey(key) === targetKey) {
          return value;
        }
        const nestedName = readCashbackRecordString(value, [
          /^(name|tên|ten|họ\s*tên|hoTen|ho_ten)$/i,
        ]);
        if (nestedName && normalizeMvuEntityKey(nestedName) === targetKey) {
          return value;
        }
        if (
          depth < 2 &&
          /(nhân\s*vật|quan\s*hệ|mối\s*quan\s*hệ|character|relation|npc|danh\s*sách|hậu\s*cung)/i.test(
            key,
          )
        ) {
          const nested = checkContainer(value, depth + 1);
          if (nested) return nested;
        }
      } else if (Array.isArray(value) && depth < 2) {
        for (const item of value) {
          if (!isPlainObj(item)) continue;
          const itemName = readCashbackRecordString(item, [
            /^(name|tên|ten|họ\s*tên|hoTen|ho_ten)$/i,
          ]);
          if (itemName && normalizeMvuEntityKey(itemName) === targetKey) {
            return item;
          }
        }
      }
    }
    return null;
  };

  return checkContainer(statData, 0);
}

function getCashbackRelationInitial(name: string): string {
  const cleaned = (name || '').trim();
  const match = /[\p{L}\p{N}]/u.exec(cleaned);
  return match ? match[0].toLocaleUpperCase('vi-VN') : '?';
}

function inferCashbackRelationGender(
  rel: MvuTycoonCashbackRelationItem,
  snapshotRel: MvuRelationItem | null,
  statRec: Record<string, unknown> | null,
): CashbackRelationGender {
  const rawRel = rel as unknown as Record<string, unknown>;
  const rawSnap = (snapshotRel || null) as Record<string, unknown> | null;
  const genderKeys = [/^(gender|sex|gioi[\s_-]?tinh|giới[\s_-]?tính)$/i];
  const explicitGender =
    rel.gender ||
    readCashbackRecordString(rawRel, genderKeys) ||
    readCashbackRecordString(rawSnap, genderKeys) ||
    readCashbackRecordString(statRec, genderKeys);

  return inferTycoonCashbackRelationGender({
    gender: explicitGender,
    name: rel.name,
    role: rel.role,
    kind: snapshotRel?.kind,
    shockLevel: rel.shockLevel,
    note: rel.note,
    statusNote: snapshotRel?.statusNote,
    beautyScore: rel.beautyScore,
  });
}

function resolveCashbackRelationAttitude(
  rel: MvuTycoonCashbackRelationItem,
  snapshotRel: MvuRelationItem | null,
  statRec: Record<string, unknown> | null,
): { label: string; toneClass: string } {
  const rawRel = rel as unknown as Record<string, unknown>;
  const attitudeKeys = [
    /^(attitude|thai[\s_-]?do|thái[\s_-]?độ|personality|tinh[\s_-]?cach|tính[\s_-]?cách|mood|tâm[\s_-]?trạng)$/i,
  ];
  const explicitAttitude =
    readCashbackRecordString(rawRel, attitudeKeys) ||
    (snapshotRel?.attitude || '').trim() ||
    readCashbackRecordString(statRec, attitudeKeys);

  const pickTone = (text: string, affinity: number): string => {
    const lower = text.toLocaleLowerCase('vi-VN');
    if (/(đối\s*địch|ghen|căm|thù|khinh|lạnh\s*lùng|bực|cảnh\s*giác|nghi\s*ngờ|ác\s*cảm)/i.test(lower)) {
      return 'bg-rose-500/16 text-rose-200 ring-rose-400/35';
    }
    if (/(rung\s*động|si\s*mê|yêu|thầm\s*thích|quyến\s*luyến|trung\s*thành|sùng\s*bái|mê\s*mẩn)/i.test(lower)) {
      return 'bg-pink-500/18 text-pink-200 ring-pink-400/35';
    }
    if (/(chấn\s*động|kinh\s*ngạc|choáng|sốc|ngỡ\s*ngàng|ngưỡng\s*mộ|kính\s*nể)/i.test(lower)) {
      return 'bg-amber-500/16 text-amber-200 ring-amber-400/35';
    }
    if (/(chuyên\s*nghiệp|chu\s*đáo|tận\s*tâm|lịch\s*sự|tôn\s*trọng|tin\s*tưởng)/i.test(lower)) {
      return 'bg-cyan-500/15 text-cyan-200 ring-cyan-400/35';
    }
    if (/(thân\s*thiện|ấn\s*tượng\s*tốt|vui\s*vẻ|hào\s*hứng|tò\s*mò|quan\s*tâm|ấm\s*áp)/i.test(lower)) {
      return 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/35';
    }
    if (affinity < 0) return 'bg-rose-500/16 text-rose-200 ring-rose-400/35';
    if (affinity >= 75) return 'bg-pink-500/18 text-pink-200 ring-pink-400/35';
    if (affinity >= 45) return 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/35';
    return 'bg-slate-400/15 text-slate-200 ring-slate-300/25';
  };

  const clampShort = (value: string): string => {
    const clean = value.replace(/\s+/g, ' ').trim();
    if (clean.length <= 28) return clean;
    const firstPart = clean.split(/[.;!?·—-]/)[0]?.trim() || clean;
    if (firstPart.length <= 28) return firstPart;
    return `${firstPart.slice(0, 26).trim()}…`;
  };

  if (explicitAttitude) {
    const label = clampShort(explicitAttitude);
    return { label, toneClass: pickTone(label, rel.affinity) };
  }

  if (rel.shockLevel && rel.shockLevel.trim()) {
    const label = clampShort(rel.shockLevel);
    return { label, toneClass: pickTone(label, rel.affinity) };
  }

  const combinedText = `${rel.note || ''} ${snapshotRel?.statusNote || ''} ${rel.role || ''}`.toLocaleLowerCase('vi-VN');
  if (/(chuyên\s*nghiệp|chu\s*đáo|tận\s*tâm|tận\s*tình|phục\s*vụ)/i.test(combinedText)) {
    return {
      label: 'Chuyên nghiệp, chu đáo',
      toneClass: 'bg-cyan-500/15 text-cyan-200 ring-cyan-400/35',
    };
  }
  if (/(đối\s*địch|ghen\s*tức|tức\s*giận|căm\s*ghét|mất\s*mặt|nhục\s*nhã)/i.test(combinedText)) {
    return {
      label: 'Ghen tức, đối địch',
      toneClass: 'bg-rose-500/16 text-rose-200 ring-rose-400/35',
    };
  }
  if (/(cảnh\s*giác|nghi\s*ngờ|dè\s*chừng|khinh)/i.test(combinedText)) {
    return {
      label: 'Cảnh giác',
      toneClass: 'bg-rose-500/16 text-rose-200 ring-rose-400/35',
    };
  }
  if (/(sốc|choáng|chấn\s*động|kinh\s*ngạc|không\s*tin\s*nổi)/i.test(combinedText)) {
    return {
      label: 'Chấn động, nể phục',
      toneClass: 'bg-amber-500/16 text-amber-200 ring-amber-400/35',
    };
  }
  if (/(rung\s*động|đỏ\s*mặt|xao\s*xuyến|ngượng|mê\s*mẩn|phải\s*lòng)/i.test(combinedText)) {
    return {
      label: 'Xao xuyến, rung động',
      toneClass: 'bg-pink-500/18 text-pink-200 ring-pink-400/35',
    };
  }
  if (/(ngưỡng\s*mộ|kính\s*trọng|kính\s*nể|khâm\s*phục)/i.test(combinedText)) {
    return {
      label: 'Ngưỡng mộ',
      toneClass: 'bg-amber-500/16 text-amber-200 ring-amber-400/35',
    };
  }
  if (/(thân\s*thiện|vui\s*vẻ|nhiệt\s*tình|hào\s*hứng)/i.test(combinedText)) {
    return {
      label: 'Thân thiện',
      toneClass: 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/35',
    };
  }

  if (rel.affinity < 0) {
    return {
      label: 'Ác cảm, dè chừng',
      toneClass: 'bg-rose-500/16 text-rose-200 ring-rose-400/35',
    };
  }
  if (rel.affinity >= 80) {
    return {
      label: 'Rung động sâu sắc',
      toneClass: 'bg-pink-500/18 text-pink-200 ring-pink-400/35',
    };
  }
  if (rel.affinity >= 60) {
    return {
      label: 'Ấn tượng rất tốt',
      toneClass: 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/35',
    };
  }
  if (rel.affinity >= 35) {
    return {
      label: 'Ấn tượng tốt',
      toneClass: 'bg-emerald-500/16 text-emerald-200 ring-emerald-400/35',
    };
  }
  if (rel.affinity >= 15) {
    return {
      label: 'Thân thiện',
      toneClass: 'bg-cyan-500/15 text-cyan-200 ring-cyan-400/35',
    };
  }
  return {
    label: 'Lịch sự, xã giao',
    toneClass: 'bg-slate-400/15 text-slate-200 ring-slate-300/25',
  };
}

function resolveCashbackRomancePercent(
  rel: MvuTycoonCashbackRelationItem,
  snapshotRel: MvuRelationItem | null,
  statRec: Record<string, unknown> | null,
): number {
  const rawRel = rel as unknown as Record<string, unknown>;
  const rawSnap = (snapshotRel || null) as Record<string, unknown> | null;
  const romanceKeys = [
    /^(rung[\s_-]?dong|rung[\s_-]?động|độ[\s_-]?rung[\s_-]?động|do[\s_-]?rung[\s_-]?dong|romance|affection|flutter|crush|love|intimacy|thân[\s_-]?mật|than[\s_-]?mat)$/i,
  ];

  const explicitNum =
    readCashbackRecordNumber(rawRel, romanceKeys) ??
    readCashbackRecordNumber(rawSnap, romanceKeys) ??
    readCashbackRecordNumber(statRec, romanceKeys);

  if (explicitNum !== null) {
    return Math.min(100, Math.max(0, Math.round(explicitNum)));
  }

  const combinedNote = `${rel.note || ''} ${snapshotRel?.statusNote || ''}`;
  const noteMatch = /(?:rung\s*động|affection|romance)[^0-9]{0,12}(\d{1,3})\s*%?/i.exec(
    combinedNote,
  );
  if (noteMatch) {
    const parsed = Number(noteMatch[1]);
    if (Number.isFinite(parsed)) {
      return Math.min(100, Math.max(0, Math.round(parsed)));
    }
  }

  const affinity = Number.isFinite(rel.affinity) ? rel.affinity : 0;
  if (affinity <= 15) return 0;

  let derived = 0;
  if (affinity <= 40) {
    derived = ((affinity - 15) / 25) * 10;
  } else if (affinity <= 70) {
    derived = 10 + ((affinity - 40) / 30) * 20;
  } else {
    derived = 30 + ((affinity - 70) / 30) * 70;
  }

  if (/(rung\s*động|đỏ\s*mặt|xao\s*xuyến|phải\s*lòng|mê\s*mẩn|thầm\s*thích)/i.test(combinedNote)) {
    derived += 8;
  }

  return Math.min(100, Math.max(0, Math.round(derived)));
}

interface TycoonCashbackStatusModalProps {
  snapshot: MvuSnapshot | null;
  profile?: Partial<TycoonCashbackProfile> | null;
  mcName: string;
  mcAvatarData?: string;
  storyDateLabel?: string;
  currentPageIndex: number;
  sourcePageIndex: number | null;
  isLiveStream?: boolean;
  onClose: () => void;
  onInjectAction?: (text: string) => void;
  onUpdateSnapshot?: (nextSnapshot: MvuSnapshot, notice?: string) => void;
  onOpenJournal?: () => void;
  journalBadgeCount?: number;
}

function TycoonCashbackStatusModal({
  snapshot,
  profile,
  mcName,
  mcAvatarData,
  storyDateLabel,
  currentPageIndex,
  sourcePageIndex,
  isLiveStream,
  onClose,
  onInjectAction,
  onUpdateSnapshot,
  onOpenJournal,
  journalBadgeCount = 0,
}: TycoonCashbackStatusModalProps) {
  const meta = useMemo(() => {
    if (snapshot?.tycoonCashback) return snapshot.tycoonCashback;
    return createDefaultTycoonCashbackMeta(profile, mcName, storyDateLabel);
  }, [snapshot?.tycoonCashback, profile, mcName, storyDateLabel]);

  const resolvedSystemType = resolveTycoonCashbackSystemType({
    rawSystemType: meta.systemType,
    profile,
  });
  const currencyMeta = useMemo(
    () =>
      resolveTycoonCashbackCurrency({
        currencyCode: meta.currencyCode,
        profile,
        city: meta.city,
      }),
    [meta.currencyCode, profile, meta.city],
  );
  const currencyCode = currencyMeta.code;
  const branch = useMemo(
    () => getTycoonCashbackBranchRules(resolvedSystemType, { currencyCode }),
    [resolvedSystemType, currencyCode],
  );

  const pageTag = isLiveStream
    ? 'Đang stream'
    : sourcePageIndex !== null && sourcePageIndex >= 0
      ? sourcePageIndex === currentPageIndex
        ? `Trang ${currentPageIndex + 1}`
        : `Đồng bộ Trang ${sourcePageIndex + 1}`
      : `Trang ${currentPageIndex + 1}`;

  const pointsNext = Math.max(
    100,
    meta.systemPointsNext || meta.systemLevel * 1000,
  );
  const levelProgressPct = Math.min(
    100,
    Math.max(0, Math.round((meta.systemPoints / pointsNext) * 100)),
  );

  const handleClaimQuestReward = (quest: MvuTycoonCashbackQuestItem) => {
    const rewardCash = parseCashbackBonusFromReward(quest);
    const rewardPoints = parseCashbackPointsFromReward(quest.reward);

    if (onUpdateSnapshot) {
      let nextPoints = (meta.systemPoints || 0) + rewardPoints;
      let nextLevel = meta.systemLevel || 1;
      let nextThreshold = Math.max(100, meta.systemPointsNext || nextLevel * 1000);
      while (nextPoints >= nextThreshold && nextLevel < 99) {
        nextPoints -= nextThreshold;
        nextLevel += 1;
        nextThreshold = nextLevel * 1000;
      }

      const nextQuests = meta.activeQuests.map((q) =>
        q.id === quest.id ? { ...q, status: 'claimed' as const } : q,
      );

      const nextMeta = {
        ...meta,
        currencyCode,
        personalCash: (meta.personalCash || 0) + rewardCash,
        systemLevel: nextLevel,
        systemPoints: nextPoints,
        systemPointsNext: nextThreshold,
        activeQuests: nextQuests,
      };
      const synced = syncTycoonCashbackSnapshotFromMeta(
        nextMeta,
        snapshot,
        mcName,
      );
      onUpdateSnapshot(synced, `Đã nhận thưởng nhiệm vụ "${quest.title}"`);
    }

    onInjectAction?.(
      `Nhận thưởng nhiệm vụ "${quest.title}" (${quest.reward}). Hãy xác nhận phát thưởng đầy đủ cho Ký chủ và cập nhật trạng thái nhiệm vụ tiếp theo đúng luật nhánh ${branch.label}.`,
    );
  };

  const { femaleRelations, maleRelations, totalRelationsCount } = useMemo(() => {
    const sourceRelations: MvuTycoonCashbackRelationItem[] =
      meta.relationships.length > 0
        ? meta.relationships
        : (snapshot?.relations || []).map((r) => ({
            name: r.name,
            role: r.kind || r.faction || r.realm || 'Nhân vật',
            affinity: typeof r.affinity === 'number' ? r.affinity : 0,
            shockLevel: r.attitude || undefined,
            note: r.statusNote || undefined,
          }));

    const snapshotRelByKey = new Map<string, MvuRelationItem>();
    for (const r of snapshot?.relations || []) {
      const k = normalizeMvuEntityKey(r.name);
      if (k && !snapshotRelByKey.has(k)) {
        snapshotRelByKey.set(k, r);
      }
    }

    const female: CashbackEnrichedRelation[] = [];
    const male: CashbackEnrichedRelation[] = [];

    for (const rel of sourceRelations) {
      const key = normalizeMvuEntityKey(rel.name);
      const snapshotRel = key ? snapshotRelByKey.get(key) || null : null;
      const statRec = findCashbackStatRelationRecord(snapshot?.statData, rel.name);
      const gender = inferCashbackRelationGender(rel, snapshotRel, statRec);
      const attitude = resolveCashbackRelationAttitude(rel, snapshotRel, statRec);
      const romancePct = resolveCashbackRomancePercent(rel, snapshotRel, statRec);
      const statNote = readCashbackRecordString(statRec, [
        /^(note|ghi[\s_-]?chú|ghi[\s_-]?chu|mô[\s_-]?tả|mo[\s_-]?ta|status[\s_-]?note|diễn[\s_-]?biến|tương[\s_-]?tác|summary)$/i,
      ]);
      const latestNote =
        (rel.note || '').trim() ||
        (snapshotRel?.statusNote || '').trim() ||
        statNote ||
        (rel.shockLevel || '').trim() ||
        'Chưa có ghi nhận tương tác gần nhất.';

      const baseRole = (rel.role || '').trim() || snapshotRel?.kind || 'Nhân vật';
      const roleLabel =
        gender === 'female' &&
        typeof rel.beautyScore === 'number' &&
        rel.beautyScore > 0
          ? `${baseRole} · Nhan sắc ${rel.beautyScore}/100`
          : baseRole;

      const entry: CashbackEnrichedRelation = {
        rel,
        gender,
        initial: getCashbackRelationInitial(rel.name),
        roleLabel,
        attitudeLabel: attitude.label,
        attitudeClass: attitude.toneClass,
        latestNote,
        affinity: Number.isFinite(rel.affinity) ? Math.round(rel.affinity) : 0,
        romancePct,
      };

      if (gender === 'female') {
        female.push(entry);
      } else {
        male.push(entry);
      }
    }

    return {
      femaleRelations: female,
      maleRelations: male,
      totalRelationsCount: female.length + male.length,
    };
  }, [meta.relationships, snapshot?.relations, snapshot?.statData]);

  const renderRelationCard = (
    item: CashbackEnrichedRelation,
    idx: number,
  ) => {
    const isFemale = item.gender === 'female';
    const affinityPct = Math.min(100, Math.max(0, item.affinity));
    const affinityLabel =
      item.affinity > 0 ? `+${item.affinity}` : `${item.affinity}`;

    return (
      <div
        key={`${item.rel.name}-${idx}`}
        className={`flex min-w-0 flex-col gap-3 rounded-2xl border bg-[#101827] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors ${
          isFemale
            ? 'border-pink-400/20 hover:border-pink-400/35'
            : 'border-sky-400/20 hover:border-sky-400/35'
        }`}
      >
        {/* Top row: Dark initial avatar + bold name + light cyan role | Attitude pill badge */}
        <div className="flex min-w-0 items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-sm font-extrabold uppercase shadow-inner ${
                isFemale
                  ? 'border-pink-400/35 bg-[#171c2e] text-pink-200'
                  : 'border-sky-400/35 bg-[#131e30] text-sky-200'
              }`}
              aria-hidden="true"
            >
              {item.initial}
            </div>

            <div className="min-w-0 flex-1">
              <div className="break-words text-sm font-bold leading-snug text-white">
                {item.rel.name}
              </div>
              <div className="mt-0.5 break-words text-[11px] font-medium leading-snug text-cyan-300/90">
                {item.roleLabel}
              </div>
            </div>
          </div>

          <span
            className={`max-w-[46%] shrink-0 rounded-full px-2.5 py-1 text-right text-[10px] font-semibold leading-tight ring-1 ring-inset break-words ${item.attitudeClass}`}
          >
            {item.attitudeLabel}
          </span>
        </div>

        {/* Middle row: Left colored vertical accent bar + latest interaction/event note */}
        <div
          className={`min-w-0 border-l-2 py-0.5 pl-2.5 text-[11px] leading-relaxed text-slate-300 break-words ${
            isFemale ? 'border-pink-400/70' : 'border-sky-400/70'
          }`}
        >
          {item.latestNote}
        </div>

        {/* Bottom row: Thiện cảm (+ Rung động for female NPCs only) */}
        <div
          className={`grid min-w-0 gap-3 border-t border-white/[0.06] pt-2.5 ${
            isFemale ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="truncate font-medium text-slate-300">
                Thiện cảm
              </span>
              <span
                className={`shrink-0 font-bold tabular-nums ${
                  item.affinity < 0 ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                {affinityLabel}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  item.affinity < 0
                    ? 'bg-rose-400'
                    : 'bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300'
                }`}
                style={{ width: `${affinityPct}%` }}
              />
            </div>
          </div>

          {isFemale && (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="truncate font-medium text-slate-300">
                  Rung động
                </span>
                <span className="shrink-0 font-bold text-pink-300 tabular-nums">
                  {item.romancePct}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-400 to-orange-400 transition-all duration-300"
                  style={{ width: `${item.romancePct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden overscroll-contain bg-black/80 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng Trạng Thái Hệ Thống Thần Hào Cẩu Huyết"
      onClick={onClose}
    >
      <div
        className="flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-[#0b111c] text-slate-100 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top System Header (sticky shrink-0, always visible on mobile) */}
        <div className="sticky top-0 z-20 shrink-0 border-b border-white/[0.08] bg-gradient-to-r from-[#11192b] via-[#131d2f] to-[#1c1710] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-400/35 bg-[#152036]">
                {mcAvatarData || snapshot?.portraitImage ? (
                  <ResolvedAvatarImage
                    src={mcAvatarData || snapshot?.portraitImage || ''}
                    keyHint={`tycoon_cashback_mvu_${mcName}`}
                    alt={mcName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Crown className="h-5 w-5 text-amber-300" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="break-words text-sm font-bold leading-snug text-white sm:text-base">
                    {mcName || snapshot?.destiny?.name || 'Ký Chủ Hệ Thống'}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-200 ring-1 ring-inset ring-amber-400/40">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>{branch.shortBadge}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/18 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35 tabular-nums">
                    <Award className="h-3 w-3 shrink-0" />
                    <span>Lv.{meta.systemLevel}</span>
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08] sm:w-32">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${levelProgressPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-amber-200/90 tabular-nums">
                    Điểm: {meta.systemPoints.toLocaleString('en-US')}/
                    {pointsNext.toLocaleString('en-US')}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-sky-300" />
                    <span className="break-words">{meta.city}</span>
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    {meta.storyDate || storyDateLabel || '2026'}
                  </span>
                  <span>·</span>
                  <span className="text-slate-300">{pageTag}</span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenJournal && (
                <button
                  type="button"
                  onClick={onOpenJournal}
                  aria-label="Mở Sổ Nhật Ký Hành Trình"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/14 px-2.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-500/24 hover:text-white"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>Nhật ký</span>
                  {journalBadgeCount > 0 && (
                    <span className="rounded bg-amber-400/25 px-1 py-0.5 text-[10px] font-bold text-amber-100 tabular-nums">
                      {journalBadgeCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng bảng Hệ Thống Thần Hào"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-slate-200 transition-colors hover:bg-white/[0.15] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Single-Column Vertical Scrollable Body */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4 [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:px-5">
          {/* 1. TÀI CHÍNH */}
          <section
            className="flex shrink-0 min-w-0 flex-col gap-2.5"
            aria-label="Tài chính"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Tài Chính</span>
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{branch.label}</span>
              </span>
            </div>

            <div className="flex min-w-0 flex-col gap-2.5">
              <div className="min-w-0 rounded-2xl border border-amber-400/25 bg-amber-950/20 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-amber-200/90">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span className="truncate">Quỹ Hệ Thống</span>
                  </span>
                  <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                    {formatCashbackCompactMoney(meta.systemFund, currencyCode)}
                  </span>
                </div>
                <div className="mt-1 break-words text-base font-extrabold tracking-tight text-amber-100 tabular-nums">
                  {formatCashbackMoney(meta.systemFund, currencyCode)}
                </div>
                <div className="mt-0.5 break-words text-[11px] text-amber-200/75">
                  Chỉ giải ngân cho nhiệm vụ hợp lệ ({branch.shortBadge})
                </div>
                {resolvedSystemType === 'daily_black_card' &&
                  typeof meta.dailySpendLimit === 'number' &&
                  meta.dailySpendLimit > 0 && (
                    <div className="mt-2 inline-flex flex-wrap items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                      <span>Hạn mức ngày:</span>
                      <span>
                        {formatCashbackCompactMoney(
                          meta.dailySpentAmount ?? 0,
                          currencyCode,
                        )}{' '}
                        /{' '}
                        {formatCashbackCompactMoney(
                          meta.dailySpendLimit,
                          currencyCode,
                        )}
                      </span>
                    </div>
                  )}
              </div>

              <div className="min-w-0 rounded-2xl border border-emerald-400/25 bg-emerald-950/20 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-emerald-200/90">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span className="truncate">Tiền Mặt Cá Nhân</span>
                  </span>
                  <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                    {formatCashbackCompactMoney(meta.personalCash, currencyCode)}
                  </span>
                </div>
                <div className="mt-1 break-words text-base font-extrabold tracking-tight text-white tabular-nums">
                  {formatCashbackMoney(meta.personalCash, currencyCode)}
                </div>
                <div className="mt-0.5 break-words text-[11px] text-emerald-200/75">
                  Thưởng &amp; hoàn tiền được tiêu tự do
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-sky-400/25 bg-sky-950/20 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-sky-200/90">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span className="truncate">Tổng Tài Sản</span>
                  </span>
                  <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 tabular-nums">
                    {meta.assets.length} món
                  </span>
                </div>
                <div className="mt-1 break-words text-base font-extrabold tracking-tight text-sky-100 tabular-nums">
                  {formatCashbackMoney(meta.totalAssetsValue, currencyCode)}
                </div>
                <div className="mt-0.5 break-words text-[11px] text-sky-200/75">
                  Nhà, siêu xe, đồ hiệu &amp; cổ phần đang sở hữu
                </div>
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#121a2b] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-300 break-words">
              <span className="font-semibold text-amber-200">
                Quy tắc giải ngân:{' '}
              </span>
              <span>{meta.systemRuleSummary || branch.validSpendRule}</span>
            </div>
          </section>

          {/* 2. NHIỆM VỤ TIÊU TIỀN HIỆN TẠI */}
          <section
            className="flex shrink-0 min-w-0 flex-col gap-2.5"
            aria-label="Nhiệm vụ tiêu tiền hiện tại"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                <Target className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Nhiệm Vụ Tiêu Tiền Hiện Tại</span>
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {meta.activeQuests.length} nhiệm vụ
              </span>
            </div>

            {meta.activeQuests.length > 0 ? (
              <div className="flex min-w-0 flex-col gap-2.5">
                {(() => {
                  const dedupedQuests: typeof meta.activeQuests = [];
                  const seenIds = new Set<string>();
                  for (let i = meta.activeQuests.length - 1; i >= 0; i -= 1) {
                    const q = meta.activeQuests[i];
                    const key = (q.id || q.title || '')
                      .trim()
                      .toLowerCase();
                    if (key && seenIds.has(key)) continue;
                    if (key) seenIds.add(key);
                    dedupedQuests.unshift(q);
                  }
                  return dedupedQuests;
                })().map((quest, qIdx) => {
                  const pct = Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(
                        (quest.spentAmount / Math.max(1, quest.targetAmount)) *
                          100,
                      ),
                    ),
                  );
                  const isReadyToClaim =
                    quest.status === 'completed' ||
                    (quest.status === 'active' &&
                      quest.spentAmount >= quest.targetAmount);
                  const isClaimed = quest.status === 'claimed';
                  const isFailed = quest.status === 'failed';

                  return (
                    <div
                      key={`${quest.id || quest.title}-${qIdx}`}
                      className={`flex min-w-0 flex-col gap-2.5 rounded-2xl border p-3.5 ${
                        isReadyToClaim
                          ? 'border-emerald-400/40 bg-emerald-950/20'
                          : isClaimed
                            ? 'border-white/[0.07] bg-[#101725]/80 opacity-85'
                            : isFailed
                              ? 'border-rose-400/25 bg-rose-950/15'
                              : 'border-amber-400/25 bg-[#121b2d]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-sm font-bold text-white">
                              {quest.title}
                            </span>
                            {quest.cashbackMultiplier &&
                              quest.cashbackMultiplier > 1 && (
                                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                                  Hoàn x{quest.cashbackMultiplier}
                                </span>
                              )}
                          </div>
                          {quest.deadline && (
                            <div className="mt-0.5 text-[11px] text-slate-400 break-words">
                              Thời hạn: {quest.deadline}
                            </div>
                          )}
                        </div>

                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                            isReadyToClaim
                              ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/45'
                              : isClaimed
                                ? 'bg-slate-500/15 text-slate-300 ring-white/15'
                                : isFailed
                                  ? 'bg-rose-500/20 text-rose-200 ring-rose-400/40'
                                  : 'bg-sky-500/18 text-sky-200 ring-sky-400/35'
                          }`}
                        >
                          {isReadyToClaim
                            ? 'Đủ điều kiện nhận'
                            : isClaimed
                              ? 'Đã nhận thưởng'
                              : isFailed
                                ? 'Hết hạn'
                                : 'Đang chạy'}
                        </span>
                      </div>

                      <div className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-300">
                            Tiến độ đã tiêu / Hạn mức
                          </span>
                          <span className="font-bold text-white tabular-nums">
                            {formatCashbackMoney(quest.spentAmount, currencyCode)}{' '}
                            /{' '}
                            {formatCashbackMoney(
                              quest.targetAmount,
                              currencyCode,
                            )}{' '}
                            ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isReadyToClaim || isClaimed
                                ? 'bg-emerald-400'
                                : isFailed
                                  ? 'bg-rose-400'
                                  : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-white/[0.06] bg-[#0b121f] px-3 py-2 text-[11px] leading-relaxed">
                        <div className="flex min-w-0 items-start gap-1.5 text-slate-300">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <div className="min-w-0 break-words">
                            <span className="font-semibold text-amber-200">
                              Điều kiện hợp lệ:{' '}
                            </span>
                            <span>{quest.validCondition}</span>
                          </div>
                        </div>
                        <div className="flex min-w-0 items-start gap-1.5 text-slate-300">
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          <div className="min-w-0 break-words">
                            <span className="font-semibold text-emerald-200">
                              Phần thưởng:{' '}
                            </span>
                            <span>{quest.reward}</span>
                          </div>
                        </div>
                      </div>

                      {!isClaimed && !isFailed && (
                        <div className="flex flex-wrap items-center gap-2">
                          {isReadyToClaim ? (
                            <button
                              type="button"
                              onClick={() => handleClaimQuestReward(quest)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-500/25 px-3.5 text-xs font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/50 transition-colors hover:bg-emerald-500/35"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Nhận thưởng ngay</span>
                            </button>
                          ) : (
                            onInjectAction && (
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(
                                    `Dùng Quỹ Hệ Thống thực hiện nhiệm vụ "${quest.title}" đúng điều kiện hợp lệ (${quest.validCondition}).`,
                                  )
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-500/20 px-3.5 text-xs font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/40 transition-colors hover:bg-amber-500/30"
                              >
                                <Flame className="h-3.5 w-3.5 shrink-0" />
                                <span>Thực hiện nhiệm vụ này</span>
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="min-w-0 rounded-2xl border border-dashed border-amber-400/25 bg-[#101827] px-4 py-4 text-center text-xs leading-relaxed text-slate-400">
                Hiện chưa có nhiệm vụ tiêu tiền đang chạy. Trạng thái nhiệm vụ
                sẽ tự động cập nhật theo diễn biến từng lượt truyện.
              </div>
            )}
          </section>

          {/* 3. DANH SÁCH TÀI SẢN ĐANG SỞ HỮU */}
          <section
            className="flex shrink-0 min-w-0 flex-col gap-2.5"
            aria-label="Danh sách tài sản đang sở hữu"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                <Gem className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span>Danh Sách Tài Sản Đang Sở Hữu</span>
              </h3>
              <span className="text-xs font-bold text-sky-200 tabular-nums">
                Tổng: {formatCashbackMoney(meta.totalAssetsValue, currencyCode)}
              </span>
            </div>

            {meta.assets.length > 0 ? (
              <div className="flex min-w-0 flex-col gap-2">
                {meta.assets.map((asset, idx) => {
                  const catMeta = getCashbackAssetCategoryMeta(asset.category);
                  const Icon = catMeta.Icon;
                  return (
                    <div
                      key={`${asset.name}-${idx}`}
                      className="min-w-0 rounded-2xl border border-white/[0.09] bg-[#121c2e] px-3.5 py-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-2">
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${catMeta.color}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="break-words text-xs font-bold text-white">
                              {asset.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {catMeta.label}
                            </div>
                          </div>
                        </div>
                        {asset.estimatedValueRmb > 0 && (
                          <span className="shrink-0 rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-200 tabular-nums">
                            {formatCashbackCompactMoney(
                              asset.estimatedValueRmb,
                              currencyCode,
                            )}
                          </span>
                        )}
                      </div>
                      {asset.note && (
                        <div className="mt-1.5 break-words text-[11px] leading-relaxed text-slate-300">
                          {asset.note}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="min-w-0 rounded-2xl border border-dashed border-white/[0.1] bg-[#101827] px-4 py-4 text-center text-xs leading-relaxed text-slate-400">
                Chưa sở hữu nhà, xe, đồ hiệu hay cổ phần nào trong mạch truyện
                hiện tại.
              </div>
            )}
          </section>

          {/* 4. MỐI QUAN HỆ NHÂN VẬT (2 cột Nữ / Nam · Thẻ Kính Giới) */}
          <section
            className="flex shrink-0 min-w-0 flex-col gap-3"
            aria-label="Mối quan hệ nhân vật"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-200">
                <Users className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <span>Mối Quan Hệ Nhân Vật</span>
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {totalRelationsCount} người · {femaleRelations.length} nữ ·{' '}
                {maleRelations.length} nam
              </span>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              {/* Cột trái: Nhân vật nữ */}
              <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-pink-400/20 bg-pink-950/10 p-3">
                <div className="flex items-center justify-between gap-2 border-b border-pink-400/15 pb-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-pink-500/20 text-pink-300 ring-1 ring-inset ring-pink-400/35">
                      <Heart className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-xs font-bold uppercase tracking-wider text-pink-200">
                      NHÂN VẬT NỮ ({femaleRelations.length})
                    </span>
                  </div>
                </div>

                {femaleRelations.length > 0 ? (
                  <div className="flex min-w-0 flex-col gap-2.5">
                    {femaleRelations.map((item, idx) =>
                      renderRelationCard(item, idx),
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-pink-400/15 bg-[#0e1626]/70 px-3 py-4 text-center text-xs text-slate-400">
                    Chưa có nhân vật nào
                  </div>
                )}
              </div>

              {/* Cột phải: Nhân vật nam */}
              <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-sky-400/20 bg-sky-950/10 p-3">
                <div className="flex items-center justify-between gap-2 border-b border-sky-400/15 pb-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 ring-1 ring-inset ring-sky-400/35">
                      <UserRound className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-xs font-bold uppercase tracking-wider text-sky-200">
                      NHÂN VẬT NAM ({maleRelations.length})
                    </span>
                  </div>
                </div>

                {maleRelations.length > 0 ? (
                  <div className="flex min-w-0 flex-col gap-2.5">
                    {maleRelations.map((item, idx) =>
                      renderRelationCard(item, idx),
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-sky-400/15 bg-[#0e1626]/70 px-3 py-4 text-center text-xs text-slate-400">
                    Chưa có nhân vật nào
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Fixed Inside-Modal Footer */}
        <div className="z-20 flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] bg-[#090e18] px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] text-slate-400 sm:px-5">
          <span className="truncate">
            Hệ Thống Thần Hào · {pageTag}
          </span>
          {onOpenJournal && (
            <button
              type="button"
              onClick={onOpenJournal}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/22"
            >
              <BookOpen className="h-3 w-3" />
              <span>Nhật ký</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MvuPanelModal({
  open,
  onClose,
  flavor,
  mcName,
  mcAvatarData,
  sessionGallery = [],
  storyDateLabel,
  isTransmigratorHint = false,
  snapshot,
  world,
  lorebook,
  player,
  pokemonStarter,
  apocalypseSubMode,
  douluoEra,
  showbizPhone,
  portraits,
  companionNpcs,
  characterStates,
  memoryEntries,
  memoryConfig,
  memorySessionKey,
  turns,
  currentPageIndex,
  sourcePageIndex,
  isLiveStream = false,
  onInjectAction,
  onUpdateSnapshot,
  onUpdatePortrait,
  onUpdateMemory,
  memoryBackfillProgress = null,
  onStartMemoryBackfill,
  onStopMemoryBackfill,
  hasProxyForMemory = false,
  cardVars,
}: MvuPanelModalProps) {
  const [activeTab, setActiveTab] = useState<MvuTabId>('destiny');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [expandedMoveKey, setExpandedMoveKey] = useState<string | null>(null);
  const [pickingSlot, setPickingSlot] = useState<MvuEquipmentSlotKey | null>(
    null,
  );
  const [showMountPetGuide, setShowMountPetGuide] = useState<
    'mount' | 'pet' | null
  >(null);
  const [showDeceased, setShowDeceased] = useState(false);
  const [portraitPickerOpen, setPortraitPickerOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [editingPad, setEditingPad] = useState(false);
  const [padGoalDraft, setPadGoalDraft] = useState('');
  const [padNpcsDraft, setPadNpcsDraft] = useState('');
  const [padItemsDraft, setPadItemsDraft] = useState('');
  const [padPromisesDraft, setPadPromisesDraft] = useState('');
  const [padVrLayerDraft, setPadVrLayerDraft] = useState('');
  const [padIrlLayerDraft, setPadIrlLayerDraft] = useState('');
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [macroTitleDraft, setMacroTitleDraft] = useState('');
  const [macroSummaryDraft, setMacroSummaryDraft] = useState('');
  const [editingMicroId, setEditingMicroId] = useState<string | null>(null);
  const [microBulletsDraft, setMicroBulletsDraft] = useState('');
  const [journalSearchQuery, setJournalSearchQuery] = useState('');
  const [journalSectionTab, setJournalSectionTab] = useState<
    'all' | 'canon' | 'journal' | 'shards' | 'npcs'
  >('all');
  const [idbShards, setIdbShards] = useState<LongTermMemoryShard[]>([]);
  const [editingShardId, setEditingShardId] = useState<string | null>(null);
  const [shardContentDraft, setShardContentDraft] = useState('');
  const [shardLocationDraft, setShardLocationDraft] = useState('');
  const [shardNpcsDraft, setShardNpcsDraft] = useState('');
  const [shardKeywordsDraft, setShardKeywordsDraft] = useState('');
  const [shardImportanceDraft, setShardImportanceDraft] =
    useState<LongTermShardImportance>(3);
  const [editingDossierId, setEditingDossierId] = useState<string | null>(null);
  const [dossierIdentityDraft, setDossierIdentityDraft] = useState('');
  const [dossierPersonalityDraft, setDossierPersonalityDraft] = useState('');
  const [dossierRelationshipDraft, setDossierRelationshipDraft] = useState('');
  const [dossierFirstEncounterDraft, setDossierFirstEncounterDraft] =
    useState('');
  const [dossierTimelineDraft, setDossierTimelineDraft] = useState('');
  const [dossierImpressionDraft, setDossierImpressionDraft] = useState('');
  const [dossierGoalDraft, setDossierGoalDraft] = useState('');
  const [dossierResourcesDraft, setDossierResourcesDraft] = useState('');
  const [dossierLocationDraft, setDossierLocationDraft] = useState('');
  const [dossierVrDraft, setDossierVrDraft] = useState('');
  const [dossierIrlDraft, setDossierIrlDraft] = useState('');
  const [editingCanonFacts, setEditingCanonFacts] = useState(false);
  const [canonAssetsDraft, setCanonAssetsDraft] = useState('');
  const [canonStudyStatusDraft, setCanonStudyStatusDraft] = useState('');
  const [canonStudyDateDraft, setCanonStudyDateDraft] = useState('');
  const [canonAdditionalDraft, setCanonAdditionalDraft] = useState('');
  const [canonGroupsDraft, setCanonGroupsDraft] = useState<
    CanonNpcKnowledgeGroup[]
  >([]);
  const [pendingBackfillConfirm, setPendingBackfillConfirm] = useState<{
    forceOverwrite: boolean;
  } | null>(null);

  const isExtendedVrMode = useMemo(
    () => isExtendedVrMemoryWorld(world),
    [world],
  );

  const effectiveMemory = useMemo(() => {
    if (!memoryConfig) return null;
    return mergeMemoryWithExtrasCache(memoryConfig, memorySessionKey);
  }, [
    memoryConfig,
    memorySessionKey,
    open,
    journalOpen,
    memoryBackfillProgress?.batchesDone,
    memoryBackfillProgress?.running,
  ]);

  const journalSnapshot = useMemo(
    () => normalizeHierarchicalJournalState(effectiveMemory),
    [effectiveMemory],
  );
  const mergedLongTermShards = useMemo(() => {
    const stateShards = effectiveMemory?.longTermShards || [];
    return mergeLongTermShardsWithFallback(
      idbShards,
      stateShards,
      memorySessionKey || '',
    ).sort(
      (a, b) =>
        b.pageNumber - a.pageNumber ||
        (a.createdAt || 0) - (b.createdAt || 0) ||
        a.id.localeCompare(b.id),
    );
  }, [idbShards, effectiveMemory?.longTermShards, memorySessionKey]);
  const dynamicNpcDossiers = useMemo(
    () => sanitizeDynamicNpcDossierList(effectiveMemory?.npcDossiers || []),
    [effectiveMemory?.npcDossiers],
  );
  const journalBadgeCount =
    journalSnapshot.macroSummaries.length +
    journalSnapshot.microSummaries.length +
    mergedLongTermShards.length;
  const backfillPlan = useMemo(
    () =>
      computeMemoryBackfillPlan({
        totalPages: turns?.length || 0,
        memory: effectiveMemory,
        shards: mergedLongTermShards,
        batchSize: MANUAL_BACKFILL_BATCH_PAGES,
      }),
    [turns?.length, effectiveMemory, mergedLongTermShards],
  );
  const confirmBackfillSummary = useMemo(() => {
    if (!pendingBackfillConfirm) return null;
    return estimateManualBackfillPlanSummary({
      totalPages: turns?.length || 0,
      memory: effectiveMemory,
      shards: mergedLongTermShards,
      forceOverwrite: pendingBackfillConfirm.forceOverwrite,
      hasProxy: hasProxyForMemory,
      batchSize: MANUAL_BACKFILL_BATCH_PAGES,
    });
  }, [
    pendingBackfillConfirm,
    turns?.length,
    effectiveMemory,
    mergedLongTermShards,
    hasProxyForMemory,
  ]);
  const canonFacts = useMemo(
    () => sanitizeCanonFacts(effectiveMemory?.canonFacts),
    [effectiveMemory?.canonFacts],
  );

  useEffect(() => {
    if (!open || !journalOpen || !memorySessionKey) return;
    let cancelled = false;
    void getLongTermMemoriesBySession(memorySessionKey)
      .then((rows) => {
        if (!cancelled) setIdbShards(rows);
      })
      .catch(() => {
        if (!cancelled) setIdbShards([]);
      });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    journalOpen,
    memorySessionKey,
    memoryBackfillProgress?.batchesDone,
    memoryBackfillProgress?.running,
  ]);

  useEffect(() => {
    if (!open) {
      setJournalOpen(false);
      setEditingPad(false);
      setEditingCanonFacts(false);
      setPendingBackfillConfirm(null);
      setEditingMacroId(null);
      setEditingMicroId(null);
      setEditingShardId(null);
      setEditingDossierId(null);
      setJournalSearchQuery('');
      setJournalSectionTab('all');
    }
  }, [open]);

  const effectivePortrait = useMemo(
    () => resolveEffectiveMvuPortrait(snapshot?.portraitImage, mcAvatarData),
    [snapshot?.portraitImage, mcAvatarData],
  );

  const handleSelectPortrait = (nextPortrait: string | null) => {
    if (onUpdatePortrait) {
      onUpdatePortrait(nextPortrait);
      return;
    }
    if (snapshot && onUpdateSnapshot) {
      onUpdateSnapshot(
        {
          ...snapshot,
          portraitImage:
            nextPortrait === null ? MVU_PORTRAIT_CLEARED_SENTINEL : nextPortrait,
        },
        nextPortrait
          ? 'Đã cập nhật ảnh chân dung nhân vật chính.'
          : 'Đã gỡ ảnh chân dung khỏi hồ sơ MVU.',
      );
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (journalOpen) {
          setJournalOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, journalOpen, onClose]);

  useEffect(() => {
    setExpandedKey(null);
    setExpandedMoveKey(null);
    setPickingSlot(null);
    setShowMountPetGuide(null);
  }, [activeTab, sourcePageIndex]);

  useEffect(() => {
    setExpandedMoveKey(null);
  }, [expandedKey]);

  const techniques = snapshot?.techniques || [];
  const inventory = snapshot?.inventory || [];
  const relations = snapshot?.relations || [];
  const objectives = snapshot?.objectives || [];
  const rumors = snapshot?.rumors || [];
  const destiny = snapshot?.destiny;
  const vitals = snapshot?.vitals;
  const equipment: MvuEquipmentLoadout = snapshot?.equipment || {};

  const livingRelations = useMemo(
    () => relations.filter((r) => !r.isDeceased),
    [relations],
  );
  const deceasedRelations = useMemo(
    () => relations.filter((r) => Boolean(r.isDeceased)),
    [relations],
  );

  const equippedCount = useMemo(
    () =>
      MVU_EQUIPMENT_SLOT_KEYS.filter((k) => Boolean(equipment[k]?.name)).length,
    [equipment],
  );

  const meta = getMvuFlavorMeta(flavor);
  const theme = useMemo(() => getGenreTheme(flavor), [flavor]);
  const isXianxia = flavor === 'xianxia';
  const isWuxia = flavor === 'wuxia';
  const isOnePiece = flavor === 'one_piece';
  const showRumorsTab = flavor === 'wuxia' || flavor === 'xianxia';
  const showLeaderboardTab = flavor === 'wuxia';
  const showMapTab = flavor === 'wuxia';

  useEffect(() => {
    if (!showRumorsTab && activeTab === 'rumors') {
      setActiveTab('destiny');
    }
    if (!showLeaderboardTab && activeTab === 'leaderboard') {
      setActiveTab('destiny');
    }
    if (!showMapTab && activeTab === 'map') {
      setActiveTab('destiny');
    }
  }, [showRumorsTab, showLeaderboardTab, showMapTab, activeTab]);

  // Auto-reconcile Jianghu Internal Art realm & deduplicate fragment/manual bundles when MVU opens (Wuxia/Xianxia/OnePiece only)
  useEffect(() => {
    if (
      !open ||
      !snapshot ||
      !onUpdateSnapshot ||
      (flavor !== 'wuxia' && flavor !== 'xianxia' && flavor !== 'one_piece')
    ) {
      return;
    }
    let working = snapshot;
    let changed = false;

    if (flavor === 'wuxia' || flavor === 'xianxia') {
      const realmSynced = reconcileMvuSnapshotJianghuRealm(working);
      if (realmSynced.changed && realmSynced.snapshot) {
        working = realmSynced.snapshot;
        changed = true;
      }
    }

    if (flavor === 'wuxia' || activeTab === 'inventory') {
      const cleaned = sanitizeMvuSnapshotInventory(working);
      if (cleaned.changed) {
        working = cleaned.snapshot;
        changed = true;
      }
    }

    if (flavor === 'wuxia') {
      const pvcSynced = reconcileMvuSnapshotWuxiaPvc(working);
      if (pvcSynced.changed && pvcSynced.snapshot) {
        working = pvcSynced.snapshot;
        changed = true;
      }
    }

    if (changed) {
      onUpdateSnapshot(working);
    }
  }, [open, activeTab, snapshot, onUpdateSnapshot, flavor]);

  const accentText = theme.accentText;
  const accentSoftBg = theme.accentSoftBg;
  const accentBarBg = theme.accentBarBg;
  const primaryActionBtnClass = theme.primaryActionBtn;

  const HeaderIcon = isOnePiece ? Anchor : ScrollText;

  const tabs = useMemo(() => {
    const isModernLife = flavor === 'modern_life';
    const isWesternFantasy = flavor === 'western_fantasy';
    const base = [
      {
        id: 'destiny' as MvuTabId,
        label: isModernLife
          ? 'Hồ Sơ'
          : isWesternFantasy
            ? 'Nhân Vật'
            : 'Mệnh Cách',
        icon: UserRound,
        count: null as number | null,
      },
      {
        id: 'techniques' as MvuTabId,
        label: isModernLife
          ? 'Kỹ Năng'
          : isWesternFantasy
            ? 'Ma Pháp & Kỹ Năng'
            : 'Công Pháp',
        icon: Swords,
        count: techniques.length,
      },
      {
        id: 'inventory' as MvuTabId,
        label: isModernLife
          ? 'Tài Sản & Đồ'
          : isWesternFantasy
            ? 'Tài Sản & Trang Bị'
            : 'Hành Trang',
        icon: Backpack,
        count: inventory.length + equippedCount,
      },
      {
        id: 'relations' as MvuTabId,
        label: isModernLife || isWesternFantasy ? 'Quan Hệ' : 'Nhân Mạch',
        icon: Users,
        count: livingRelations.length,
      },
    ];
    if (showRumorsTab) {
      base.push({
        id: 'rumors' as MvuTabId,
        label: 'Tin Đồn',
        icon: Megaphone,
        count: rumors.length,
      });
    }
    if (showLeaderboardTab) {
      base.push({
        id: 'leaderboard' as MvuTabId,
        label: 'Bảng Vàng',
        icon: Trophy,
        count: null,
      });
    }
    if (showMapTab) {
      base.push({
        id: 'map' as MvuTabId,
        label: 'Bản Đồ',
        icon: MapIcon,
        count: null,
      });
    }
    return base;
  }, [
    flavor,
    techniques.length,
    inventory.length,
    equippedCount,
    livingRelations.length,
    rumors.length,
    showRumorsTab,
    showLeaderboardTab,
    showMapTab,
  ]);

  if (!open) return null;

  const commitJournalMemoryPatch = (
    patcher: (
      curr: ReturnType<typeof normalizeHierarchicalJournalState>,
    ) => Partial<{
      workingScratchpad: WorkingScratchpadState;
      workingScratchpadByPage: Record<number, WorkingScratchpadState>;
      microSummaries: MicroJournalEntry[];
      macroSummaries: MacroJournalEntry[];
      journalLastSummarizedPage: number;
    }>,
  ) => {
    if (!onUpdateMemory || !effectiveMemory) return;
    const baseMerged = mergeMemoryWithExtrasCache(
      effectiveMemory,
      memorySessionKey,
    );
    const currNorm = normalizeHierarchicalJournalState(baseMerged);
    const patch = patcher(currNorm);
    const nextNorm = normalizeHierarchicalJournalState({
      ...currNorm,
      ...patch,
    });
    onUpdateMemory((prev) => ({
      ...prev,
      workingScratchpad: nextNorm.workingScratchpad,
      workingScratchpadByPage: nextNorm.workingScratchpadByPage,
      microSummaries: nextNorm.microSummaries,
      macroSummaries: nextNorm.macroSummaries,
      journalLastSummarizedPage: nextNorm.journalLastSummarizedPage,
    }));
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        {
          workingScratchpad: nextNorm.workingScratchpad,
          workingScratchpadByPage: nextNorm.workingScratchpadByPage,
          microSummaries: nextNorm.microSummaries,
          macroSummaries: nextNorm.macroSummaries,
          journalLastSummarizedPage: nextNorm.journalLastSummarizedPage,
        },
        { replaceJournal: true },
      );
    }
  };

  const startEditScratchpad = () => {
    const pad = journalSnapshot.workingScratchpad;
    setPadGoalDraft(pad.immediateGoal || '');
    setPadNpcsDraft((pad.presentNpcs || []).join(', '));
    setPadItemsDraft((pad.activeItems || []).join('\n'));
    setPadPromisesDraft((pad.activePromises || []).join('\n'));
    setPadVrLayerDraft(pad.vrLayer || '');
    setPadIrlLayerDraft(pad.irlLayer || '');
    setEditingPad(true);
  };

  const handleSaveScratchpad = () => {
    const prevPad = journalSnapshot.workingScratchpad;
    const turnNum = prevPad.lastTurnNumber || (turns ? turns.length : 0);
    const shouldEditDualLayers =
      isExtendedVrMode || Boolean(prevPad.vrLayer || prevPad.irlLayer);
    const nextPad = sanitizeWorkingScratchpad({
      mcLocationAndStatus: prevPad.mcLocationAndStatus,
      vrLayer: shouldEditDualLayers
        ? padVrLayerDraft.trim() || undefined
        : prevPad.vrLayer,
      irlLayer: shouldEditDualLayers
        ? padIrlLayerDraft.trim() || undefined
        : prevPad.irlLayer,
      immediateGoal: padGoalDraft.trim(),
      presentNpcs: padNpcsDraft
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      activeItems: padItemsDraft
        .split('\n')
        .map((s) => s.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean),
      activePromises: padPromisesDraft
        .split('\n')
        .map((s) => s.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean),
      lastTurnNumber: turnNum,
      updatedAt: Date.now(),
    });
    commitJournalMemoryPatch((curr) => ({
      workingScratchpad: nextPad,
      workingScratchpadByPage:
        turnNum > 0
          ? { ...curr.workingScratchpadByPage, [turnNum]: nextPad }
          : curr.workingScratchpadByPage,
    }));
    setEditingPad(false);
  };

  const handleStartEditMacro = (macro: MacroJournalEntry) => {
    setEditingMacroId(macro.id);
    setMacroTitleDraft(macro.title);
    setMacroSummaryDraft(macro.summary);
  };

  const handleSaveMacro = (macroId: string) => {
    commitJournalMemoryPatch((curr) => ({
      macroSummaries: sanitizeMacroJournalList(
        curr.macroSummaries.map((m) =>
          m.id === macroId
            ? {
                ...m,
                title: macroTitleDraft.trim() || m.title,
                summary: macroSummaryDraft.trim() || m.summary,
              }
            : m,
        ),
      ),
    }));
    setEditingMacroId(null);
  };

  const handleDeleteMacro = (macroId: string) => {
    commitJournalMemoryPatch((curr) => {
      const nextMacros = sanitizeMacroJournalList(
        curr.macroSummaries.filter((m) => m.id !== macroId),
      );
      return {
        macroSummaries: nextMacros,
        journalLastSummarizedPage: computeJournalLastSummarizedPage(
          nextMacros,
          curr.microSummaries,
        ),
      };
    });
    if (editingMacroId === macroId) setEditingMacroId(null);
  };

  const handleStartEditMicro = (micro: MicroJournalEntry) => {
    setEditingMicroId(micro.id);
    setMicroBulletsDraft(micro.bullets.join('\n'));
  };

  const handleSaveMicro = (microId: string) => {
    const nextBullets = microBulletsDraft
      .split('\n')
      .map((s) => s.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, isExtendedVrMode ? 8 : 6);
    if (nextBullets.length === 0) return;
    commitJournalMemoryPatch((curr) => ({
      microSummaries: sanitizeMicroJournalList(
        curr.microSummaries.map((mi) =>
          mi.id === microId ? { ...mi, bullets: nextBullets } : mi,
        ),
      ),
    }));
    setEditingMicroId(null);
  };

  const handleDeleteMicro = (microId: string) => {
    commitJournalMemoryPatch((curr) => {
      const nextMicros = sanitizeMicroJournalList(
        curr.microSummaries.filter((mi) => mi.id !== microId),
      );
      return {
        microSummaries: nextMicros,
        journalLastSummarizedPage: computeJournalLastSummarizedPage(
          curr.macroSummaries,
          nextMicros,
        ),
      };
    });
    if (editingMicroId === microId) setEditingMicroId(null);
  };

  const handleStartEditShard = (shard: LongTermMemoryShard) => {
    setEditingShardId(shard.id);
    setShardContentDraft(shard.content);
    setShardLocationDraft(shard.location || '');
    setShardNpcsDraft((shard.npcs || []).join(', '));
    setShardKeywordsDraft((shard.keywords || []).join(', '));
    setShardImportanceDraft(shard.importance || 3);
  };

  const handleSaveShard = (shard: LongTermMemoryShard) => {
    const updated = sanitizeLongTermMemoryShard(
      {
        ...shard,
        content: shardContentDraft.trim() || shard.content,
        location: shardLocationDraft.trim() || undefined,
        npcs: shardNpcsDraft
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        keywords: shardKeywordsDraft
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        importance: shardImportanceDraft,
        updatedAt: Date.now(),
      },
      memorySessionKey || shard.sessionId,
    );
    if (!updated) return;
    void upsertLongTermMemoryShards([updated]);
    const nextList = mergedLongTermShards.map((item) =>
      item.id === updated.id ? updated : item,
    );
    setIdbShards(nextList);
    const compactList = stripVectorsFromLongTermShards(nextList);
    if (onUpdateMemory) {
      onUpdateMemory((prev) => ({ ...prev, longTermShards: compactList }));
    }
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        { longTermShards: compactList },
        { replaceJournal: true },
      );
    }
    setEditingShardId(null);
  };

  const handleDeleteShard = (shardId: string) => {
    void deleteLongTermMemoryShardById(shardId);
    const nextList = mergedLongTermShards.filter((s) => s.id !== shardId);
    setIdbShards(nextList);
    const compactList = stripVectorsFromLongTermShards(nextList);
    if (onUpdateMemory) {
      onUpdateMemory((prev) => ({ ...prev, longTermShards: compactList }));
    }
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        { longTermShards: compactList },
        { replaceJournal: true },
      );
    }
    if (editingShardId === shardId) setEditingShardId(null);
  };

  const handleStartEditCanonFacts = () => {
    const base = canonFacts || createEmptyCanonFacts();
    setCanonAssetsDraft(base.assetsAndResidence || '');
    setCanonStudyStatusDraft(base.studyWorkStatus || '');
    setCanonStudyDateDraft(base.studyWorkSinceDate || '');
    setCanonAdditionalDraft(base.additionalFacts || '');
    setCanonGroupsDraft(
      (base.npcKnowledgeGroups || []).map((g) => ({ ...g })),
    );
    setEditingCanonFacts(true);
  };

  const handleSaveCanonFacts = () => {
    const nextCanon: CanonFactsState = sanitizeCanonFacts({
      ...(canonFacts || createEmptyCanonFacts()),
      assetsAndResidence: canonAssetsDraft,
      studyWorkStatus: canonStudyStatusDraft,
      studyWorkSinceDate: canonStudyDateDraft,
      studyWorkSincePage:
        canonFacts?.studyWorkSincePage ||
        Math.max(1, (currentPageIndex ?? 0) + 1),
      additionalFacts: canonAdditionalDraft,
      npcKnowledgeGroups: canonGroupsDraft,
      lastUpdatedTurn: Math.max(
        canonFacts?.lastUpdatedTurn || 0,
        (currentPageIndex ?? 0) + 1,
      ),
      updatedAt: Date.now(),
    });
    if (onUpdateMemory) {
      onUpdateMemory((prev) => ({ ...prev, canonFacts: nextCanon }));
    }
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        { canonFacts: nextCanon },
        { replaceJournal: false },
      );
    }
    setEditingCanonFacts(false);
  };

  const handleStartEditDossier = (dossier: DynamicNpcDossier) => {
    setEditingDossierId(dossier.id);
    setDossierIdentityDraft(dossier.identity || '');
    setDossierPersonalityDraft(dossier.personality || '');
    setDossierRelationshipDraft(dossier.relationship || '');
    setDossierFirstEncounterDraft(dossier.firstEncounter || '');
    setDossierTimelineDraft(
      (dossier.chronologicalTimeline || []).join('\n'),
    );
    setDossierImpressionDraft(dossier.latestImpression || '');
    setDossierGoalDraft(dossier.activeGoalOrSecret || '');
    setDossierResourcesDraft(dossier.resources || '');
    setDossierLocationDraft(dossier.location || '');
    setDossierVrDraft(dossier.vrIdentityAndLocation || '');
    setDossierIrlDraft(dossier.irlIdentityAndLocation || '');
  };

  const handleSaveDossier = (dossierId: string) => {
    const cleanResources = dossierResourcesDraft.trim();
    const cleanLocation = dossierLocationDraft.trim();
    const cleanVr = dossierVrDraft.trim();
    const cleanIrl = dossierIrlDraft.trim();
    const cleanTimeline = dossierTimelineDraft
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const nextDossiers = sanitizeDynamicNpcDossierList(
      dynamicNpcDossiers.map((d) =>
        d.id === dossierId
          ? {
              ...d,
              identity: dossierIdentityDraft.trim() || undefined,
              personality: dossierPersonalityDraft.trim() || undefined,
              relationship: dossierRelationshipDraft.trim() || undefined,
              firstEncounter: dossierFirstEncounterDraft.trim() || undefined,
              chronologicalTimeline:
                cleanTimeline.length > 0 ? cleanTimeline : undefined,
              latestImpression: dossierImpressionDraft.trim(),
              activeGoalOrSecret: dossierGoalDraft.trim(),
              resources: cleanResources || undefined,
              location: cleanLocation || undefined,
              vrIdentityAndLocation:
                isExtendedVrMode || d.vrIdentityAndLocation || cleanVr
                  ? cleanVr || undefined
                  : d.vrIdentityAndLocation,
              irlIdentityAndLocation:
                isExtendedVrMode || d.irlIdentityAndLocation || cleanIrl
                  ? cleanIrl || undefined
                  : d.irlIdentityAndLocation,
              updatedAt: Date.now(),
            }
          : d,
      ),
    );
    if (onUpdateMemory) {
      onUpdateMemory((prev) => ({ ...prev, npcDossiers: nextDossiers }));
    }
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        { npcDossiers: nextDossiers },
        { replaceJournal: true },
      );
    }
    setEditingDossierId(null);
  };

  const handleDeleteDossier = (dossierId: string) => {
    const nextDossiers = dynamicNpcDossiers.filter((d) => d.id !== dossierId);
    if (onUpdateMemory) {
      onUpdateMemory((prev) => ({ ...prev, npcDossiers: nextDossiers }));
    }
    if (memorySessionKey) {
      writeMemoryExtrasCache(
        memorySessionKey,
        { npcDossiers: nextDossiers },
        { replaceJournal: true },
      );
    }
    if (editingDossierId === dossierId) setEditingDossierId(null);
  };

  if (journalOpen) {
    const pad = journalSnapshot.workingScratchpad;
    const padHasData = hasWorkingScratchpadContent(pad);
    const canEdit = Boolean(onUpdateMemory && effectiveMemory);
    const normSearch = normalizeMemoryTextKey(journalSearchQuery);
    const matchesSearch = (...parts: Array<string | number | undefined>) => {
      if (!normSearch) return true;
      const hay = normalizeMemoryTextKey(parts.filter(Boolean).join(' '));
      return hay.includes(normSearch);
    };
    const filteredMacros = journalSnapshot.macroSummaries.filter((m) =>
      matchesSearch(m.title, m.summary, m.chapterIndex, m.fromPage, m.toPage),
    );
    const filteredMicros = journalSnapshot.microSummaries.filter((mi) =>
      matchesSearch(mi.fromPage, mi.toPage, ...mi.bullets),
    );
    const filteredShards = mergedLongTermShards.filter((s) =>
      matchesSearch(
        `trang ${s.pageNumber}`,
        `tr ${s.pageNumber}`,
        s.content,
        s.location,
        ...(s.npcs || []),
        ...(s.keywords || []),
      ),
    );
    const filteredDossiers = dynamicNpcDossiers.filter((d) =>
      matchesSearch(
        d.name,
        d.identity,
        d.personality,
        d.relationship,
        d.firstEncounter,
        ...(d.chronologicalTimeline || []),
        d.keyEvents,
        d.location,
        d.vrIdentityAndLocation,
        d.irlIdentityAndLocation,
        d.latestImpression,
        d.activeGoalOrSecret,
        d.resources,
        `trang ${d.lastSeenPage}`,
      ),
    );
    const showDualVrIrlLayers =
      isExtendedVrMode || Boolean(pad.vrLayer || pad.irlLayer);
    const showCanonSection =
      journalSectionTab === 'all' || journalSectionTab === 'canon';
    const showJournalSections =
      journalSectionTab === 'all' || journalSectionTab === 'journal';
    const showShardsSection =
      journalSectionTab === 'all' || journalSectionTab === 'shards';
    const showNpcsSection =
      journalSectionTab === 'all' || journalSectionTab === 'npcs';
    const studyElapsedInfo = computeElapsedDaysFromDateLabel(
      canonFacts.studyWorkSinceDate,
      effectiveMemory?.storyClock,
      canonFacts.studyWorkSincePage,
      (currentPageIndex ?? 0) + 1,
    );

    return createPortal(
      <div
        className="fixed inset-0 z-[10005] flex flex-col items-center justify-center overflow-hidden overscroll-contain bg-black/82 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        role="dialog"
        aria-modal="true"
        aria-label="Sổ Nhật Ký Hành Trình và Kho Ký Ức"
        onClick={() => setJournalOpen(false)}
      >
        <div
          className="flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0d111a] text-slate-100 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#121826] px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setJournalOpen(false)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại MVU</span>
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="truncate text-sm font-bold text-white">
                    Sổ Nhật Ký &amp; Kho Ký Ức
                  </h2>
                  {isExtendedVrMode && (
                    <span
                      title="Chế độ trí nhớ chuyên sâu x2 đang bật cho thế giới VRMMO: tách 4–6 mảnh ký ức/trang, truy xuất Hybrid RAG gấp đôi và tách riêng 2 tầng VR / IRL"
                      className="inline-flex shrink-0 items-center rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-tight text-cyan-200"
                    >
                      {EXTENDED_VR_MEMORY_BADGE_LABEL}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-amber-300/90 tabular-nums">
                  {journalSnapshot.macroSummaries.length} Chương ·{' '}
                  {mergedLongTermShards.length} Ký ức ·{' '}
                  {dynamicNpcDossiers.length} NPC
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {memoryBackfillProgress?.running ? (
                <button
                  type="button"
                  onClick={() => onStopMemoryBackfill?.()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Dừng</span>
                </button>
              ) : (turns?.length || 0) > 1 && onStartMemoryBackfill ? (
                <div className="flex items-center gap-1.5">
                  {backfillPlan.hasPending ? (
                    <>
                      <button
                        type="button"
                        disabled={isLiveStream}
                        onClick={() =>
                          setPendingBackfillConfirm({ forceOverwrite: false })
                        }
                        title="Trích xuất nhật ký, ký ức dài hạn và hồ sơ NPC cho các trang chưa đồng bộ (gộp 10 trang/lô)"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Đồng bộ trang cũ</span>
                        <span className="sm:hidden">Đồng bộ</span>
                      </button>
                      {(mergedLongTermShards.length > 0 ||
                        dynamicNpcDossiers.length > 0 ||
                        journalSnapshot.microSummaries.length > 0 ||
                        journalSnapshot.macroSummaries.length > 0) && (
                        <button
                          type="button"
                          disabled={isLiveStream}
                          onClick={() =>
                            setPendingBackfillConfirm({ forceOverwrite: true })
                          }
                          title="Ghi đè và tái trích xuất lại toàn bộ ký ức theo lô 10 trang/lượt gọi"
                          className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-2 py-1.5 text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/22 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <span className="hidden sm:inline">Đồng bộ lại</span>
                          <span className="sm:hidden">Ghi đè</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isLiveStream}
                      onClick={() =>
                        setPendingBackfillConfirm({ forceOverwrite: true })
                      }
                      title="Ghi đè và tái trích xuất lại toàn bộ ký ức theo lô 10 trang/lượt gọi"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Đồng bộ lại</span>
                      <span className="sm:hidden">Đồng bộ lại</span>
                    </button>
                  )}
                </div>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng bảng MVU"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          {memoryBackfillProgress?.running && (
            <div className="border-b border-amber-400/20 bg-amber-500/[0.08] px-4 py-2 sm:px-5">
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="flex min-w-0 items-center gap-1.5 truncate font-medium text-amber-200">
                  <RefreshCw className="h-3 w-3 shrink-0 animate-spin text-amber-300" />
                  <span className="truncate">
                    {memoryBackfillProgress.phaseLabel ||
                      `Đang đồng bộ Tr. ${memoryBackfillProgress.currentFromPage}–${memoryBackfillProgress.currentToPage} / ${memoryBackfillProgress.totalStoryPages}...`}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-amber-300 tabular-nums">
                  {memoryBackfillProgress.totalBatches > 0
                    ? `${Math.min(memoryBackfillProgress.batchesDone, memoryBackfillProgress.totalBatches)}/${memoryBackfillProgress.totalBatches} lô`
                    : `${Math.min(
                        100,
                        Math.round(
                          (memoryBackfillProgress.processedPages /
                            Math.max(1, memoryBackfillProgress.totalTargetPages)) *
                            100,
                        ),
                      )}%`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{
                    width: `${Math.max(
                      6,
                      Math.min(
                        100,
                        Math.round(
                          (memoryBackfillProgress.processedPages /
                            Math.max(1, memoryBackfillProgress.totalTargetPages)) *
                            100,
                        ),
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Search & Section Filter Bar */}
          <div className="border-b border-white/8 bg-[#0f1522] px-4 py-2.5 sm:px-5 space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={journalSearchQuery}
                onChange={(e) => setJournalSearchQuery(e.target.value)}
                placeholder="Tìm ký ức, số trang, địa điểm, từ khóa, tên NPC..."
                className="w-full rounded-xl border border-white/12 bg-black/40 py-1.5 pr-3 pl-8.5 text-xs text-white placeholder-slate-500 focus:border-amber-400/50 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  {
                    id: 'canon',
                    label: `Sự thật cốt lõi (${canonFacts.npcKnowledgeGroups.length})`,
                  },
                  {
                    id: 'journal',
                    label: `Nhật ký (${journalSnapshot.macroSummaries.length + journalSnapshot.microSummaries.length})`,
                  },
                  {
                    id: 'shards',
                    label: `Kho Ký ức (${mergedLongTermShards.length})`,
                  },
                  {
                    id: 'npcs',
                    label: `Hồ sơ NPC (${dynamicNpcDossiers.length})`,
                  },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setJournalSectionTab(tabItem.id)}
                  className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    journalSectionTab === tabItem.id
                      ? 'border-amber-400/50 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          {pendingBackfillConfirm && confirmBackfillSummary && (
            <div className="border-b border-cyan-400/25 bg-[#111929] px-4 py-3 sm:px-5">
              <div className="rounded-2xl border border-cyan-400/35 bg-cyan-950/25 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-200">
                      {pendingBackfillConfirm.forceOverwrite
                        ? 'Xác nhận Đồng bộ lại toàn bộ ký ức'
                        : 'Xác nhận Đồng bộ các trang cũ'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                      Hệ thống sẽ lọc sạch thẻ giao diện (
                      <code className="text-amber-200">&lt;lk_*&gt;</code>,{' '}
                      <code className="text-amber-200">&lt;UpdateVariable&gt;</code>,{' '}
                      <code className="text-amber-200">&lt;thinking&gt;</code>) và
                      gom lô{' '}
                      <strong className="text-white">
                        {confirmBackfillSummary.batchSize} trang / 1 lượt gọi API
                      </strong>{' '}
                      để trích xuất Nhật ký, Ký ức dài hạn, Hồ sơ NPC &amp; Sự thật
                      cốt lõi.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/35 p-2.5 text-[11px] sm:grid-cols-3">
                  <div>
                    <div className="text-slate-400">Số trang xử lý</div>
                    <div className="font-bold text-white tabular-nums">
                      {confirmBackfillSummary.targetPagesCount} /{' '}
                      {turns?.length || 0} trang
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Kích thước lô gộp</div>
                    <div className="font-bold text-cyan-200 tabular-nums">
                      {confirmBackfillSummary.batchSize} trang / lô
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-slate-400">Dự kiến lượt gọi API</div>
                    <div className="font-bold text-amber-200 tabular-nums">
                      {hasProxyForMemory
                        ? `${confirmBackfillSummary.estimatedTotalRequests} request (${confirmBackfillSummary.batchRequestCount} lô${confirmBackfillSummary.scratchpadRequestCount > 0 ? ' + 1 Nháp' : ''})`
                        : '0 request (Chế độ cục bộ)'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingBackfillConfirm(null)}
                    className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.09]"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const opts = pendingBackfillConfirm;
                      setPendingBackfillConfirm(null);
                      onStartMemoryBackfill?.({
                        forceOverwrite: opts.forceOverwrite,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>
                      {hasProxyForMemory
                        ? `Chạy ngay (${confirmBackfillSummary.estimatedTotalRequests} request)`
                        : 'Chạy đồng bộ cục bộ'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:px-5">
            {showCanonSection && (
              <section className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-950/25 via-[#131a29] to-indigo-950/20 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>Sự Thật Cốt Lõi &amp; Dòng Thời Gian (Ghim Đầu Ngữ Cảnh)</span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Luôn ghim cố định ở đầu Prompt mọi lượt chơi · Không bao giờ bị
                      Sliding Window cắt bỏ
                    </p>
                  </div>
                  {canEdit && !editingCanonFacts && (
                    <button
                      type="button"
                      onClick={handleStartEditCanonFacts}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Chỉnh sửa</span>
                    </button>
                  )}
                </div>

                {editingCanonFacts ? (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                        1. Tài sản &amp; Nơi ở thực tế của nhân vật chính
                      </label>
                      <textarea
                        rows={2}
                        value={canonAssetsDraft}
                        onChange={(e) => setCanonAssetsDraft(e.target.value)}
                        placeholder="VD: Sở hữu căn hộ cao cấp Riverside P1208 và xe Mercedes (giấu kín ngoài mặt, đang lấy vỏ bọc ở trọ bình dân)..."
                        className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                          2. Trạng thái học tập / công việc hiện tại
                        </label>
                        <input
                          type="text"
                          value={canonStudyStatusDraft}
                          onChange={(e) =>
                            setCanonStudyStatusDraft(e.target.value)
                          }
                          placeholder="VD: Đã làm thủ tục bảo lưu đại học 1 năm"
                          className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                          Mốc ngày/thời gian chính xác bắt đầu
                        </label>
                        <input
                          type="text"
                          value={canonStudyDateDraft}
                          onChange={(e) => setCanonStudyDateDraft(e.target.value)}
                          placeholder="VD: 15/09/2026 (để tự đếm số ngày trôi qua)"
                          className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-amber-200">
                          3. Mức độ hiểu biết &amp; vỏ bọc theo từng nhóm NPC
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCanonGroupsDraft((prev) => [
                              ...prev,
                              {
                                id: `ckg_${Date.now()}_${prev.length}`,
                                groupName: '',
                                knowsRealTruth: false,
                                visitedRealHome: false,
                                knownFacts: '',
                                coverStory: '',
                              },
                            ])
                          }
                          className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                        >
                          + Thêm nhóm NPC
                        </button>
                      </div>
                      {canonGroupsDraft.length === 0 ? (
                        <p className="text-[11px] text-slate-400">
                          Chưa có nhóm NPC nào. Nhấn &quot;+ Thêm nhóm NPC&quot; để
                          quy định ai đã tới nhà thật hay còn tin vỏ bọc.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {canonGroupsDraft.map((grp, idx) => (
                            <div
                              key={grp.id || idx}
                              className="space-y-2 rounded-xl border border-white/10 bg-[#0d1320] p-2.5"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={grp.groupName}
                                  onChange={(e) =>
                                    setCanonGroupsDraft((prev) =>
                                      prev.map((item, j) =>
                                        j === idx
                                          ? { ...item, groupName: e.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="Tên nhóm / NPC (VD: Nhóm bạn thân, Gia đình, Bạn học...)"
                                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs text-white focus:border-amber-400/60 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCanonGroupsDraft((prev) =>
                                      prev.filter((_, j) => j !== idx),
                                    )
                                  }
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                  aria-label="Xóa nhóm NPC"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-3 text-[11px] text-slate-200">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(grp.knowsRealTruth)}
                                    onChange={(e) =>
                                      setCanonGroupsDraft((prev) =>
                                        prev.map((item, j) =>
                                          j === idx
                                            ? {
                                                ...item,
                                                knowsRealTruth: e.target.checked,
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="rounded border-white/25 bg-black/50 text-amber-400"
                                  />
                                  <span>Đã biết sự thật tài sản/thân phận</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(grp.visitedRealHome)}
                                    onChange={(e) =>
                                      setCanonGroupsDraft((prev) =>
                                        prev.map((item, j) =>
                                          j === idx
                                            ? {
                                                ...item,
                                                visitedRealHome: e.target.checked,
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    className="rounded border-white/25 bg-black/50 text-cyan-400"
                                  />
                                  <span>Đã từng tới căn hộ / nhà thật</span>
                                </label>
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={grp.knownFacts}
                                  onChange={(e) =>
                                    setCanonGroupsDraft((prev) =>
                                      prev.map((item, j) =>
                                        j === idx
                                          ? { ...item, knownFacts: e.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="Nhóm này thực sự biết gì?"
                                  className="rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs text-white focus:border-amber-400/60 focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={grp.coverStory}
                                  onChange={(e) =>
                                    setCanonGroupsDraft((prev) =>
                                      prev.map((item, j) =>
                                        j === idx
                                          ? { ...item, coverStory: e.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="Vỏ bọc MC đang dùng với nhóm này"
                                  className="rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs text-white focus:border-amber-400/60 focus:outline-none"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                        4. Sự thật cốt lõi bất biến khác
                      </label>
                      <textarea
                        rows={2}
                        value={canonAdditionalDraft}
                        onChange={(e) => setCanonAdditionalDraft(e.target.value)}
                        placeholder="Ghi chú thêm các sự thật cố định không được phép mâu thuẫn..."
                        className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCanonFacts(false)}
                        className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.09]"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCanonFacts}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Lưu sự thật cốt lõi</span>
                      </button>
                    </div>
                  </div>
                ) : hasCanonFactsContent(canonFacts) ? (
                  <div className="mt-2.5 space-y-2.5 text-xs leading-relaxed">
                    {canonFacts.assetsAndResidence && (
                      <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                        <div className="font-semibold text-amber-200">
                          Tài sản &amp; Nơi ở thực tế:
                        </div>
                        <p className="mt-0.5 whitespace-pre-line text-slate-200">
                          {canonFacts.assetsAndResidence}
                        </p>
                      </div>
                    )}
                    {(canonFacts.studyWorkStatus || canonFacts.studyWorkSinceDate) && (
                      <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                        <div className="font-semibold text-cyan-200">
                          Trạng thái học tập / công việc:
                        </div>
                        <p className="mt-0.5 text-slate-200">
                          {canonFacts.studyWorkStatus || 'Chưa ghi nhận'}
                        </p>
                        {(studyElapsedInfo.reminderLabel ||
                          canonFacts.studyWorkSinceDate) && (
                          <p className="mt-1 text-[11px] font-medium text-amber-300">
                            {studyElapsedInfo.reminderLabel ||
                              `Mốc bắt đầu: ${canonFacts.studyWorkSinceDate}`}
                          </p>
                        )}
                      </div>
                    )}
                    {canonFacts.npcKnowledgeGroups.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-semibold text-amber-200">
                          Hiểu biết &amp; vỏ bọc theo nhóm NPC:
                        </div>
                        {canonFacts.npcKnowledgeGroups.map((g, gIdx) => (
                          <div
                            key={`${g.id}-${gIdx}`}
                            className="rounded-xl border border-white/10 bg-black/30 p-2.5"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-white">
                                {g.groupName}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                  g.knowsRealTruth
                                    ? 'bg-emerald-500/15 text-emerald-200'
                                    : 'bg-amber-500/15 text-amber-200'
                                }`}
                              >
                                {g.knowsRealTruth
                                  ? 'Đã biết sự thật'
                                  : 'Chưa biết (Tin vỏ bọc)'}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                  g.visitedRealHome
                                    ? 'bg-cyan-500/15 text-cyan-200'
                                    : 'bg-slate-500/20 text-slate-300'
                                }`}
                              >
                                {g.visitedRealHome
                                  ? 'Đã tới nhà thật'
                                  : 'Chưa tới nhà thật'}
                              </span>
                            </div>
                            {g.knownFacts && (
                              <p className="mt-1 text-[11px] text-slate-300">
                                <span className="text-slate-400">Biết gì: </span>
                                {g.knownFacts}
                              </p>
                            )}
                            {g.coverStory && (
                              <p className="mt-0.5 text-[11px] text-slate-300">
                                <span className="text-slate-400">Vỏ bọc: </span>
                                {g.coverStory}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {canonFacts.additionalFacts && (
                      <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                        <div className="font-semibold text-indigo-200">
                          Sự thật cốt lõi khác:
                        </div>
                        <p className="mt-0.5 whitespace-pre-line text-slate-200">
                          {canonFacts.additionalFacts}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-400">
                    Chưa có dữ liệu Sự Thật Cốt Lõi. Bảng này tự động cập nhật khi
                    có biến cố lớn về tài sản, học tập/công việc hoặc tiết lộ thân
                    phận — bạn cũng có thể nhấn &quot;Chỉnh sửa&quot; để ghim trực
                    tiếp.
                  </p>
                )}
              </section>
            )}

            {showJournalSections && (
              <>
            {/* Section 1: Working Scratchpad */}
            <section className="rounded-2xl border border-emerald-400/25 bg-emerald-950/15 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Nháp Hiện Trường (Working Scratchpad)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {pad.lastTurnNumber
                      ? `Đồng bộ hết Trang ${pad.lastTurnNumber} · Ghim ngay trước lượt mới`
                      : 'Tự động cập nhật sau mỗi lượt viết'}
                  </p>
                </div>
                {canEdit && !editingPad && (
                  <button
                    type="button"
                    onClick={startEditScratchpad}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/22"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Sửa</span>
                  </button>
                )}
              </div>

              {editingPad ? (
                <div className="mt-3 space-y-2.5">
                  {showDualVrIrlLayers && (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-2.5">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-cyan-200">
                          [Tầng Trong Game (VR)] — Bản đồ/tông môn/thành thị/phó bản, trạng thái nhân vật ảo, nhiệm vụ, tổ đội
                        </label>
                        <textarea
                          rows={2}
                          value={padVrLayerDraft}
                          onChange={(e) => setPadVrLayerDraft(e.target.value)}
                          placeholder="VD: Đang ở Thành Seraborg · Nhiệm vụ ẩn Đền Thờ Bóng Đêm · Tổ đội cùng Pale, Irene..."
                          className="w-full rounded-xl border border-cyan-400/25 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-amber-200">
                          [Tầng Đời Thực (IRL)] — Trạng thái kết nối VR, thời gian/tiền bạc ngoài đời, sự kiện/cuộc hẹn chờ
                        </label>
                        <textarea
                          rows={2}
                          value={padIrlLayerDraft}
                          onChange={(e) => setPadIrlLayerDraft(e.target.value)}
                          placeholder="VD: Đang online trong khoang VR · 22:30 tối · Còn 1.200.000 won · Hẹn gặp em gái sáng mai..."
                          className="w-full rounded-xl border border-amber-400/25 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      a) Mục tiêu ngay trước mắt
                    </label>
                    <input
                      type="text"
                      value={padGoalDraft}
                      onChange={(e) => setPadGoalDraft(e.target.value)}
                      placeholder="VD: Gặp trưởng lão tại Tử Trúc Lâm để hỏi tung tích ngọc bội..."
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      b) NPC đang có mặt (cách nhau dấu phẩy)
                    </label>
                    <input
                      type="text"
                      value={padNpcsDraft}
                      onChange={(e) => setPadNpcsDraft(e.target.value)}
                      placeholder="VD: Tô Mộc Thanh, Trương Tam"
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      c) Vật phẩm / vũ khí vừa rút hoặc đổi (mỗi dòng 1 mục)
                    </label>
                    <textarea
                      rows={2}
                      value={padItemsDraft}
                      onChange={(e) => setPadItemsDraft(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      d) Lời hứa / giao kèo vừa chốt (mỗi dòng 1 mục)
                    </label>
                    <textarea
                      rows={2}
                      value={padPromisesDraft}
                      onChange={(e) => setPadPromisesDraft(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingPad(false)}
                      className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.09]"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveScratchpad}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Lưu nháp</span>
                    </button>
                  </div>
                </div>
              ) : padHasData || showDualVrIrlLayers ? (
                <div className="mt-2.5 space-y-2.5">
                  {showDualVrIrlLayers && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/25 px-3 py-2">
                        <div className="text-[11px] font-bold text-cyan-200">
                          [Tầng Trong Game (VR)]
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-200 whitespace-pre-line break-words">
                          {pad.vrLayer || 'Chưa ghi nhận trạng thái trong game'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 px-3 py-2">
                        <div className="text-[11px] font-bold text-amber-200">
                          [Tầng Đời Thực (IRL)]
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-200 whitespace-pre-line break-words">
                          {pad.irlLayer || 'Chưa ghi nhận trạng thái đời thực'}
                        </p>
                      </div>
                    </div>
                  )}
                  <dl className="space-y-1.5 text-xs leading-relaxed">
                    <div>
                      <dt className="font-semibold text-emerald-200/90">
                        Mục tiêu tức thời:
                      </dt>
                      <dd className="text-slate-200">
                        {pad.immediateGoal || 'Chưa ghi nhận'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-emerald-200/90">
                        NPC tại hiện trường:
                      </dt>
                      <dd className="text-slate-200">
                        {pad.presentNpcs.length
                          ? pad.presentNpcs.join(', ')
                          : 'Cảnh riêng / chưa có NPC đứng cạnh'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-emerald-200/90">
                        Vật phẩm vừa rút/đổi:
                      </dt>
                      <dd className="text-slate-200">
                        {pad.activeItems.length > 0
                          ? pad.activeItems.join(' · ')
                          : 'Không có biến động vật phẩm'}
                      </dd>
                    </div>
                    {pad.activePromises.length > 0 && (
                      <div>
                        <dt className="font-semibold text-emerald-200/90">
                          Lời hứa / giao kèo vừa chốt:
                        </dt>
                        <dd className="text-slate-200">
                          {pad.activePromises.join(' · ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  Chưa có dữ liệu nháp hiện trường. Nháp sẽ tự động trích xuất ngay sau lượt viết đầu tiên.
                </p>
              )}
            </section>

            {/* Section 2: Macro Chapter Summaries (25 pages/chapter) */}
            <section className="rounded-2xl border border-amber-400/25 bg-amber-950/12 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Tóm Tắt Chương (25 trang / chương)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isExtendedVrMode
                      ? 'Chế độ VRMMO mở rộng: tóm tắt chuyên sâu 600–800 từ / chương (gộp mỗi 5 chặng 5 trang)'
                      : 'Tự động gộp mỗi khi đủ 5 chặng 5 trang (giữ nguyên mốc Trang 1–25)'}
                  </p>
                </div>
              </div>

              {filteredMacros.length === 0 ? (
                <p className="mt-2.5 text-xs text-slate-400">
                  {normSearch
                    ? 'Không tìm thấy Chương nào khớp từ khóa.'
                    : 'Chưa có Chương nào được gộp (cần đủ 25 trang ngoài cửa sổ 5 lượt gần nhất).'}
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {filteredMacros.map((macro) => {
                    const isEditing = editingMacroId === macro.id;
                    return (
                      <div
                        key={macro.id}
                        className="rounded-xl border border-white/10 bg-black/30 p-3"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={macroTitleDraft}
                              onChange={(e) => setMacroTitleDraft(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs font-semibold text-white focus:border-amber-400/60 focus:outline-none"
                            />
                            <textarea
                              rows={7}
                              value={macroSummaryDraft}
                              onChange={(e) =>
                                setMacroSummaryDraft(e.target.value)
                              }
                              className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-amber-400/60 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMacroId(null)}
                                className="rounded-xl border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveMacro(macro.id)}
                                className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300"
                              >
                                <Save className="h-3 w-3" />
                                <span>Lưu chương</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="inline-block rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                                  Chương {macro.chapterIndex} · Tr. {macro.fromPage}–
                                  {macro.toPage}
                                </span>
                                <h4 className="mt-1 text-xs font-bold text-white">
                                  {macro.title}
                                </h4>
                              </div>
                              {canEdit && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditMacro(macro)}
                                    aria-label="Sửa tóm tắt chương"
                                    className="rounded-xl p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-amber-200"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMacro(macro.id)}
                                    aria-label="Xóa chương này"
                                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 whitespace-pre-line break-words">
                              {macro.summary}
                            </p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Micro Rolling Journal (5-page batches) */}
            <section className="rounded-2xl border border-sky-400/25 bg-sky-950/12 p-3.5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  Nhật Ký Chặng 5 Trang (Chờ gộp Chương)
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isExtendedVrMode
                    ? 'Chế độ VRMMO mở rộng: giữ 6–8 gạch đầu dòng chi tiết mỗi chặng 5 trang'
                    : 'Tự động nén mỗi khi có đủ 5 trang ngoài cửa sổ 5 lượt gần nhất'}
                </p>
              </div>

              {filteredMicros.length === 0 ? (
                <p className="mt-2.5 text-xs text-slate-400">
                  {normSearch
                    ? 'Không tìm thấy chặng 5 trang nào khớp từ khóa.'
                    : 'Chưa có chặng 5 trang chờ gộp (chỉ kích hoạt khi truyện có trên 10 trang hoặc vừa gộp hết thành Chương).'}
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {filteredMicros.map((micro) => {
                    const isEditing = editingMicroId === micro.id;
                    return (
                      <div
                        key={micro.id}
                        className="rounded-xl border border-white/10 bg-black/30 p-3"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <span className="text-[11px] font-bold text-sky-200">
                              Chặng Trang {micro.fromPage}–{micro.toPage} (mỗi dòng 1 gạch đầu dòng)
                            </span>
                            <textarea
                              rows={6}
                              value={microBulletsDraft}
                              onChange={(e) =>
                                setMicroBulletsDraft(e.target.value)
                              }
                              className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-400/60 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMicroId(null)}
                                className="rounded-xl border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveMicro(micro.id)}
                                className="inline-flex items-center gap-1 rounded-xl bg-sky-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-sky-300"
                              >
                                <Save className="h-3 w-3" />
                                <span>Lưu chặng</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 tabular-nums">
                                Tr. {micro.fromPage}–{micro.toPage}
                              </span>
                              {canEdit && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditMicro(micro)}
                                    aria-label="Sửa nhật ký chặng"
                                    className="rounded-xl p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-sky-200"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMicro(micro.id)}
                                    aria-label="Xóa nhật ký chặng"
                                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                              {micro.bullets.map((b, idx) => (
                                <li key={idx} className="flex gap-1.5">
                                  <span className="shrink-0 text-sky-400">•</span>
                                  <span className="whitespace-pre-line break-words">
                                    {b}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
              </>
            )}

            {/* Section 4: Hybrid RAG Long-Term Memory Shards (IndexedDB `longTermMemories`) */}
            {showShardsSection && (
              <section className="rounded-2xl border border-violet-400/25 bg-violet-950/12 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">
                      Kho Ký Ức Dài Hạn (Hybrid RAG)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {isExtendedVrMode
                        ? 'Chế độ VRMMO x2: tách 4–6 khối ngữ cảnh/trang (tối thiểu 340–520 ký tự/khối) · tự động gợi nhắc Top 8 mảnh cũ khớp ngữ cảnh'
                        : 'Mỗi trang giữ 3 khối ngữ cảnh liền mạch (tối thiểu 280–450 ký tự) trong IndexedDB · tự động gợi nhắc Top 4 mảnh cũ khớp ngữ cảnh'}
                    </p>
                  </div>
                </div>

                {filteredShards.length === 0 ? (
                  <p className="mt-2.5 text-xs text-slate-400">
                    {normSearch
                      ? 'Không tìm thấy mảnh ký ức nào khớp từ khóa.'
                      : 'Chưa có mảnh ký ức dài hạn nào. Hệ thống sẽ tự động trích xuất chạy ngầm sau mỗi trang truyện hoàn tất.'}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {filteredShards.map((shard) => {
                      const isEditing = editingShardId === shard.id;
                      const hasVec =
                        Array.isArray(shard.vector) && shard.vector.length > 0;
                      return (
                        <div
                          key={shard.id}
                          className="rounded-xl border border-white/10 bg-black/30 p-3"
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-violet-200 tabular-nums">
                                  Mảnh Ký ức · Trang {shard.pageNumber}
                                </span>
                                <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                                  <span>Độ quan trọng:</span>
                                  <select
                                    value={shardImportanceDraft}
                                    onChange={(e) =>
                                      setShardImportanceDraft(
                                        Number(e.target.value) as LongTermShardImportance,
                                      )
                                    }
                                    className="rounded-lg border border-white/15 bg-black/60 px-2 py-0.5 text-xs text-white"
                                  >
                                    {[1, 2, 3, 4, 5].map((lv) => (
                                      <option key={lv} value={lv}>
                                        {lv}/5
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                              <textarea
                                rows={5}
                                value={shardContentDraft}
                                onChange={(e) =>
                                  setShardContentDraft(e.target.value)
                                }
                                placeholder="Nội dung sự kiện, manh mối, giao dịch hoặc chi tiết..."
                                className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-violet-400/60 focus:outline-none"
                              />
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={shardLocationDraft}
                                  onChange={(e) =>
                                    setShardLocationDraft(e.target.value)
                                  }
                                  placeholder="Địa điểm..."
                                  className="rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={shardNpcsDraft}
                                  onChange={(e) =>
                                    setShardNpcsDraft(e.target.value)
                                  }
                                  placeholder="NPC (cách nhau dấu phẩy)..."
                                  className="rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                                />
                              </div>
                              <input
                                type="text"
                                value={shardKeywordsDraft}
                                onChange={(e) =>
                                  setShardKeywordsDraft(e.target.value)
                                }
                                placeholder="Từ khóa / Tên riêng / Vật phẩm (cách nhau dấu phẩy)..."
                                className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-violet-400/60 focus:outline-none"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingShardId(null)}
                                  className="rounded-xl border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveShard(shard)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-violet-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-violet-300"
                                >
                                  <Save className="h-3 w-3" />
                                  <span>Lưu ký ức</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md bg-violet-500/18 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 tabular-nums">
                                    Tr. {shard.pageNumber}
                                  </span>
                                  <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-amber-200/90 tabular-nums">
                                    ★ {shard.importance}/5
                                  </span>
                                  {shard.location && (
                                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
                                      {shard.location}
                                    </span>
                                  )}
                                  {hasVec && (
                                    <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                      Vector
                                    </span>
                                  )}
                                </div>
                                {canEdit && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStartEditShard(shard)
                                      }
                                      aria-label="Sửa mảnh ký ức"
                                      className="rounded-xl p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-violet-200"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteShard(shard.id)
                                      }
                                      aria-label="Xóa mảnh ký ức"
                                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-200 whitespace-pre-line break-words">
                                {shard.content}
                              </p>
                              {((shard.npcs && shard.npcs.length > 0) ||
                                (shard.keywords &&
                                  shard.keywords.length > 0)) && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {(shard.npcs || []).map((n, i) => (
                                    <span
                                      key={`n_${i}`}
                                      className="rounded-md border border-sky-400/20 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200"
                                    >
                                      {n}
                                    </span>
                                  ))}
                                  {(shard.keywords || []).map((k, i) => (
                                    <span
                                      key={`k_${i}`}
                                      className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-slate-300"
                                    >
                                      #{k}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Section 5: Dynamic Context-Aware NPC Dossiers */}
            {showNpcsSection && (
              <section className="rounded-2xl border border-rose-400/25 bg-rose-950/10 p-3.5">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Hồ Sơ NPC Động (Theo Ngữ Cảnh)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isExtendedVrMode
                      ? 'Tách bạch 2 tầng Trong Game (VR) & Đời Thực (IRL) · AI bị cấm tự ý làm lộ thân phận đời thực nếu truyện chưa tiết lộ'
                      : 'Chỉ tự nạp vào prompt khi NPC đang có mặt, xuất hiện trong 3 trang gần nhất hoặc được gợi nhắc qua ký ức'}
                  </p>
                </div>

                {filteredDossiers.length === 0 ? (
                  <p className="mt-2.5 text-xs text-slate-400">
                    {normSearch
                      ? 'Không tìm thấy hồ sơ NPC nào khớp từ khóa.'
                      : 'Chưa có hồ sơ NPC động nào được ghi nhận.'}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {filteredDossiers.map((dossier) => {
                      const isEditing = editingDossierId === dossier.id;
                      const showNpcDualLayers =
                        isExtendedVrMode ||
                        Boolean(
                          dossier.vrIdentityAndLocation ||
                            dossier.irlIdentityAndLocation,
                        );
                      return (
                        <div
                          key={dossier.id}
                          className="rounded-xl border border-white/10 bg-black/30 p-3"
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <span className="text-[11px] font-bold text-rose-200">
                                {dossier.name} (cập nhật mốc Tr.{' '}
                                {dossier.lastSeenPage})
                              </span>
                              {showNpcDualLayers && (
                                <div className="space-y-2 rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-2.5">
                                  <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-cyan-200">
                                      Tên &amp; Vị trí Trong Game (VR)
                                    </label>
                                    <input
                                      type="text"
                                      value={dossierVrDraft}
                                      onChange={(e) =>
                                        setDossierVrDraft(e.target.value)
                                      }
                                      placeholder="VD: ID Pale · Cung thủ · Thành Seraborg"
                                      className="w-full rounded-xl border border-cyan-400/25 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                                      Thân phận &amp; Vị trí Đời Thực (IRL) — để trống nếu chưa tiết lộ trong truyện
                                    </label>
                                    <input
                                      type="text"
                                      value={dossierIrlDraft}
                                      onChange={(e) =>
                                        setDossierIrlDraft(e.target.value)
                                      }
                                      placeholder="Để trống nếu truyện chưa tiết lộ (cấm AI tự ý làm lộ)"
                                      className="w-full rounded-xl border border-amber-400/25 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-amber-400/60 focus:outline-none"
                                    />
                                  </div>
                                </div>
                              )}
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Thân phận / Vai trò
                                </label>
                                <input
                                  type="text"
                                  value={dossierIdentityDraft}
                                  onChange={(e) =>
                                    setDossierIdentityDraft(e.target.value)
                                  }
                                  placeholder="VD: Sinh viên năm 3 · Bạn cùng phòng cũ"
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Tính cách
                                </label>
                                <input
                                  type="text"
                                  value={dossierPersonalityDraft}
                                  onChange={(e) =>
                                    setDossierPersonalityDraft(e.target.value)
                                  }
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Quan hệ hiện tại với nhân vật chính
                                </label>
                                <input
                                  type="text"
                                  value={dossierRelationshipDraft}
                                  onChange={(e) =>
                                    setDossierRelationshipDraft(e.target.value)
                                  }
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-amber-200">
                                  Mốc gặp gỡ ĐẦU TIÊN (Cố định — ở đâu / khi nào)
                                </label>
                                <input
                                  type="text"
                                  value={dossierFirstEncounterDraft}
                                  onChange={(e) =>
                                    setDossierFirstEncounterDraft(e.target.value)
                                  }
                                  placeholder="VD: Tr. 2 — Gặp lần đầu tại quán cà phê gần cổng trường"
                                  className="w-full rounded-xl border border-amber-400/25 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-amber-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-cyan-200">
                                  Diễn biến các lần gặp tiếp theo (mỗi mốc 1 dòng theo thứ tự thời gian)
                                </label>
                                <textarea
                                  rows={3}
                                  value={dossierTimelineDraft}
                                  onChange={(e) =>
                                    setDossierTimelineDraft(e.target.value)
                                  }
                                  placeholder={'Tr. 5: Gặp lại ở thư viện, trao đổi liên lạc\nTr. 12: Đi ăn tối chung và bắt đầu tin tưởng'}
                                  className="w-full rounded-xl border border-cyan-400/25 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Ấn tượng / Thái độ mới nhất với nhân vật chính
                                </label>
                                <input
                                  type="text"
                                  value={dossierImpressionDraft}
                                  onChange={(e) =>
                                    setDossierImpressionDraft(e.target.value)
                                  }
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Mục tiêu / Bí mật đang theo đuổi
                                </label>
                                <input
                                  type="text"
                                  value={dossierGoalDraft}
                                  onChange={(e) =>
                                    setDossierGoalDraft(e.target.value)
                                  }
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Vị trí địa lý hiện tại (Vùng/Châu lục + Địa điểm cụ thể)
                                </label>
                                <input
                                  type="text"
                                  value={dossierLocationDraft}
                                  onChange={(e) =>
                                    setDossierLocationDraft(e.target.value)
                                  }
                                  placeholder="VD: Đông Hoang - Bạch Lộ Phường Thị"
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-slate-300">
                                  Tài sản &amp; Vật tư hiện có
                                </label>
                                <input
                                  type="text"
                                  value={dossierResourcesDraft}
                                  onChange={(e) =>
                                    setDossierResourcesDraft(e.target.value)
                                  }
                                  placeholder="VD: Còn ~350 lượng bạc, 2 bình đan dược..."
                                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus:border-rose-400/60 focus:outline-none"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingDossierId(null)}
                                  className="rounded-xl border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveDossier(dossier.id)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-rose-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-rose-300"
                                >
                                  <Save className="h-3 w-3" />
                                  <span>Lưu hồ sơ</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-white">
                                    {dossier.name}
                                  </span>
                                  <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 tabular-nums">
                                    Gặp gần nhất: Tr. {dossier.lastSeenPage}
                                  </span>
                                </div>
                                {canEdit && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStartEditDossier(dossier)
                                      }
                                      aria-label="Sửa hồ sơ NPC"
                                      className="rounded-xl p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-rose-200"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteDossier(dossier.id)
                                      }
                                      aria-label="Xóa hồ sơ NPC"
                                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                              <dl className="mt-1.5 space-y-1 text-xs leading-relaxed">
                                {dossier.identity && (
                                  <div>
                                    <dt className="inline font-semibold text-indigo-200/90">
                                      Thân phận:{' '}
                                    </dt>
                                    <dd className="inline text-slate-200">
                                      {dossier.identity}
                                    </dd>
                                  </div>
                                )}
                                {dossier.personality && (
                                  <div>
                                    <dt className="inline font-semibold text-purple-200/90">
                                      Tính cách:{' '}
                                    </dt>
                                    <dd className="inline text-slate-300">
                                      {dossier.personality}
                                    </dd>
                                  </div>
                                )}
                                {dossier.relationship && (
                                  <div>
                                    <dt className="inline font-semibold text-pink-200/90">
                                      Quan hệ hiện tại:{' '}
                                    </dt>
                                    <dd className="inline text-slate-200">
                                      {dossier.relationship}
                                    </dd>
                                  </div>
                                )}
                                {dossier.firstEncounter && (
                                  <div>
                                    <dt className="inline font-semibold text-amber-300">
                                      Lần đầu gặp:{' '}
                                    </dt>
                                    <dd className="inline text-amber-100">
                                      {dossier.firstEncounter}
                                    </dd>
                                  </div>
                                )}
                                {dossier.chronologicalTimeline &&
                                dossier.chronologicalTimeline.length > 0 ? (
                                  <div>
                                    <dt className="inline font-semibold text-cyan-200">
                                      Diễn biến theo thời gian:{' '}
                                    </dt>
                                    <dd className="inline text-slate-200">
                                      {dossier.chronologicalTimeline.join(' -> ')}
                                    </dd>
                                  </div>
                                ) : (
                                  dossier.keyEvents && (
                                    <div>
                                      <dt className="inline font-semibold text-cyan-200">
                                        Sự kiện quan trọng:{' '}
                                      </dt>
                                      <dd className="inline text-slate-200">
                                        {dossier.keyEvents}
                                      </dd>
                                    </div>
                                  )
                                )}
                                {showNpcDualLayers ? (
                                  <>
                                    <div>
                                      <dt className="inline font-semibold text-cyan-200">
                                        [Trong Game VR]:{' '}
                                      </dt>
                                      <dd className="inline text-slate-200">
                                        {dossier.vrIdentityAndLocation ||
                                          dossier.location ||
                                          'Chưa rõ vị trí trong game'}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="inline font-semibold text-amber-200">
                                        [Đời Thực IRL]:{' '}
                                      </dt>
                                      <dd
                                        className={
                                          dossier.irlIdentityAndLocation
                                            ? 'inline text-slate-200'
                                            : 'inline italic text-slate-400'
                                        }
                                      >
                                        {dossier.irlIdentityAndLocation ||
                                          'Chưa tiết lộ trong truyện (cấm AI tự ý làm lộ)'}
                                      </dd>
                                    </div>
                                  </>
                                ) : (
                                  dossier.location && (
                                    <div>
                                      <dt className="inline font-semibold text-cyan-200/90">
                                        Vị trí địa lý (Tr. {dossier.lastSeenPage}):{' '}
                                      </dt>
                                      <dd className="inline text-slate-300">
                                        {dossier.location}
                                      </dd>
                                    </div>
                                  )
                                )}
                                {dossier.latestImpression && (
                                  <div>
                                    <dt className="inline font-semibold text-rose-200/90">
                                      Ấn tượng:{' '}
                                    </dt>
                                    <dd className="inline text-slate-300">
                                      {dossier.latestImpression}
                                    </dd>
                                  </div>
                                )}
                                {dossier.activeGoalOrSecret && (
                                  <div>
                                    <dt className="inline font-semibold text-amber-200/90">
                                      Mục tiêu / Bí mật:{' '}
                                    </dt>
                                    <dd className="inline text-slate-300">
                                      {dossier.activeGoalOrSecret}
                                    </dd>
                                  </div>
                                )}
                                {dossier.resources && (
                                  <div>
                                    <dt className="inline font-semibold text-emerald-200/90">
                                      Tài sản &amp; Vật tư:{' '}
                                    </dt>
                                    <dd className="inline text-slate-300">
                                      {dossier.resources}
                                    </dd>
                                  </div>
                                )}
                              </dl>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  const renderGenrePortal = (
    genreContent: ReactNode,
    options?: { embeddedSafeFrame?: boolean },
  ) => {
    if (options?.embeddedSafeFrame) {
      return createPortal(genreContent, document.body);
    }

    return createPortal(
      <div
        className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden overscroll-contain bg-black/82 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="flex h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0c1018] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Pinned Safe-Area Top Strip inside Modal (Close X & Nhật ký always reachable on mobile) */}
          <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#111726]/95 px-3 py-2 backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              {effectiveMemory ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setJournalOpen(true);
                  }}
                  aria-label="Mở Sổ Nhật Ký Hành Trình"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/14 px-2.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-500/24 hover:text-white"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>Nhật ký</span>
                  {journalBadgeCount > 0 && (
                    <span className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 tabular-nums">
                      {journalBadgeCount}
                    </span>
                  )}
                </button>
              ) : (
                <span className="truncate text-xs font-semibold text-slate-300">
                  Bảng Trạng Thái MVU
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng MVU"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-slate-200 transition-colors hover:bg-white/[0.15] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Contained Genre Sub-Modal Body (traps inner fixed overlays inside safe-area modal bounds) */}
          <div className="relative min-h-0 flex-1 overflow-hidden [transform:translateZ(0)] [&>*]:!h-full [&>*]:!max-h-full [&>*>*]:!max-h-full">
            {genreContent}
          </div>
        </div>
      </div>,
      document.body,
    );
  };

  const syncLabel = isLiveStream
    ? `Trang ${currentPageIndex + 1} · Trực tiếp`
    : sourcePageIndex !== null && sourcePageIndex >= 0
      ? sourcePageIndex === currentPageIndex
        ? `Đồng bộ Trang ${sourcePageIndex + 1}`
        : `Giữ từ Trang ${sourcePageIndex + 1}`
      : `Trang ${currentPageIndex + 1} · Chờ đồng bộ`;

  const displayName = destiny?.name?.trim() || mcName.trim() || 'Chưa rõ';
  const rawTitle = (destiny?.title || '').trim();
  const titleEmpty = isEmptyPlaceholder(rawTitle);
  const titleTier = resolveMvuTitleTier(rawTitle, destiny?.titleTier);

  const rawFaction = (destiny?.faction || '').trim();
  const factionEmpty = isEmptyPlaceholder(rawFaction);
  const factionDefault =
    flavor === 'wuxia'
      ? 'Vô Môn Phái'
      : flavor === 'one_piece'
        ? 'Hải Tặc Độc Hành'
        : flavor === 'modern_life'
          ? 'Tự do · Đời thường'
          : flavor === 'western_fantasy'
            ? 'Mạo hiểm giả tự do'
            : 'Tán Tu';
  const factionDisplay = factionEmpty ? factionDefault : rawFaction;
  const factionAlignment = resolveMvuFactionAlignment(
    factionDisplay,
    destiny?.factionAlignment,
  );

  const rawGuild = (destiny?.guild || '').trim();
  const guildEmpty = isEmptyPlaceholder(rawGuild);
  const guildDisplay = guildEmpty ? 'Chưa gia nhập' : rawGuild;

  const handleEquipInventoryItem = (
    item: MvuInventoryItem,
    invIndex: number,
    targetSlot: MvuEquipmentSlotKey,
  ) => {
    if (!snapshot || !onUpdateSnapshot) return;
    const prevEquipped = snapshot.equipment?.[targetSlot] || null;
    const matchedMountProfile =
      flavor === 'wuxia' && targetSlot === 'mount'
        ? resolveWuxiaMountProfile(item.name, item.effect)
        : null;
    const matchedPetProfile =
      flavor === 'wuxia' && targetSlot === 'pet'
        ? resolveWuxiaPetProfile(item.name, item.effect)
        : null;
    const resolvedQuality =
      item.quality?.trim() ||
      matchedMountProfile?.defaultQuality ||
      matchedPetProfile?.defaultQuality ||
      '';
    const resolvedEffect =
      item.effect?.trim() ||
      (matchedMountProfile
        ? `${matchedMountProfile.skillName}: ${matchedMountProfile.skillDescription}`
        : matchedPetProfile
          ? `${matchedPetProfile.skillName}: ${matchedPetProfile.skillDescription}`
          : '');
    const nextEquippedBase: MvuEquippedItem = {
      name: item.name,
      ...(resolvedQuality ? { quality: resolvedQuality } : {}),
      ...(resolvedEffect ? { effect: resolvedEffect } : {}),
      isPvc:
        Boolean(item.isPvc || matchedMountProfile || matchedPetProfile) ||
        /pvc|phong\s*vật\s*chí/i.test(
          `${item.name} ${item.category || ''} ${item.quality || ''} ${item.effect || ''}`,
        ),
      ...(item.pvcTier ? { pvcTier: item.pvcTier } : {}),
      ...(item.statBonuses ? { statBonuses: item.statBonuses } : {}),
      ...(item.combatBonuses ? { combatBonuses: item.combatBonuses } : {}),
      ...(item.passives?.length ? { passives: item.passives } : {}),
      ...(item.durability ? { durability: item.durability } : {}),
      ...(item.tearResistant ? { tearResistant: true } : {}),
    };

    const nextInventory = [...snapshot.inventory];
    const qtyNum = parseInt(String(item.quantity || '1'), 10);
    if (Number.isFinite(qtyNum) && qtyNum > 1 && /^\s*\d+\s*$/.test(String(item.quantity || ''))) {
      nextInventory[invIndex] = { ...item, quantity: String(qtyNum - 1) };
    } else {
      nextInventory.splice(invIndex, 1);
    }

    if (
      prevEquipped?.name &&
      !nextInventory.some(
        (x) => x.name.toLowerCase() === prevEquipped.name.toLowerCase(),
      )
    ) {
      nextInventory.unshift({
        name: prevEquipped.name,
        category: defaultCategoryForSlot(targetSlot, flavor),
        ...(prevEquipped.quality ? { quality: prevEquipped.quality } : {}),
        slot: targetSlot,
        quantity: '1',
        effect: prevEquipped.effect || '',
        ...(prevEquipped.isPvc ? { isPvc: true } : {}),
        ...(prevEquipped.pvcTier ? { pvcTier: prevEquipped.pvcTier } : {}),
        ...(prevEquipped.statBonuses
          ? { statBonuses: prevEquipped.statBonuses }
          : {}),
        ...(prevEquipped.combatBonuses
          ? { combatBonuses: prevEquipped.combatBonuses }
          : {}),
        ...(prevEquipped.passives?.length
          ? { passives: prevEquipped.passives }
          : {}),
        ...(prevEquipped.durability
          ? { durability: prevEquipped.durability }
          : {}),
        ...(prevEquipped.tearResistant ? { tearResistant: true } : {}),
      });
    }

    const nextEquipment: MvuEquipmentLoadout = {
      ...(snapshot.equipment || {}),
      [targetSlot]: nextEquippedBase,
    };

    const draftSnapshot: MvuSnapshot = {
      ...snapshot,
      equipment: nextEquipment,
      inventory: nextInventory,
    };
    const finalSnapshot =
      flavor === 'wuxia'
        ? reconcileMvuSnapshotWuxiaPvc(draftSnapshot).snapshot || draftSnapshot
        : draftSnapshot;

    onUpdateSnapshot(
      finalSnapshot,
      `Đã mặc / đeo "${item.name}" vào ô ${getMvuEquipmentSlotMeta(targetSlot, flavor).shortLabel}.`,
    );
    setPickingSlot(null);
    setExpandedKey(null);
  };

  const handleUnequipSlot = (slot: MvuEquipmentSlotKey) => {
    if (!snapshot || !onUpdateSnapshot) return;
    const current = snapshot.equipment?.[slot];
    if (!current?.name) return;

    const nextEquipment: MvuEquipmentLoadout = {
      ...(snapshot.equipment || {}),
      [slot]: null,
    };

    const nextInventory = [...snapshot.inventory];
    if (
      !nextInventory.some(
        (x) => x.name.toLowerCase() === current.name.toLowerCase(),
      )
    ) {
      nextInventory.unshift({
        name: current.name,
        category: defaultCategoryForSlot(slot, flavor),
        ...(current.quality ? { quality: current.quality } : {}),
        slot,
        quantity: '1',
        effect: current.effect || '',
        ...(current.isPvc ? { isPvc: true } : {}),
        ...(current.pvcTier ? { pvcTier: current.pvcTier } : {}),
        ...(current.statBonuses ? { statBonuses: current.statBonuses } : {}),
        ...(current.combatBonuses
          ? { combatBonuses: current.combatBonuses }
          : {}),
        ...(current.passives?.length ? { passives: current.passives } : {}),
        ...(current.durability ? { durability: current.durability } : {}),
        ...(current.tearResistant ? { tearResistant: true } : {}),
      });
    }

    onUpdateSnapshot(
      {
        ...snapshot,
        equipment: nextEquipment,
        inventory: nextInventory,
      },
      `Đã tháo "${current.name}" về lại Hành Trang.`,
    );
  };

  const handleDeleteInventoryItem = (
    item: MvuInventoryItem,
    invIdx: number,
  ) => {
    if (!snapshot || !onUpdateSnapshot) return;
    const nextInventory = snapshot.inventory.filter((_, idx) => idx !== invIdx);
    if (nextInventory.length === snapshot.inventory.length) return;
    const deletedSet = new Set<string>(snapshot.deletedInventoryKeys || []);
    const itemKey = normalizeMvuEntityKey(item.name);
    if (itemKey) deletedSet.add(itemKey);
    const fragBaseKey = extractMartialFragmentBaseKey(item);
    if (fragBaseKey) deletedSet.add(fragBaseKey);
    const nextDeletedKeys = Array.from(deletedSet).slice(-60);
    onUpdateSnapshot(
      {
        ...snapshot,
        inventory: nextInventory,
        ...(nextDeletedKeys.length > 0
          ? { deletedInventoryKeys: nextDeletedKeys }
          : {}),
      },
      `Đã xóa "${item.name}" khỏi Hành Trang.`,
    );
    setExpandedKey((cur) => (cur === `inv_${invIdx}_${item.name}` ? null : cur));
  };

  const handleDeleteRelation = (targetName: string) => {
    if (!snapshot || !onUpdateSnapshot) return;
    const targetKey = targetName.trim().toLowerCase();
    const nextRelations = snapshot.relations.filter(
      (r) => r.name.trim().toLowerCase() !== targetKey,
    );
    if (nextRelations.length === snapshot.relations.length) return;
    const deletedSet = new Set<string>(snapshot.deletedRelationKeys || []);
    const normKey = normalizeMvuEntityKey(targetName);
    if (normKey) deletedSet.add(normKey);
    const nextDeletedKeys = Array.from(deletedSet).slice(-60);
    onUpdateSnapshot(
      {
        ...snapshot,
        relations: nextRelations,
        ...(nextDeletedKeys.length > 0
          ? { deletedRelationKeys: nextDeletedKeys }
          : {}),
      },
      `Đã gỡ "${targetName}" khỏi danh sách Nhân Mạch.`,
    );
  };

  const handleDismissObjective = (targetTitle: string) => {
    if (!snapshot || !onUpdateSnapshot) return;
    const targetKey = targetTitle.trim().toLowerCase();
    const nextObjectives = (snapshot.objectives || []).filter(
      (o) => o.title.trim().toLowerCase() !== targetKey,
    );
    onUpdateSnapshot(
      {
        ...snapshot,
        objectives: nextObjectives,
      },
      `Đã dọn mục tiêu "${targetTitle}".`,
    );
  };

  const handleEquipLeaderboardTitle = (
    nextTitle: string,
    nextTier: MvuTitleTier,
  ) => {
    if (!snapshot || !onUpdateSnapshot) return;
    onUpdateSnapshot(
      {
        ...snapshot,
        destiny: {
          ...snapshot.destiny,
          title: nextTitle,
          titleTier: nextTier,
        },
      },
      `Đã đeo danh hiệu "${nextTitle}" — NPC trong truyện sẽ nhận diện danh tiếng này.`,
    );
  };

  const handleUnequipLeaderboardTitle = () => {
    if (!snapshot || !onUpdateSnapshot) return;
    onUpdateSnapshot(
      {
        ...snapshot,
        destiny: {
          ...snapshot.destiny,
          title: '',
          titleTier: undefined,
        },
      },
      'Đã tháo danh hiệu đang đeo.',
    );
  };

  // Fallback currency inference for legacy saves that stored currency inside inventory
  const inferredCurrency = (() => {
    if (flavor === 'modern_life' && snapshot?.modernLife?.cashLabel?.trim()) {
      return snapshot.modernLife.cashLabel.trim();
    }
    if (
      flavor === 'western_fantasy' &&
      snapshot?.fantasy?.currencyLabel?.trim()
    ) {
      return snapshot.fantasy.currencyLabel.trim();
    }
    if (vitals?.currency?.trim()) return vitals.currency.trim();
    const moneyItem = inventory.find((it) =>
      /ngân\s*lượng|quan\s*ngân|toái\s*ngân|lạng\s*bạc|linh\s*thạch|berry|đồng\s*vàng|gold|vnđ|vnd|usd|\$|tiền\s*mặt/i.test(
        `${it.category || ''} ${it.name}`,
      ),
    );
    if (moneyItem) {
      return moneyItem.quantity && moneyItem.quantity !== '1'
        ? `${moneyItem.quantity} ${moneyItem.name}`
        : moneyItem.name;
    }
    return flavor === 'xianxia'
      ? 'Chưa ghi nhận Linh Thạch'
      : flavor === 'one_piece'
        ? 'Chưa ghi nhận Berry'
        : flavor === 'wuxia'
          ? 'Chưa ghi nhận ngân lượng'
          : flavor === 'modern_life'
            ? '0 VNĐ · Chưa ghi nhận số dư'
            : flavor === 'western_fantasy'
              ? '0 Đồng Vàng · Chưa ghi nhận'
              : 'Chưa ghi nhận tài chính';
  })();

  const inferredReputation =
    vitals?.reputation?.trim() ||
    destiny?.fortune?.trim() ||
    (flavor === 'xianxia'
      ? 'Đạo Tâm Ổn Định · Sát Nghiệp 0'
      : flavor === 'one_piece'
        ? 'Chưa có lệnh truy nã'
        : flavor === 'wuxia'
          ? 'Hiệp Nghĩa 0 · Ác Danh 0'
          : flavor === 'modern_life'
            ? 'Bình thường · Chưa nổi bật'
            : flavor === 'western_fantasy'
              ? 'Mạo hiểm giả vô danh'
              : 'Chưa ghi nhận danh vọng');

  const hpStat = vitals?.hp || { current: 100, max: 100 };
  const qiStat = vitals?.qi || { current: 100, max: 100 };
  const hpPct = getMvuVitalPercent(hpStat);
  const qiPct = getMvuVitalPercent(qiStat);
  const vitalDanger = isMvuVitalDanger(vitals, destiny?.bodyStatus);
  const vitalConditionDisplay =
    vitals?.condition?.trim() ||
    destiny?.bodyStatus?.trim() ||
    (flavor === 'one_piece' ? 'Sung mãn' : 'Khỏe mạnh');

  const emptyTechText =
    flavor === 'wuxia'
      ? `Chính văn chưa ghi nhận tâm pháp nội công, võ học cổ phổ, chiêu thức hay khinh công nào của ${displayName}.`
      : flavor === 'one_piece'
        ? `Chính văn chưa ghi nhận chiêu thức Trái Ác Quỷ, Haki, kiếm thuật hay tuyệt kỹ chiến đấu nào của ${displayName}.`
        : flavor === 'xianxia'
          ? `Chính văn chưa ghi nhận tâm pháp, công pháp, thần thông hay chiêu thức nào của ${displayName}.`
          : flavor === 'western_fantasy'
            ? `Chính văn chưa ghi nhận ma pháp, chú ngữ, kiếm kỹ hay kỹ năng đặc biệt nào của ${displayName}.`
            : `Chính văn chưa ghi nhận kỹ năng hay chuyên môn nổi bật nào của ${displayName}.`;

  const emptyInventoryText =
    flavor === 'wuxia'
      ? 'Hành trang hiện chưa ghi nhận ngân lượng, đan dược, binh khí, bí kíp hay vật phẩm nào.'
      : flavor === 'one_piece'
        ? 'Hành trang hiện chưa ghi nhận Berry, vũ khí, Log Pose, Vivre Card hay vật phẩm hải trình nào.'
        : flavor === 'xianxia'
          ? 'Hành trang hiện chưa ghi nhận linh thạch, đan dược, pháp bảo, bí kíp hay vật phẩm nào.'
          : flavor === 'modern_life'
            ? 'Hiện chưa ghi nhận vật dụng cá nhân, giấy tờ, thiết bị hay món đồ mang theo nào.'
            : flavor === 'western_fantasy'
              ? 'Túi đồ hiện chưa ghi nhận tiền vàng, ma thạch, dược thủy, trang bị hay thánh vật nào.'
              : 'Hiện chưa ghi nhận tài sản hay vật phẩm nào trong mạch truyện.';

  const emptyRelationsText =
    flavor === 'one_piece'
      ? 'Chưa có đồng đội, băng hải tặc, hải quân hay thế lực nào được ghi nhận trong mạch truyện tới trang này.'
      : flavor === 'wuxia' || flavor === 'xianxia'
        ? 'Chưa có NPC hoặc môn phái, bang hội, thế lực nào được ghi nhận trong mạch truyện tới trang này.'
        : 'Chưa có nhân vật hay đối tác nào được ghi nhận trong mạch truyện tới trang này.';

  const isImmortalCourt =
    flavor !== 'tycoon_cashback' &&
    isImmortalCourtWorld(world, player, snapshot, turns);

  if (isImmortalCourt) {
    return renderGenrePortal(
      <ImmortalCourtMvu
        snapshot={snapshot}
        world={world}
        lorebook={lorebook}
        player={player}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        companionNpcs={companionNpcs}
        characterStates={characterStates}
        turns={turns}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
        onOpenJournal={effectiveMemory ? () => setJournalOpen(true) : undefined}
        journalBadgeCount={journalBadgeCount}
      />,
      { embeddedSafeFrame: true },
    );
  }

  const isSillyTavernCard =
    flavor === 'sillytavern_card' || isSillyTavernCardWorld(world);

  if (isSillyTavernCard) {
    return renderGenrePortal(
      <SillyTavernCardMvu
        snapshot={snapshot}
        cardVars={cardVars}
        world={world}
        lorebook={lorebook}
        player={player}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        turns={turns}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
        onUpdateSnapshot={onUpdateSnapshot}
      />
    );
  }

  if (isOnePiece) {
    return renderGenrePortal(
      <div
        className="flex h-full w-full items-center justify-center bg-black/40"
        onClick={onClose}
      >
        <OnePieceJournalMvu
          snapshot={snapshot}
          mcName={displayName}
          mcAvatarData={mcAvatarData}
          sessionGallery={sessionGallery}
          storyDateLabel={storyDateLabel}
          currentPageIndex={currentPageIndex}
          sourcePageIndex={sourcePageIndex}
          isLiveStream={isLiveStream}
          onClose={onClose}
          onInjectAction={onInjectAction}
          onUpdatePortrait={handleSelectPortrait}
          onDeleteInventoryItem={
            onUpdateSnapshot ? handleDeleteInventoryItem : undefined
          }
          onDeleteRelation={onUpdateSnapshot ? handleDeleteRelation : undefined}
          onDismissObjective={
            onUpdateSnapshot ? handleDismissObjective : undefined
          }
        />
      </div>
    );
  }

  if (flavor === 'wuxia') {
    return renderGenrePortal(
      <div
        className="flex h-full w-full items-center justify-center bg-black/40"
        onClick={onClose}
      >
        <WuxiaChronicleMvu
          snapshot={snapshot}
          lorebook={lorebook || []}
          mcName={displayName}
          mcAvatarData={mcAvatarData}
          sessionGallery={sessionGallery}
          storyDateLabel={storyDateLabel}
          currentPageIndex={currentPageIndex}
          sourcePageIndex={sourcePageIndex}
          isLiveStream={isLiveStream}
          onClose={onClose}
          onInjectAction={onInjectAction}
          onUpdatePortrait={handleSelectPortrait}
          onEquipInventoryItem={
            onUpdateSnapshot ? handleEquipInventoryItem : undefined
          }
          onUnequipSlot={onUpdateSnapshot ? handleUnequipSlot : undefined}
          onDeleteInventoryItem={
            onUpdateSnapshot ? handleDeleteInventoryItem : undefined
          }
          onDeleteRelation={onUpdateSnapshot ? handleDeleteRelation : undefined}
          onDismissObjective={
            onUpdateSnapshot ? handleDismissObjective : undefined
          }
          onEquipLeaderboardTitle={
            onUpdateSnapshot ? handleEquipLeaderboardTitle : undefined
          }
          onUnequipLeaderboardTitle={
            onUpdateSnapshot ? handleUnequipLeaderboardTitle : undefined
          }
        />
      </div>
    );
  }

  if (flavor === 'xianxia') {
    return renderGenrePortal(
      <div
        className="flex h-full w-full items-center justify-center bg-black/40"
        onClick={onClose}
      >
        <XianxiaJadeSlipMvu
          snapshot={snapshot}
          lorebook={lorebook || []}
          mcName={displayName}
          mcAvatarData={mcAvatarData}
          sessionGallery={sessionGallery}
          storyDateLabel={storyDateLabel}
          isTransmigratorHint={isTransmigratorHint}
          currentPageIndex={currentPageIndex}
          sourcePageIndex={sourcePageIndex}
          isLiveStream={isLiveStream}
          onClose={onClose}
          onInjectAction={onInjectAction}
          onUpdateSnapshot={onUpdateSnapshot}
          onUpdatePortrait={handleSelectPortrait}
          onEquipInventoryItem={
            onUpdateSnapshot ? handleEquipInventoryItem : undefined
          }
          onUnequipSlot={onUpdateSnapshot ? handleUnequipSlot : undefined}
          onDeleteInventoryItem={
            onUpdateSnapshot ? handleDeleteInventoryItem : undefined
          }
          onDeleteRelation={onUpdateSnapshot ? handleDeleteRelation : undefined}
          onDismissObjective={
            onUpdateSnapshot ? handleDismissObjective : undefined
          }
        />
      </div>
    );
  }

  if (flavor === 'showbiz' && !isSillyTavernCard) {
    return renderGenrePortal(
      <ShowbizMagazineMvu
        onClose={onClose}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        sessionGallery={sessionGallery}
        storyDateLabel={storyDateLabel}
        snapshot={snapshot}
        player={player}
        showbizPhone={showbizPhone}
        portraits={portraits}
        companionNpcs={companionNpcs}
        characterStates={characterStates}
        memoryEntries={memoryEntries}
        turns={turns}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onInjectAction={onInjectAction}
        onUpdateSnapshot={onUpdateSnapshot}
        onUpdatePortrait={handleSelectPortrait}
      />
    );
  }

  if (flavor === 'pokemon') {
    return renderGenrePortal(
      <PokemonRotomMvu
        snapshot={snapshot}
        pokemonStarter={pokemonStarter}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        sessionGallery={sessionGallery}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
        onUpdateSnapshot={onUpdateSnapshot}
        onUpdatePortrait={handleSelectPortrait}
        onDeleteInventoryItem={
          onUpdateSnapshot ? handleDeleteInventoryItem : undefined
        }
        onDeleteRelation={onUpdateSnapshot ? handleDeleteRelation : undefined}
        onDismissObjective={
          onUpdateSnapshot ? handleDismissObjective : undefined
        }
      />
    );
  }

  if (flavor === 'hong_kong') {
    return renderGenrePortal(
      <HongKongTriadMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'esports') {
    return renderGenrePortal(
      <EsportsProMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'football') {
    return renderGenrePortal(
      <FootballCareerMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'webnovel') {
    return renderGenrePortal(
      <WebnovelCareerMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'tycoon') {
    return renderGenrePortal(
      <TycoonMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'tycoon_cashback') {
    return renderGenrePortal(
      <TycoonCashbackStatusModal
        snapshot={snapshot}
        profile={world?.tycoonCashbackProfile}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
        onUpdateSnapshot={onUpdateSnapshot}
        onOpenJournal={effectiveMemory ? () => setJournalOpen(true) : undefined}
        journalBadgeCount={journalBadgeCount}
      />,
      { embeddedSafeFrame: true },
    );
  }

  if (flavor === 'sandbox_god') {
    return renderGenrePortal(
      <SandboxGodMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'beast_tamer') {
    return renderGenrePortal(
      <BeastTamerMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'real_world_sim') {
    return renderGenrePortal(
      <RealWorldSimMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'huang_tian_hou_thu') {
    return renderGenrePortal(
      <HuangTianHouThuMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'eidolon_vrmmo' || flavor === 'xianxia_vrmmo') {
    return renderGenrePortal(
      <EidolonVrmmoMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
        onUpdateSnapshot={onUpdateSnapshot}
      />
    );
  }

  if (flavor === 'kairo_studio') {
    return renderGenrePortal(
      <KairoStudioMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'hunter_jujutsu') {
    return renderGenrePortal(
      <HunterJujutsuMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'court_intrigue') {
    return renderGenrePortal(
      <CourtIntrigueMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'dong_kinh') {
    const dkPageLabel =
      sourcePageIndex !== null && sourcePageIndex !== undefined && sourcePageIndex >= 0
        ? `Trang ${sourcePageIndex + 1}`
        : `Trang ${currentPageIndex + 1}`;
    return renderGenrePortal(
      <DongKinhMvu
        snapshot={snapshot}
        pageLabel={dkPageLabel}
        mcName={displayName}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'different_life') {
    const dlPageLabel =
      sourcePageIndex !== null && sourcePageIndex !== undefined && sourcePageIndex >= 0
        ? `Trang ${sourcePageIndex + 1}`
        : `Trang ${currentPageIndex + 1}`;
    return renderGenrePortal(
      <KhacBietVanTuongMvu
        snapshot={snapshot}
        mcName={displayName}
        pageLabel={dlPageLabel}
        onClose={onClose}
      />
    );
  }

  if (flavor === 'cyberpunk') {
    const cpPageLabel =
      sourcePageIndex !== null && sourcePageIndex !== undefined && sourcePageIndex >= 0
        ? `Trang ${sourcePageIndex + 1}`
        : `Trang ${currentPageIndex + 1}`;
    return renderGenrePortal(
      <CyberpunkMvu
        snapshot={snapshot}
        mcName={displayName}
        pageLabel={cpPageLabel}
        onClose={onClose}
      />
    );
  }

  if (flavor === 'apocalypse') {
    return renderGenrePortal(
      <ApocalypseMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        apocalypseSubMode={apocalypseSubMode}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex ?? -1}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  if (flavor === 'douluo') {
    return renderGenrePortal(
      <DouluoMvu
        snapshot={snapshot}
        mcName={displayName}
        mcAvatarData={mcAvatarData}
        storyDateLabel={storyDateLabel}
        douluoEra={douluoEra}
        currentPageIndex={currentPageIndex}
        sourcePageIndex={sourcePageIndex}
        isLiveStream={isLiveStream}
        onClose={onClose}
        onInjectAction={onInjectAction}
      />
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden overscroll-contain bg-black/78 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label={meta.panelTitle}
      onClick={onClose}
    >
      <div
        className={`flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border text-slate-100 transition-all duration-200 ${theme.modalShell}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header (Always visible on mobile, never clipped or scrolled away) */}
        <div
          className={`sticky top-0 z-20 flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-5 ${theme.headerBg}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPortraitPickerOpen(true)}
              aria-label="Đổi ảnh chân dung nhân vật chính"
              title="Bấm để gắn hoặc đổi ảnh chân dung nhân vật chính"
              className={`group relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl ring-1 ring-inset transition-all hover:ring-2 ${accentSoftBg}`}
            >
              {effectivePortrait ? (
                <ResolvedAvatarImage
                  src={effectivePortrait}
                  alt={displayName}
                  keyHint={`wuxia-header-avatar-${displayName}`}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              ) : (
                <HeaderIcon className="h-4.5 w-4.5" />
              )}
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-md bg-black/75 text-white ring-1 ring-white/25 transition-colors group-hover:bg-emerald-500 group-hover:text-slate-950"
              >
                <Camera className="h-2.5 w-2.5" />
              </span>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h2 className="truncate text-sm font-bold tracking-tight text-white">
                  {displayName !== 'Chưa rõ' ? displayName : meta.panelTitle}
                </h2>
                {displayName !== 'Chưa rõ' && (
                  <span className="truncate text-[11px] font-medium text-slate-400">
                    · {meta.panelTitle}
                  </span>
                )}
              </div>
              {!titleEmpty ? (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (showLeaderboardTab) setActiveTab('leaderboard');
                    }}
                    title={
                      showLeaderboardTab
                        ? 'Mở Bảng Vàng & Danh Hiệu'
                        : rawTitle
                    }
                    className={`inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-opacity hover:opacity-90 ${getTitleBadgeClass(
                      titleTier,
                      false,
                    )}`}
                  >
                    <Award className="h-3 w-3 shrink-0" />
                    <span className="truncate">{rawTitle}</span>
                  </button>
                  <span className="hidden text-[11px] text-slate-400 tabular-nums sm:inline">
                    · {syncLabel}
                  </span>
                </div>
              ) : (
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                  <span className={`font-medium ${accentText}`}>
                    {meta.badgeLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{syncLabel}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {effectiveMemory && (
              <button
                type="button"
                onClick={() => setJournalOpen(true)}
                aria-label="Mở Sổ Nhật Ký Hành Trình"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/12 px-2.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/50 hover:bg-amber-500/22 hover:text-white"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Nhật ký</span>
                {journalBadgeCount > 0 && (
                  <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 tabular-nums">
                    {journalBadgeCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng MVU"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Responsive Wrapping Tabs (never clips Vietnamese diacritics or hides tabs off-screen) */}
        <div
          role="tablist"
          aria-label="Mục trạng thái MVU"
          className={`flex shrink-0 flex-wrap items-stretch gap-1.5 border-b px-3 py-2.5 sm:px-4 ${theme.tabBarBg}`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex flex-1 basis-[calc(33.333%-0.375rem)] sm:basis-[calc(25%-0.4rem)] min-w-fit items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold leading-normal whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? `${accentSoftBg} text-white ring-1 ring-inset shadow-sm`
                    : 'bg-white/[0.03] text-slate-300 ring-1 ring-inset ring-white/[0.07] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? accentText : 'text-slate-400'
                  }`}
                />
                <span className="leading-normal">
                  {tab.label}
                  {tab.count !== null && tab.count > 0 ? (
                    <span
                      className={`ml-1 text-[11px] font-medium leading-normal tabular-nums ${
                        active ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sole Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:px-5">
          {activeTab === 'map' && showMapTab ? (
            <WuxiaWorldMapTab
              snapshot={snapshot}
              lorebook={lorebook || []}
              mcName={displayName}
              onInjectAction={onInjectAction}
            />
          ) : activeTab === 'leaderboard' && showLeaderboardTab ? (
            <WuxiaLeaderboardTab
              snapshot={snapshot}
              mcName={displayName}
              activeTitle={titleEmpty ? '' : rawTitle}
              onEquipTitle={
                onUpdateSnapshot ? handleEquipLeaderboardTitle : undefined
              }
              onUnequipTitle={
                onUpdateSnapshot ? handleUnequipLeaderboardTitle : undefined
              }
              onInjectAction={onInjectAction}
            />
          ) : !snapshot ? (
            <div
              className={`rounded-2xl border px-4 py-6 text-center ${theme.cardSurface}`}
            >
              <Compass
                className={`mx-auto h-6 w-6 opacity-75 ${accentText}`}
              />
              <p className="mt-2.5 text-sm font-semibold text-slate-100">
                Chưa có bản ghi MVU cho trang này
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Bảng MVU đồng bộ 1 chiều hoàn toàn theo chính văn. Hãy tạo lượt
                truyện mới (hoặc tạo lại trang hiện tại) để AI tự cập nhật Sinh
                Tồn, Mệnh Cách, Công Pháp, Hành Trang (kèm 5 ô PVC), Nhân Mạch,
                Mục Tiêu{showRumorsTab ? ' và Tin Đồn' : ''} khớp tuyệt đối với
                nội dung vừa viết.
              </p>
            </div>
          ) : activeTab === 'destiny' ? (
            <div className="space-y-3.5">
              {/* Clickable MC Portrait & Identity Banner */}
              <div
                className={`flex items-center gap-3.5 rounded-2xl border p-3 ${theme.cardSurface}`}
              >
                <button
                  type="button"
                  onClick={() => setPortraitPickerOpen(true)}
                  aria-label="Chọn hoặc đổi ảnh chân dung nhân vật chính"
                  title="Bấm để gắn hoặc đổi ảnh chân dung nhân vật chính"
                  className="group relative h-20 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/[0.16] bg-black/40 transition-all hover:border-amber-300/60 active:scale-[0.98]"
                >
                  {effectivePortrait ? (
                    <ResolvedAvatarImage
                      src={effectivePortrait}
                      alt={displayName}
                      keyHint={`wuxia-destiny-portrait-${displayName}`}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                      <UserRound className="h-6 w-6 opacity-75" />
                      <span className="mt-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-slate-400">
                        Chân dung
                      </span>
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 right-1 flex h-5.5 w-5.5 items-center justify-center rounded-md bg-black/78 text-white ring-1 ring-white/25 transition-colors group-hover:bg-amber-400 group-hover:text-slate-950"
                  >
                    <Camera className="h-3 w-3" />
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-bold text-white">
                      {displayName}
                    </span>
                    {!titleEmpty && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${getTitleBadgeClass(
                          titleTier,
                          false,
                        )}`}
                      >
                        <Award className="h-3 w-3 shrink-0" />
                        <span className="truncate">{rawTitle}</span>
                      </span>
                    )}
                  </div>
                  <div className={`mt-1 text-xs font-semibold ${accentText}`}>
                    {destiny?.realm?.trim() || 'Chưa xác định'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPortraitPickerOpen(true)}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-white"
                  >
                    <Camera className="h-3 w-3" />
                    <span>
                      {effectivePortrait
                        ? 'Đổi ảnh chân dung hồ sơ'
                        : 'Gắn ảnh chân dung nhân vật chính'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Pinned Survival, Currency & Reputation HUD */}
              <div
                className={`rounded-2xl border p-3.5 transition-colors duration-200 ${
                  vitalDanger
                    ? 'border-red-500/60 bg-gradient-to-br from-red-950/55 via-[#1b1111]/92 to-[#140e0e] shadow-[0_0_16px_rgba(239,68,68,0.22)]'
                    : theme.cardSurface
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    {vitalDanger ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                    ) : (
                      <Heart className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                    <span>Sinh Tồn &amp; Tài Nguyên</span>
                  </div>
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      vitalDanger ? 'text-red-300' : 'text-emerald-300/90'
                    }`}
                  >
                    {vitalConditionDisplay}
                  </span>
                </div>

                {/* HP & MP/Qi Progress Bars */}
                <div className="mt-3 space-y-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11.5px] tabular-nums">
                      <span className="flex items-center gap-1.5 font-medium text-slate-300">
                        <Heart
                          className={`h-3.5 w-3.5 shrink-0 ${
                            hpPct < 25 ? 'text-red-400' : 'text-rose-400'
                          }`}
                        />
                        <span>{theme.hpLabel}</span>
                      </span>
                      <span
                        className={`font-semibold ${
                          hpPct < 25 ? 'text-red-300' : 'text-rose-200'
                        }`}
                      >
                        {hpStat.current}/{hpStat.max} ({hpPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-inset ring-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          hpPct < 25
                            ? 'bg-gradient-to-r from-red-700 via-red-500 to-orange-400'
                            : 'bg-gradient-to-r from-rose-700 via-rose-500 to-red-400'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11.5px] tabular-nums">
                      <span className="flex items-center gap-1.5 font-medium text-slate-300">
                        <Zap className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                        <span>{theme.qiLabel}</span>
                      </span>
                      <span className={`font-semibold ${accentText}`}>
                        {qiStat.current}/{qiStat.max} ({qiPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-inset ring-white/[0.08]">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${theme.qiBarGradient}`}
                        style={{ width: `${qiPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Currency & Reputation 2-column strip */}
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-white/[0.08] pt-2.5 sm:grid-cols-2">
                  <div className="flex items-start gap-2 rounded-xl bg-black/25 px-3 py-2">
                    <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium text-slate-400">
                        {theme.currencyLabel}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-amber-100 tabular-nums">
                        {inferredCurrency}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-xl bg-black/25 px-3 py-2">
                    <Award
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${theme.secondaryAccentText}`}
                    />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium text-slate-400">
                        {theme.reputationLabel}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-slate-100">
                        {inferredReputation}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 9-row Mệnh Cách profile */}
              <div
                className={`divide-y divide-white/[0.07] rounded-2xl border ${theme.cardSurface}`}
              >
              {/* 1. Tên nhân vật (chỉ họ tên thật) */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  Tên nhân vật
                </span>
                <span className="text-sm font-bold text-white sm:text-right">
                  {displayName}
                </span>
              </div>

              {/* 2. Danh hiệu / Chức danh */}
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Chức danh / Vai trò'
                    : 'Danh hiệu / Tước vị'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getTitleBadgeClass(
                      titleTier,
                      titleEmpty,
                    )}`}
                  >
                    <Award className="h-3.5 w-3.5 shrink-0 opacity-90" />
                    <span>{titleEmpty ? 'Chưa có' : rawTitle}</span>
                  </span>
                </div>
              </div>

              {/* 3. Nghề nghiệp / Cấp bậc */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Nghề nghiệp / Học vấn'
                    : 'Cấp bậc / Nghề nghiệp'}
                </span>
                <span
                  className={`text-sm font-semibold sm:text-right ${accentText}`}
                >
                  {flavor === 'modern_life'
                    ? snapshot.modernLife?.occupationOrSchool?.trim() ||
                      destiny?.realm?.trim() ||
                      'Chưa xác định'
                    : snapshot.fantasy?.rankOrClass?.trim() ||
                      destiny?.realm?.trim() ||
                      'Chưa xác định'}
                </span>
              </div>

              {/* 4. Năng khiếu / Hệ Ma Pháp */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Năng khiếu / Thế mạnh'
                    : 'Hệ Ma Pháp / Huyết mạch'}
                </span>
                <span className="text-sm text-slate-200 sm:text-right">
                  {flavor === 'western_fantasy'
                    ? snapshot.fantasy?.magicSystem?.trim() ||
                      destiny?.aptitude?.trim() ||
                      'Chưa ghi nhận'
                    : destiny?.aptitude?.trim() || 'Chưa ghi nhận'}
                </span>
              </div>

              {/* 5. Thể trạng & Tinh thần / Ma lực */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Thể trạng & Tinh thần'
                    : 'Thể chất & Ma lực'}
                </span>
                <span className="text-sm text-slate-200 sm:text-right">
                  {destiny?.bodyStatus?.trim() || 'Ổn định · Bình thường'}
                </span>
              </div>

              {/* 6. Cơ quan / Công hội */}
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Cơ quan / Trường học / Tổ chức'
                    : 'Công hội / Vương quốc / Giáo hội'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getFactionBadgeClass(
                      factionAlignment,
                      factionEmpty,
                    )}`}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0 opacity-90" />
                    <span>{factionDisplay}</span>
                  </span>
                </div>
              </div>

              {/* 7. Nhóm / Gia tộc */}
              <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Nhóm / Câu lạc bộ'
                    : 'Đội mạo hiểm / Gia tộc'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getGuildBadgeClass(
                      guildEmpty,
                    )}`}
                  >
                    <Users className="h-3.5 w-3.5 shrink-0 opacity-90" />
                    <span>{guildDisplay}</span>
                  </span>
                </div>
              </div>

              {/* 8. Danh vọng / Uy tín */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  {flavor === 'modern_life'
                    ? 'Uy tín & Quan hệ xã hội'
                    : 'Danh vọng & Công huân'}
                </span>
                <span className="text-sm text-slate-200 sm:text-right">
                  {destiny?.fortune?.trim() || 'Bình thường'}
                </span>
              </div>

              {/* 9. Địa điểm hiện tại */}
              <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-400">
                  Địa điểm hiện tại
                </span>
                <span className="text-sm text-slate-200 sm:text-right">
                  {destiny?.location?.trim() || 'Chưa rõ vị trí'}
                </span>
              </div>
              </div>

              {/* Dedicated Finance & Owned Assets Card for modern_life & western_fantasy */}
              {(flavor === 'modern_life' || flavor === 'western_fantasy') && (
                <div className={`rounded-2xl border p-3.5 space-y-2.5 ${theme.cardSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-100">
                      <Briefcase className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                      <span>
                        {flavor === 'modern_life'
                          ? 'Tài Chính & Tài Sản Sở Hữu'
                          : 'Ngân Khố & Tài Sản Lãnh Địa'}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-amber-200">
                      {inferredCurrency}
                    </span>
                  </div>

                  {flavor === 'modern_life' &&
                    (snapshot.modernLife?.monthlyIncomeLabel ||
                      snapshot.modernLife?.debtLabel) && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {snapshot.modernLife?.monthlyIncomeLabel && (
                          <div className="rounded-xl bg-black/25 px-3 py-2 text-xs">
                            <span className="text-slate-400">Thu nhập tháng: </span>
                            <span className="font-semibold text-emerald-200">
                              {snapshot.modernLife.monthlyIncomeLabel}
                            </span>
                          </div>
                        )}
                        {snapshot.modernLife?.debtLabel && (
                          <div className="rounded-xl bg-black/25 px-3 py-2 text-xs">
                            <span className="text-slate-400">Khoản nợ / Chi phí: </span>
                            <span className="font-semibold text-rose-200">
                              {snapshot.modernLife.debtLabel}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                  {(() => {
                    const ownedAssets =
                      flavor === 'modern_life'
                        ? snapshot.modernLife?.assets || []
                        : snapshot.fantasy?.assets || [];
                    if (ownedAssets.length === 0) {
                      return (
                        <p className="text-xs text-slate-400">
                          {flavor === 'modern_life'
                            ? 'Chưa ghi nhận bất động sản, xe cộ, thiết bị công việc hay cổ phần sở hữu.'
                            : 'Chưa ghi nhận trang viên, tháp ma pháp, cửa hiệu, tàu bay hay khế ước lãnh địa.'}
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {ownedAssets.map((asset, idx) => (
                          <span
                            key={`mvu-asset-${idx}-${asset}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-black/25 px-2.5 py-1 text-xs font-medium text-slate-100"
                          >
                            <Building2 className={`h-3 w-3 shrink-0 ${accentText}`} />
                            <span>{asset}</span>
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Active Quests & Grudges (Mục Tiêu / Kỳ Ngộ Đang Dở) */}
              <div className={`overflow-hidden rounded-2xl border ${theme.noticeCard}`}>
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Target className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                    <h3 className="text-xs font-bold tracking-wide text-slate-100">
                      Mục Tiêu / Kỳ Ngộ Đang Dở
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                    {objectives.filter((o) => o.status !== 'completed' && o.status !== 'failed').length}/5 mục
                  </span>
                </div>

                {objectives.length === 0 ? (
                  <div className="px-4 py-4 text-center text-xs text-slate-400">
                    Chưa có mục tiêu, kỳ ngộ hay ân oán đang dở. AI sẽ tự động
                    cập nhật tối đa 4–5 đầu mối nổi bật theo diễn biến truyện.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07]">
                    {objectives.map((obj, idx) => {
                      const isDone = obj.status === 'completed';
                      const isFailed = obj.status === 'failed';
                      const isFinished = isDone || isFailed;
                      return (
                        <div
                          key={`obj_${idx}_${obj.title}`}
                          className="flex items-start justify-between gap-2.5 px-4 py-3 transition-colors duration-150 hover:bg-white/[0.03]"
                        >
                          <button
                            type="button"
                            disabled={isFinished}
                            onClick={() =>
                              onInjectAction(
                                buildObjectiveActionPrompt(obj, displayName),
                              )
                            }
                            className={`min-w-0 flex-1 text-left ${
                              isFinished
                                ? 'cursor-default opacity-65'
                                : 'cursor-pointer'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span
                                className={`text-sm font-semibold leading-snug ${
                                  isFinished
                                    ? 'text-slate-400 line-through'
                                    : 'text-white'
                                }`}
                              >
                                {obj.title}
                              </span>
                              {isDone ? (
                                <span className="text-[11px] font-semibold text-emerald-300">
                                  Hoàn thành
                                </span>
                              ) : isFailed ? (
                                <span className="text-[11px] font-semibold text-rose-300">
                                  Thất bại
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-slate-400">
                              {obj.kind ? (
                                <span className={accentText}>{obj.kind}</span>
                              ) : null}
                              {obj.kind && obj.progress ? (
                                <span aria-hidden="true">·</span>
                              ) : null}
                              {obj.progress ? (
                                <span className="text-slate-300 tabular-nums">
                                  {obj.progress}
                                </span>
                              ) : null}
                              {(obj.kind || obj.progress) && obj.location ? (
                                <span aria-hidden="true">·</span>
                              ) : null}
                              {obj.location ? (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                  <span>{obj.location}</span>
                                </span>
                              ) : null}
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1 pt-0.5">
                            {!isFinished && (
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(
                                    buildObjectiveActionPrompt(
                                      obj,
                                      displayName,
                                    ),
                                  )
                                }
                                title="Điền nhanh hành động tiếp tục mục tiêu này"
                                className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-transform duration-150 active:scale-[0.97] ${primaryActionBtnClass}`}
                              >
                                <Send className="h-3 w-3 shrink-0" />
                                <span>Tiếp tục</span>
                              </button>
                            )}
                            {onUpdateSnapshot && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDismissObjective(obj.title)
                                }
                                aria-label={`Xóa mục tiêu ${obj.title}`}
                                title="Xóa mục tiêu này"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white/[0.07] hover:text-rose-300"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'techniques' ? (
            techniques.length === 0 ? (
              <div
                className={`rounded-2xl border px-4 py-6 text-center text-xs text-slate-400 ${theme.cardSurface}`}
              >
                {emptyTechText}
              </div>
            ) : (
              <div className="space-y-2.5">
                {techniques.map((item, idx) => {
                  const key = `tech_${idx}_${item.name}`;
                  const expanded = expandedKey === key;
                  const actions = buildTechniqueQuickActions(
                    item,
                    displayName,
                    flavor,
                  );
                  const layerProg = resolveTechniqueLayerProgress(item);
                  const fragProg = resolveTechniqueFragmentProgress(item);
                  const { moves, isSeeded: isSeededMoves } =
                    resolveTechniqueMoves(item, flavor, lorebook);
                  const learnedMoveCount = moves.filter(
                    (m) => resolveMvuMoveStatusTone(m.status) === 'learned',
                  ).length;
                  const qualityInfo = resolveTechniqueQuality(
                    item,
                    flavor,
                    lorebook,
                  );
                  const glowClass = qualityInfo
                    ? getQualityGlowCardClass(qualityInfo.tier)
                    : theme.cardSurface;
                  const metaTokens = [
                    item.category,
                    item.element,
                    moves.length > 0
                      ? learnedMoveCount > 0
                        ? `${moves.length} chiêu (${learnedMoveCount} đã lĩnh ngộ)`
                        : `${moves.length} chiêu thức`
                      : undefined,
                  ].filter(Boolean);

                  const handlePersistSeededMoves = () => {
                    if (!snapshot || !onUpdateSnapshot || moves.length === 0) {
                      return;
                    }
                    const nextTechniques = (snapshot.techniques || []).map(
                      (tech, tIdx) =>
                        tIdx === idx ? { ...tech, moves } : tech,
                    );
                    onUpdateSnapshot(
                      {
                        ...snapshot,
                        techniques: nextTechniques,
                      },
                      `Đã lưu ${moves.length} chiêu thức của ${item.name} vào MVU.`,
                    );
                  };

                  return (
                    <div
                      key={key}
                      className={`overflow-hidden rounded-2xl border transition-colors duration-150 ${glowClass}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedKey(expanded ? null : key)
                        }
                        aria-expanded={expanded}
                        className="flex min-h-[56px] w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-sm font-semibold text-white">
                              {item.name}
                            </span>
                            {qualityInfo ? (
                              <span
                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getQualityBadgeClass(
                                  qualityInfo.tier,
                                )}`}
                              >
                                {qualityInfo.label}
                              </span>
                            ) : null}
                            {item.mastery ? (
                              <span
                                className={`text-xs font-medium tabular-nums ${accentText}`}
                              >
                                {item.mastery}
                              </span>
                            ) : null}
                          </div>

                          {metaTokens.length > 0 && (
                            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-slate-400">
                              {metaTokens.map((tok, tIdx) => (
                                <span
                                  key={`${key}_tok_${tIdx}`}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  {tIdx > 0 && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  <span
                                    className={
                                      tIdx === 1
                                        ? 'font-medium text-slate-200'
                                        : 'text-slate-300/90'
                                    }
                                  >
                                    {tok}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Layer / Cultivation Progress Bar */}
                          {layerProg && (
                            <div className="mt-2">
                              <div className="mb-1 flex items-center justify-between text-[10.5px] text-slate-400 tabular-nums">
                                <span>Tầng tu luyện</span>
                                <span className={`font-semibold ${accentText}`}>
                                  Tầng {layerProg.current}/{layerProg.max} ({layerProg.pct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                                <div
                                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${theme.layerBarGradient}`}
                                  style={{ width: `${layerProg.pct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Fragment / Tàn Quyển Progress Bar */}
                          {fragProg && (
                            <div className="mt-2">
                              <div className="mb-1 flex items-center justify-between text-[10.5px] text-slate-400 tabular-nums">
                                <span>Tàn Quyển / Mảnh ghép</span>
                                <span className="font-semibold text-amber-200">
                                  {fragProg.current}/{fragProg.max} mảnh · {fragProg.stage}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                                <div
                                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${theme.fragmentBarGradient}`}
                                  style={{ width: `${fragProg.pct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {item.description && !expanded ? (
                            <p className="mt-1.5 line-clamp-1 text-xs text-slate-400">
                              {item.description}
                            </p>
                          ) : null}
                        </div>
                        <ChevronDown
                          className={`mt-1 h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${
                            expanded ? 'rotate-180 text-slate-200' : ''
                          }`}
                        />
                      </button>

                      {expanded && (
                        <div
                          className={`border-t px-4 py-3 ${theme.drawerSurface}`}
                        >
                          {item.description ? (
                            <p className="text-xs leading-relaxed text-slate-300">
                              {item.description}
                            </p>
                          ) : null}

                          {moves.length > 0 && (
                            <div className={item.description ? 'mt-3' : ''}>
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <Swords className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                                  <span className="text-[11px] font-bold tracking-wide text-slate-200 uppercase">
                                    Chiêu thức bộ này
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                                    ({learnedMoveCount}/{moves.length} đã lĩnh ngộ)
                                  </span>
                                </div>
                                {isSeededMoves && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10.5px] text-slate-400">
                                      Khởi tạo theo bộ võ học
                                    </span>
                                    {onUpdateSnapshot && snapshot && (
                                      <button
                                        type="button"
                                        onClick={handlePersistSeededMoves}
                                        className="rounded-lg bg-white/[0.06] px-2 py-1 text-[10.5px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.10] transition-colors hover:bg-white/[0.12]"
                                      >
                                        Lưu vào MVU
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                {moves.map((mv, mvIdx) => {
                                  const moveKey = `${key}_mv_${mvIdx}_${mv.name}`;
                                  const moveExpanded =
                                    expandedMoveKey === moveKey;
                                  const moveAction = buildMoveQuickAction(
                                    item.name,
                                    mv,
                                    displayName,
                                    flavor,
                                  );
                                  const statusLabel =
                                    mv.status ||
                                    (moveAction.tone === 'learned'
                                      ? 'Đã lĩnh ngộ'
                                      : moveAction.tone === 'training'
                                        ? 'Đang rèn luyện'
                                        : 'Chưa mở');
                                  const moveKindLabel =
                                    mv.kind ||
                                    (flavor === 'western_fantasy'
                                      ? 'Pháp thuật'
                                      : 'Kỹ năng');
                                  const moveDescription =
                                    mv.description?.trim() || '';

                                  return (
                                    <div
                                      key={moveKey}
                                      className={`overflow-hidden rounded-xl border transition-colors ${
                                        moveExpanded
                                          ? 'border-white/[0.16] bg-white/[0.04]'
                                          : 'border-white/[0.07] bg-black/25'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2 px-2.5 py-2">
                                        <button
                                          type="button"
                                          aria-expanded={moveExpanded}
                                          onClick={() =>
                                            setExpandedMoveKey(
                                              moveExpanded ? null : moveKey,
                                            )
                                          }
                                          className="flex min-w-0 flex-1 items-start gap-2 rounded-lg py-0.5 text-left transition-colors"
                                        >
                                          <ChevronDown
                                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                                              moveExpanded
                                                ? 'rotate-180 text-slate-200'
                                                : 'text-slate-500'
                                            }`}
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <span
                                                className={`text-xs font-semibold ${
                                                  moveAction.tone === 'locked'
                                                    ? 'text-slate-300'
                                                    : 'text-white'
                                                }`}
                                              >
                                                {mv.name}
                                              </span>
                                              {mv.kind ? (
                                                <span
                                                  className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getMoveKindBadgeClass(
                                                    mv.kind,
                                                  )}`}
                                                >
                                                  {mv.kind}
                                                </span>
                                              ) : null}
                                              <span
                                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${getMoveStatusBadgeClass(
                                                  moveAction.tone,
                                                )}`}
                                              >
                                                {statusLabel}
                                              </span>
                                            </div>
                                            {!moveExpanded && moveDescription ? (
                                              <p className="mt-1 line-clamp-1 text-[11px] leading-snug text-slate-400">
                                                {moveDescription}
                                              </p>
                                            ) : null}
                                          </div>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onInjectAction(moveAction.prompt);
                                          }}
                                          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 text-[11px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.10] transition-colors hover:bg-white/[0.12] active:scale-[0.98]"
                                        >
                                          <Send className="h-2.5 w-2.5 shrink-0" />
                                          <span>{moveAction.label}</span>
                                        </button>
                                      </div>

                                      {moveExpanded && (
                                        <div className="space-y-2 border-t border-white/[0.08] bg-black/30 px-3 py-2.5">
                                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-slate-400">
                                                Loại chiêu:
                                              </span>
                                              <span
                                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getMoveKindBadgeClass(
                                                  moveKindLabel,
                                                )}`}
                                              >
                                                {moveKindLabel}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-slate-400">
                                                Trạng thái:
                                              </span>
                                              <span
                                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${getMoveStatusBadgeClass(
                                                  moveAction.tone,
                                                )}`}
                                              >
                                                {statusLabel}
                                              </span>
                                            </div>
                                          </div>

                                          <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
                                            <div className="mb-1 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                                              Hiệu ứng chi tiết
                                            </div>
                                            <p className="text-[11.5px] leading-relaxed whitespace-pre-line text-slate-200">
                                              {moveDescription ||
                                                'Chưa ghi nhận mô tả hiệu ứng chi tiết cho chiêu thức này.'}
                                            </p>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {actions.map((act) => (
                              <button
                                key={act.id}
                                type="button"
                                onClick={() => onInjectAction(act.prompt)}
                                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-transform duration-150 active:scale-[0.98] ${
                                  act.primary
                                    ? primaryActionBtnClass
                                    : 'bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/[0.10] hover:bg-white/[0.11]'
                                }`}
                              >
                                <Send className="h-3 w-3 shrink-0" />
                                <span>{act.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : activeTab === 'inventory' ? (
            <div className="space-y-4">
              {/* Owned Assets & Balance block inside Inventory tab for modern_life & western_fantasy */}
              {(flavor === 'modern_life' || flavor === 'western_fantasy') && (
                <div className={`rounded-2xl border p-3.5 space-y-2.5 ${theme.cardSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-100">
                      <Briefcase className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                      <span>
                        {flavor === 'modern_life'
                          ? 'Số Dư & Tài Sản Sở Hữu'
                          : 'Ngân Khố & Tài Sản Lãnh Địa'}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-amber-200">
                      {inferredCurrency}
                    </span>
                  </div>
                  {(() => {
                    const ownedAssets =
                      flavor === 'modern_life'
                        ? snapshot.modernLife?.assets || []
                        : snapshot.fantasy?.assets || [];
                    if (ownedAssets.length === 0) {
                      return (
                        <p className="text-xs text-slate-400">
                          {flavor === 'modern_life'
                            ? 'Chưa ghi nhận bất động sản, xe cộ, thiết bị công việc hay cổ phần sở hữu.'
                            : 'Chưa ghi nhận trang viên, tháp ma pháp, cửa hiệu, tàu bay hay khế ước lãnh địa.'}
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {ownedAssets.map((asset, idx) => (
                          <span
                            key={`inv-asset-${idx}-${asset}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-black/25 px-2.5 py-1 text-xs font-medium text-slate-100"
                          >
                            <Building2 className={`h-3 w-3 shrink-0 ${accentText}`} />
                            <span>{asset}</span>
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Dedicated Section: Trang Bị & Phong Vật Chí (PVC) — 5 slots with quality glow */}
              <div
                className={`overflow-hidden rounded-2xl border ${theme.cardSurface}`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
                    <h3 className="text-xs font-bold tracking-wide text-slate-100">
                      {flavor === 'modern_life'
                        ? 'Trang Phục, Thiết Bị & Phương Tiện Đang Dùng'
                        : flavor === 'western_fantasy'
                          ? 'Trang Bị, Thú Cưỡi & Thánh Vật Đang Dùng'
                          : 'Trang Bị & Phong Vật Chí (PVC)'}
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                    {equippedCount}/5 ô
                  </span>
                </div>

                <div className="space-y-2 p-2.5 sm:p-3">
                  {MVU_EQUIPMENT_SLOT_KEYS.map((slotKey) => {
                    const slotMeta = getMvuEquipmentSlotMeta(slotKey, flavor);
                    const SlotIcon = getEquipmentSlotIcon(slotKey);
                    const equipped = equipment[slotKey] || null;
                    const isPicking = pickingSlot === slotKey;

                    const wuxiaMountProfile =
                      isWuxia && slotKey === 'mount' && equipped
                        ? resolveWuxiaMountProfile(
                            equipped.name,
                            equipped.effect,
                          )
                        : null;
                    const wuxiaPetProfile =
                      isWuxia && slotKey === 'pet' && equipped
                        ? resolveWuxiaPetProfile(equipped.name, equipped.effect)
                        : null;

                    const qualityInfo = equipped
                      ? resolveMvuQualityTier(
                          equipped.quality ||
                            wuxiaMountProfile?.defaultQuality ||
                            wuxiaPetProfile?.defaultQuality,
                          `${equipped.name} ${equipped.effect || ''}`,
                        )
                      : null;

                    const matchingBagEntries = inventory
                      .map((invItem, invIdx) => ({ invItem, invIdx }))
                      .filter(
                        ({ invItem }) =>
                          inferEquipmentSlotFromItem(invItem) === slotKey,
                      );

                    const pickerCandidates =
                      matchingBagEntries.length > 0
                        ? matchingBagEntries
                        : inventory.map((invItem, invIdx) => ({
                            invItem,
                            invIdx,
                          }));

                    const trimmedEquippedEffect = (
                      equipped?.effect || ''
                    ).trim();
                    const activeProfileSkillDesc =
                      wuxiaMountProfile?.skillDescription ||
                      wuxiaPetProfile?.skillDescription ||
                      '';
                    const showSeparateEffectLine =
                      Boolean(trimmedEquippedEffect) &&
                      (!activeProfileSkillDesc ||
                        !trimmedEquippedEffect
                          .toLowerCase()
                          .includes(
                            activeProfileSkillDesc.slice(0, 32).toLowerCase(),
                          ));

                    return (
                      <div
                        key={slotKey}
                        className={`rounded-xl border px-3 py-2.5 transition-colors duration-150 sm:px-3.5 ${
                          equipped && qualityInfo
                            ? getQualityGlowCardClass(qualityInfo.tier)
                            : 'border-white/[0.06] bg-black/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <div
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${
                                equipped && qualityInfo
                                  ? getQualityIconRingClass(qualityInfo.tier)
                                  : 'bg-white/[0.04] text-slate-500 ring-white/[0.07]'
                              }`}
                            >
                              <SlotIcon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium text-slate-400">
                                {slotMeta.label}
                              </div>
                              {equipped ? (
                                <>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-semibold text-white">
                                      {equipped.name}
                                    </span>
                                    {qualityInfo ? (
                                      <span
                                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getQualityBadgeClass(
                                          qualityInfo.tier,
                                        )}`}
                                      >
                                        {qualityInfo.label}
                                      </span>
                                    ) : null}
                                  </div>
                                  {wuxiaMountProfile ? (
                                    <div className="mt-0.5 text-[11px] font-medium text-amber-200/85">
                                      {wuxiaMountProfile.tierLabel} ·{' '}
                                      {wuxiaMountProfile.speedBonus}
                                    </div>
                                  ) : wuxiaPetProfile ? (
                                    <div className="mt-0.5 text-[11px] font-medium text-teal-200/85">
                                      Linh Sủng Cửu Âm ·{' '}
                                      {wuxiaPetProfile.specialtyLabel}
                                    </div>
                                  ) : null}
                                  {showSeparateEffectLine ? (
                                    <p className="mt-0.5 text-[11.5px] leading-snug text-slate-300/90">
                                      {trimmedEquippedEffect}
                                    </p>
                                  ) : null}
                                </>
                              ) : (
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {slotMeta.emptyHint}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                            {equipped ? (
                              onUpdateSnapshot && (
                                <button
                                  type="button"
                                  onClick={() => handleUnequipSlot(slotKey)}
                                  className="inline-flex min-h-[32px] items-center rounded-lg bg-rose-500/14 px-2.5 text-[11px] font-semibold text-rose-200 ring-1 ring-inset ring-rose-400/32 transition-colors hover:bg-rose-500/24 active:scale-[0.98]"
                                >
                                  Tháo ra
                                </button>
                              )
                            ) : (
                              onUpdateSnapshot && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPicking = isPicking
                                      ? null
                                      : slotKey;
                                    setPickingSlot(nextPicking);
                                    if (!nextPicking) {
                                      setShowMountPetGuide(null);
                                    }
                                  }}
                                  className={`inline-flex min-h-[32px] items-center rounded-lg px-2.5 text-[11px] font-semibold transition-colors active:scale-[0.98] ${
                                    isPicking
                                      ? 'bg-white/[0.12] text-white ring-1 ring-inset ring-white/20'
                                      : primaryActionBtnClass
                                  }`}
                                >
                                  {isPicking ? 'Đóng' : 'Mặc / Đeo'}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {/* Cửu Âm Mount signature skill + instant quick actions */}
                        {equipped && wuxiaMountProfile && (
                          <div className="mt-2.5 space-y-2 border-t border-white/[0.07] pt-2.5">
                            <div className="rounded-lg border border-amber-400/20 bg-amber-950/25 px-2.5 py-2">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                                <Wind className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                <span>
                                  Kỹ năng Tọa Kỵ · {wuxiaMountProfile.skillName}
                                </span>
                              </div>
                              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300/90">
                                {wuxiaMountProfile.skillDescription}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(
                                    wuxiaMountProfile.buildQuickActionPrompt(
                                      displayName,
                                      equipped.name,
                                      destiny?.location,
                                    ),
                                  )
                                }
                                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors active:scale-[0.98] ${primaryActionBtnClass}`}
                              >
                                <Send className="h-3 w-3 shrink-0" />
                                <span>
                                  {wuxiaMountProfile.quickActionLabel}
                                </span>
                              </button>
                              {showMapTab && (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('map')}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-white/[0.06] px-3 text-xs font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.11] transition-colors hover:bg-white/[0.11] active:scale-[0.98]"
                                >
                                  <MapIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                  <span>Phi ngựa trên Bản Đồ</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Cửu Âm Pet signature skill + instant quick actions */}
                        {equipped && wuxiaPetProfile && (
                          <div className="mt-2.5 space-y-2 border-t border-white/[0.07] pt-2.5">
                            <div className="rounded-lg border border-teal-400/20 bg-teal-950/25 px-2.5 py-2">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200">
                                <PawPrint className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                                <span>
                                  Kỹ năng Linh Sủng ·{' '}
                                  {wuxiaPetProfile.skillName}
                                </span>
                              </div>
                              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300/90">
                                {wuxiaPetProfile.skillDescription}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(
                                    wuxiaPetProfile.buildQuickActionPrompt(
                                      displayName,
                                      equipped.name,
                                      destiny?.location,
                                    ),
                                  )
                                }
                                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors active:scale-[0.98] ${primaryActionBtnClass}`}
                              >
                                <Send className="h-3 w-3 shrink-0" />
                                <span>{wuxiaPetProfile.quickActionLabel}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(
                                    `${displayName} khẽ huýt sáo gọi ${equipped.name} lại gần vuốt ve thưởng thức ăn, để nó sát cánh cảnh giới quanh ${destiny?.location || 'khu vực hiện tại'}.`,
                                  )
                                }
                                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-white/[0.06] px-3 text-xs font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.11] transition-colors hover:bg-white/[0.11] active:scale-[0.98]"
                              >
                                <PawPrint className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                                <span>Gọi tương tác</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Compact inline equip picker when tapping "Mặc / Đeo" on an empty slot */}
                        {isPicking && !equipped && (
                          <div
                            className={`mt-2.5 space-y-2.5 rounded-xl border p-2.5 ${theme.drawerSurface}`}
                          >
                            {pickerCandidates.length === 0 ? (
                              <p className="text-[11.5px] text-slate-400">
                                Hành trang hiện chưa có món phù hợp để mặc / đeo
                                vào ô {slotMeta.shortLabel}.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-medium text-slate-400">
                                  {matchingBagEntries.length > 0
                                    ? `Chọn món phù hợp cho ô ${slotMeta.shortLabel}:`
                                    : `Chọn từ Hành Trang để đeo vào ô ${slotMeta.shortLabel}:`}
                                </div>
                                {pickerCandidates.map(({ invItem, invIdx }) => {
                                  const q = resolveMvuQualityTier(
                                    invItem.quality,
                                    `${invItem.name} ${invItem.effect || ''}`,
                                  );
                                  return (
                                    <button
                                      key={`pick_${slotKey}_${invIdx}_${invItem.name}`}
                                      type="button"
                                      onClick={() =>
                                        handleEquipInventoryItem(
                                          invItem,
                                          invIdx,
                                          slotKey,
                                        )
                                      }
                                      className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-left transition-colors hover:bg-white/[0.09]"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="truncate text-xs font-semibold text-white">
                                            {invItem.name}
                                          </span>
                                          <span
                                            className={`inline-flex rounded px-1.5 py-0.5 text-[9.5px] font-semibold ring-1 ring-inset ${getQualityBadgeClass(
                                              q.tier,
                                            )}`}
                                          >
                                            {q.label}
                                          </span>
                                        </div>
                                      </div>
                                      <span
                                        className={`shrink-0 text-[11px] font-semibold ${accentText}`}
                                      >
                                        Mặc / Đeo
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Collapsible Cửu Âm Mount / Pet Lore Catalog inside empty picker */}
                            {isWuxia &&
                              (slotKey === 'mount' || slotKey === 'pet') && (
                                <div className="border-t border-white/[0.07] pt-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowMountPetGuide((cur) =>
                                        cur === slotKey ? null : slotKey,
                                      )
                                    }
                                    className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.08]"
                                  >
                                    <span className="flex items-center gap-1.5">
                                      <Sparkles
                                        className={`h-3.5 w-3.5 shrink-0 ${
                                          slotKey === 'mount'
                                            ? 'text-amber-300'
                                            : 'text-teal-300'
                                        }`}
                                      />
                                      <span>
                                        {slotKey === 'mount'
                                          ? `Cẩm nang Tọa Kỵ Cửu Âm (${WUXIA_MOUNT_CATALOG.length} nhóm)`
                                          : `Cẩm nang Linh Sủng Cửu Âm (${WUXIA_PET_CATALOG.length} nhóm)`}
                                      </span>
                                    </span>
                                    <ChevronDown
                                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                                        showMountPetGuide === slotKey
                                          ? 'rotate-180 text-slate-200'
                                          : ''
                                      }`}
                                    />
                                  </button>

                                  {showMountPetGuide === slotKey && (
                                    <div className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-0.5">
                                      {slotKey === 'mount'
                                        ? WUXIA_MOUNT_CATALOG.map((m) => (
                                            <div
                                              key={m.id}
                                              className="rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-2"
                                            >
                                              <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                  <div className="text-xs font-semibold text-white">
                                                    {m.canonicalName}
                                                  </div>
                                                  <div className="mt-0.5 text-[10.5px] font-medium text-amber-200/85">
                                                    {m.tierLabel} ·{' '}
                                                    {m.speedBonus}
                                                  </div>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onInjectAction(
                                                      `${displayName} dò hỏi thương nhân mã phường / dịch trạm tại ${destiny?.location || 'khu vực hiện tại'} để tìm mua hoặc truy tung kỳ ngộ sở hữu tọa kỵ ${m.examples[0] || m.canonicalName} (${m.skillName}).`,
                                                    )
                                                  }
                                                  className="inline-flex min-h-[30px] shrink-0 items-center whitespace-nowrap rounded-lg bg-amber-500/18 px-2 text-[10.5px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/35 transition-colors hover:bg-amber-500/28"
                                                >
                                                  Tìm mua / Truy tung
                                                </button>
                                              </div>
                                              {m.examples.length > 0 && (
                                                <div className="mt-1 text-[10.5px] text-slate-400">
                                                  Tiêu biểu:{' '}
                                                  {m.examples.join(' · ')}
                                                </div>
                                              )}
                                              <p className="mt-1 text-[11px] leading-snug text-slate-300/90">
                                                <span className="font-semibold text-amber-200/90">
                                                  {m.skillName}:
                                                </span>{' '}
                                                {m.skillDescription}
                                              </p>
                                            </div>
                                          ))
                                        : WUXIA_PET_CATALOG.map((p) => (
                                            <div
                                              key={p.id}
                                              className="rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-2"
                                            >
                                              <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                  <div className="text-xs font-semibold text-white">
                                                    {p.canonicalName}
                                                  </div>
                                                  <div className="mt-0.5 text-[10.5px] font-medium text-teal-200/85">
                                                    {p.specialtyLabel}
                                                  </div>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onInjectAction(
                                                      `${displayName} tìm kiếm thương nhân trân thú hoặc lần theo manh mối kỳ ngộ quanh ${destiny?.location || 'khu vực hiện tại'} để thu phục linh sủng ${p.examples[0] || p.canonicalName} (${p.skillName}).`,
                                                    )
                                                  }
                                                  className="inline-flex min-h-[30px] shrink-0 items-center whitespace-nowrap rounded-lg bg-teal-500/18 px-2 text-[10.5px] font-semibold text-teal-100 ring-1 ring-inset ring-teal-400/35 transition-colors hover:bg-teal-500/28"
                                                >
                                                  Tìm thu phục
                                                </button>
                                              </div>
                                              {p.examples.length > 0 && (
                                                <div className="mt-1 text-[10.5px] text-slate-400">
                                                  Tiêu biểu:{' '}
                                                  {p.examples.join(' · ')}
                                                </div>
                                              )}
                                              <p className="mt-1 text-[11px] leading-snug text-slate-300/90">
                                                <span className="font-semibold text-teal-200/90">
                                                  {p.skillName}:
                                                </span>{' '}
                                                {p.skillDescription}
                                              </p>
                                            </div>
                                          ))}
                                    </div>
                                  )}
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Bag Inventory List */}
              <div>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-300">
                    Túi Hành Trang ({inventory.length})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Chạm món để mặc/đeo hoặc điền hành động
                  </span>
                </div>

                {inventory.length === 0 ? (
                  <div className={`rounded-2xl border px-4 py-5 text-center text-xs text-slate-400 ${theme.cardSurface}`}>
                    {emptyInventoryText}
                  </div>
                ) : (
                  <div className={`divide-y divide-white/[0.07] rounded-2xl border ${theme.cardSurface}`}>
                    {inventory.map((item, idx) => {
                      const key = `inv_${idx}_${item.name}`;
                      const expanded = expandedKey === key;
                      const actions = buildInventoryQuickActions(
                        item,
                        displayName,
                        flavor,
                      );
                      const equipSlot = inferEquipmentSlotFromItem(item);
                      const hasExplicitQuality = Boolean(item.quality?.trim());
                      const qualityInfo =
                        hasExplicitQuality || equipSlot
                          ? resolveMvuQualityTier(
                              item.quality,
                              `${item.name} ${item.effect || ''}`,
                            )
                          : null;

                      return (
                        <div key={key}>
                          <div className="flex min-h-[52px] items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-white/[0.035]">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedKey(expanded ? null : key)
                              }
                              aria-expanded={expanded}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-semibold text-white">
                                    {item.name}
                                  </span>
                                  {qualityInfo ? (
                                    <span
                                      className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getQualityBadgeClass(
                                        qualityInfo.tier,
                                      )}`}
                                    >
                                      {qualityInfo.label}
                                    </span>
                                  ) : null}
                                </div>
                                {item.quantity ? (
                                  <span
                                    className={`shrink-0 text-xs font-semibold tabular-nums ${accentText}`}
                                  >
                                    {item.quantity}
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-400">
                                {item.category ? (
                                  <span className="text-slate-300/90">
                                    {item.category}
                                  </span>
                                ) : null}
                                {item.category && item.effect ? (
                                  <span aria-hidden="true">·</span>
                                ) : null}
                                {item.effect ? (
                                  <span
                                    className={expanded ? '' : 'line-clamp-1'}
                                  >
                                    {item.effect}
                                  </span>
                                ) : null}
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-1 pt-0.5">
                              {onUpdateSnapshot && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteInventoryItem(item, idx);
                                  }}
                                  aria-label={`Xóa ${item.name} khỏi Hành Trang`}
                                  title="Xóa vật phẩm này khỏi Hành Trang"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedKey(expanded ? null : key)
                                }
                                aria-label={
                                  expanded ? 'Thu gọn' : 'Mở chi tiết vật phẩm'
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                              >
                                <ChevronDown
                                  className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                                    expanded ? 'rotate-180 text-slate-200' : ''
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          {expanded && (
                            <div className={`border-t px-4 py-3 ${theme.drawerSurface}`}>
                              {item.effect ? (
                                <p className="text-xs leading-relaxed text-slate-300">
                                  {item.effect}
                                </p>
                              ) : null}
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                {equipSlot && onUpdateSnapshot && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEquipInventoryItem(
                                        item,
                                        idx,
                                        equipSlot,
                                      )
                                    }
                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-violet-500/22 px-3 text-xs font-semibold text-violet-100 ring-1 ring-inset ring-violet-400/45 transition-colors hover:bg-violet-500/32 active:scale-[0.98]"
                                  >
                                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                                    <span>
                                      Mặc / Đeo (
                                      {
                                        getMvuEquipmentSlotMeta(
                                          equipSlot,
                                          flavor,
                                        ).shortLabel
                                      }
                                      )
                                    </span>
                                  </button>
                                )}
                                {actions.map((act) => (
                                  <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => onInjectAction(act.prompt)}
                                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors active:scale-[0.98] ${
                                      act.primary
                                        ? primaryActionBtnClass
                                        : 'bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/[0.10] hover:bg-white/[0.11]'
                                    }`}
                                  >
                                    <Send className="h-3 w-3 shrink-0" />
                                    <span>{act.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'rumors' && showRumorsTab ? (
            <div className="space-y-3">
              {/* Genre-adapted notice-board header */}
              <div
                className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 ${theme.noticeCard}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Megaphone
                      className={`h-3.5 w-3.5 shrink-0 ${accentText}`}
                    />
                    <h3 className="text-xs font-bold tracking-wide text-slate-100">
                      {isXianxia ? 'Cáo Thị · Tin Đồn Tu Chân' : 'Cáo Thị · Tin Đồn Giang Hồ'}
                    </h3>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-slate-400">
                    {isXianxia
                      ? 'Đấu giá hội linh bảo, bí cảnh mở cửa, tông môn đại hội, thiên kiêu dị động & dị biến thiên địa.'
                      : 'Phong thanh tửu lâu, sự kiện võ lâm, đấu giá hội, tàn quyển bí kíp, truy nã & biến động thế lực.'}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-slate-400 tabular-nums">
                  {rumors.length}/6 tin
                </span>
              </div>

              {rumors.length === 0 ? (
                <div
                  className={`rounded-2xl border px-4 py-6 text-center ${theme.cardSurface}`}
                >
                  <p className="text-xs leading-relaxed text-slate-400">
                    {isXianxia
                      ? 'Chưa có tin tức hay phong thanh tu chân giới nào được ghi nhận ở trang này. AI sẽ tự động cập nhật khi thế giới xuất hiện đấu giá hội, bí cảnh hoặc biến động tông môn.'
                      : 'Chưa có tin đồn giang hồ nào được ghi nhận ở trang này. AI sẽ tự động cập nhật khi xuất hiện sự kiện võ lâm, đấu giá hội, bí kíp, truy nã hoặc biến động môn phái.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onInjectAction(
                        isXianxia
                          ? `${displayName} ghé qua phường thị gần nhất, ngồi nghe các tán tu bàn tán để dò la những tin tức và tin đồn mới nhất trong tu chân giới.`
                          : `${displayName} ghé vào tửu lâu náo nhiệt nhất gần đây, gọi một bình rượu rồi lắng tai nghe ngóng các tin đồn phong thanh mới nhất trong giang hồ.`,
                      )
                    }
                    className={`mt-3.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-transform duration-150 active:scale-[0.98] ${primaryActionBtnClass}`}
                  >
                    <Send className="h-3 w-3 shrink-0" />
                    <span>
                      {isXianxia
                        ? 'Ra phường thị nghe ngóng tin tức'
                        : 'Ghé tửu lâu nghe ngóng phong thanh'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rumors.map((item, idx) => {
                    const key = `rumor_${idx}_${item.title}`;
                    const expanded = expandedKey === key;
                    const tone = resolveMvuRumorStatusTone(item.status);
                    const StatusIcon = getRumorStatusIcon(tone);
                    const actions = buildRumorQuickActions(
                      item,
                      displayName,
                      flavor,
                    );
                    const primaryAct = actions[0];
                    const isHot = tone === 'hot';
                    return (
                      <div
                        key={key}
                        className={`overflow-hidden rounded-2xl border transition-colors duration-150 ${
                          isHot
                            ? 'border-rose-400/45 bg-gradient-to-br from-rose-500/[0.08] via-black/25 to-amber-500/[0.05] shadow-[0_0_14px_rgba(244,63,94,0.14)]'
                            : theme.noticeCard
                        }`}
                      >
                        <div className="px-4 py-3 transition-colors hover:bg-white/[0.03]">
                          <div className="flex items-start justify-between gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedKey(expanded ? null : key)
                              }
                              aria-expanded={expanded}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${getRumorStatusBadgeClass(
                                    tone,
                                  )}`}
                                >
                                  <StatusIcon className="h-3 w-3 shrink-0" />
                                  <span>{item.status || 'Chưa xác thực'}</span>
                                </span>
                                <span className="text-sm font-semibold leading-snug text-white">
                                  {item.title}
                                </span>
                              </div>

                              <div className="mt-1.5 flex items-center gap-1 text-[11.5px] text-slate-400">
                                <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                <span className="truncate">{item.source}</span>
                              </div>

                              {item.content ? (
                                <p
                                  className={`mt-1.5 text-xs leading-relaxed text-slate-300/90 ${
                                    expanded ? '' : 'line-clamp-2'
                                  }`}
                                >
                                  {item.content}
                                </p>
                              ) : null}
                            </button>

                            <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onInjectAction(primaryAct.prompt)
                                }
                                title="Điền nhanh hành động dò la tin đồn này vào khung nhập"
                                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-transform duration-150 active:scale-[0.97] ${primaryActionBtnClass}`}
                              >
                                <Send className="h-3 w-3 shrink-0" />
                                <span>Dò la</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedKey(expanded ? null : key)
                                }
                                aria-label={
                                  expanded
                                    ? 'Thu gọn tin đồn'
                                    : 'Mở rộng tin đồn'
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                              >
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                    expanded ? 'rotate-180 text-slate-200' : ''
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        </div>

                        {expanded && (
                          <div
                            className={`border-t px-4 py-3 ${theme.drawerSurface}`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              {actions.map((act) => (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => onInjectAction(act.prompt)}
                                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-transform duration-150 active:scale-[0.98] ${
                                    act.primary
                                      ? primaryActionBtnClass
                                      : 'bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/[0.10] hover:bg-white/[0.11]'
                                  }`}
                                >
                                  <Send className="h-3 w-3 shrink-0" />
                                  <span>{act.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : livingRelations.length === 0 && deceasedRelations.length === 0 ? (
            <div
              className={`rounded-2xl border px-4 py-6 text-center text-xs text-slate-400 ${theme.cardSurface}`}
            >
              {emptyRelationsText}
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Living NPCs & Active Factions */}
              {livingRelations.length === 0 ? (
                <div
                  className={`rounded-2xl border px-4 py-5 text-center text-xs text-slate-400 ${theme.cardSurface}`}
                >
                  Hiện chưa còn nhân vật sống nào trong danh sách Nhân Mạch.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {livingRelations.map((item, idx) => {
                    const key = `rel_${idx}_${item.name}`;
                    const expanded = expandedKey === key;
                    const actions = buildRelationQuickActions(
                      item,
                      displayName,
                      flavor,
                    );
                    const score =
                      item.affinity !== undefined
                        ? item.affinity
                        : parseMvuAffinity(undefined, item.attitude);
                    const affMeta =
                      score !== undefined ? getMvuAffinityMeta(score) : null;
                    const affStyle = affMeta
                      ? getAffinityBarStyle(affMeta.tone)
                      : null;
                    const factionBadge = item.faction || item.kind || '';
                    const subMeta = [item.realm, item.location].filter(Boolean);

                    return (
                      <div
                        key={key}
                        className={`overflow-hidden rounded-2xl border transition-colors duration-150 ${theme.cardSurface}`}
                      >
                        <div className="px-4 py-3 transition-colors hover:bg-white/[0.03]">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedKey(expanded ? null : key)
                              }
                              aria-expanded={expanded}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-sm font-semibold text-white">
                                  {item.name}
                                </span>
                                {factionBadge ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10.5px] font-medium text-slate-200 ring-1 ring-inset ring-white/[0.10]">
                                    <Shield className="h-2.5 w-2.5 shrink-0 opacity-80" />
                                    <span className="truncate max-w-[160px]">
                                      {factionBadge}
                                    </span>
                                  </span>
                                ) : null}
                              </div>

                              {subMeta.length > 0 ? (
                                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-slate-400">
                                  {item.realm ? (
                                    <span className="text-slate-300/90">
                                      {item.realm}
                                    </span>
                                  ) : null}
                                  {item.realm && item.location ? (
                                    <span aria-hidden="true">·</span>
                                  ) : null}
                                  {item.location ? (
                                    <span className="inline-flex items-center gap-0.5">
                                      <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                      <span>{item.location}</span>
                                    </span>
                                  ) : null}
                                </div>
                              ) : null}

                              {/* Affinity Bar (-100 to +100 centered at 0) */}
                              {score !== undefined && affMeta && affStyle ? (
                                <div className="mt-2">
                                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                                    <span
                                      className={`font-semibold ${affStyle.text}`}
                                    >
                                      {item.attitude?.trim() || affMeta.label}
                                    </span>
                                    <span
                                      className={`font-bold ${affStyle.text}`}
                                    >
                                      Hảo cảm {score > 0 ? `+${score}` : score}
                                    </span>
                                  </div>
                                  <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-inset ring-white/[0.06]">
                                    <div
                                      aria-hidden="true"
                                      className="absolute inset-y-0 left-1/2 w-[1px] bg-white/25"
                                    />
                                    {score >= 0 ? (
                                      <div
                                        className={`absolute inset-y-0 left-1/2 rounded-r-full transition-all duration-300 ${affStyle.bar}`}
                                        style={{
                                          width: `${Math.min(50, (score / 100) * 50)}%`,
                                        }}
                                      />
                                    ) : (
                                      <div
                                        className={`absolute inset-y-0 right-1/2 rounded-l-full transition-all duration-300 ${affStyle.bar}`}
                                        style={{
                                          width: `${Math.min(50, (Math.abs(score) / 100) * 50)}%`,
                                        }}
                                      />
                                    )}
                                  </div>
                                </div>
                              ) : item.attitude ? (
                                <div
                                  className={`mt-1 text-xs font-medium ${getAttitudeToneClass(
                                    item.attitude,
                                  )}`}
                                >
                                  {item.attitude}
                                </div>
                              ) : null}

                              {item.statusNote ? (
                                <p
                                  className={`mt-1.5 text-xs leading-relaxed text-slate-300/90 ${
                                    expanded ? '' : 'line-clamp-2'
                                  }`}
                                >
                                  {item.statusNote}
                                </p>
                              ) : null}
                            </button>

                            <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                              {onUpdateSnapshot && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteRelation(item.name)
                                  }
                                  aria-label={`Xóa ${item.name} khỏi Nhân Mạch`}
                                  title="Xóa NPC này khỏi Nhân Mạch"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedKey(expanded ? null : key)
                                }
                                aria-label={
                                  expanded ? 'Thu gọn' : 'Mở hành động nhanh'
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                              >
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                    expanded ? 'rotate-180 text-slate-200' : ''
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        </div>

                        {expanded && (
                          <div
                            className={`border-t px-4 py-3 ${theme.drawerSurface}`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              {actions.map((act) => (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => onInjectAction(act.prompt)}
                                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-transform duration-150 active:scale-[0.98] ${
                                    act.primary
                                      ? primaryActionBtnClass
                                      : 'bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/[0.10] hover:bg-white/[0.11]'
                                  }`}
                                >
                                  <Send className="h-3 w-3 shrink-0" />
                                  <span>{act.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Collapsible Deceased NPCs Archive (Cố Nhân / Đã Tử Vong) */}
              {deceasedRelations.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25">
                  <button
                    type="button"
                    onClick={() => setShowDeceased((v) => !v)}
                    aria-expanded={showDeceased}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-slate-400 transition-colors hover:bg-white/[0.03] hover:text-slate-200"
                  >
                    <span className="flex items-center gap-2">
                      <Archive className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>
                        Cố Nhân / Đã Tử Vong ({deceasedRelations.length})
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${
                        showDeceased ? 'rotate-180 text-slate-300' : ''
                      }`}
                    />
                  </button>

                  {showDeceased && (
                    <div className="divide-y divide-white/[0.06] border-t border-white/[0.07]">
                      {deceasedRelations.map((item, idx) => (
                        <div
                          key={`dead_${idx}_${item.name}`}
                          className="flex items-start justify-between gap-2.5 px-4 py-2.5 opacity-80"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Skull className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                              <span className="text-xs font-semibold text-slate-300 line-through">
                                {item.name}
                              </span>
                              {item.faction || item.kind ? (
                                <span className="text-[11px] text-slate-500">
                                  · {item.faction || item.kind}
                                </span>
                              ) : null}
                            </div>
                            {item.statusNote ? (
                              <p className="mt-1 text-[11.5px] leading-snug text-slate-400">
                                {item.statusNote}
                              </p>
                            ) : null}
                          </div>
                          {onUpdateSnapshot && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRelation(item.name)}
                              aria-label={`Xóa vĩnh viễn ${item.name}`}
                              title="Xóa khỏi danh sách Cố Nhân"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fixed Inside-Modal Footer */}
        <div
          className={`z-20 flex shrink-0 items-center justify-between gap-2 border-t px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[11px] text-slate-400 sm:px-5 ${theme.footerBg}`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Sparkles className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
            <span className="truncate">
              {activeTab === 'map'
                ? 'Chạm địa danh mở sơ đồ kiến trúc và điền nhanh lệnh di chuyển'
                : activeTab === 'leaderboard'
                  ? 'Chạm cao thủ để khiêu chiến / bái phỏng hoặc đeo danh hiệu Bảng Vàng'
                  : 'Mặc / tháo PVC trực tiếp hoặc chạm mục để điền nhanh hành động'}
            </span>
          </span>
          <span className="hidden shrink-0 text-[10.5px] text-slate-500 sm:inline">
            {theme.themeTagline}
          </span>
        </div>
      </div>

      <MvuPortraitPickerModal
        open={portraitPickerOpen}
        variant="wuxia"
        mcName={displayName}
        currentPortrait={effectivePortrait}
        lobbyAvatarData={mcAvatarData}
        sessionGallery={sessionGallery}
        onClose={() => setPortraitPickerOpen(false)}
        onSelectPortrait={handleSelectPortrait}
      />
    </div>,
    document.body,
  );
}
