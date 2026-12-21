import { useMemo, useState } from 'react';
import {
  Award,
  Backpack,
  BookOpen,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Heart,
  Hourglass,
  Landmark,
  MapPin,
  ScrollText,
  Send,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterStateSnapshot,
  CompanionNpc,
  MvuSnapshot,
  PlayerInfo,
  Turn,
  WorldInfo,
  WorldLorebookEntry,
} from '../types/ark';
import {
  IMMORTAL_COURT_STORAGE_CATEGORIES,
  detectExplicitDynastyTier,
  resolveImmortalCourtState,
  type ImmortalCourtDecree,
  type ImmortalCourtDynastyTier,
  type ImmortalCourtMvuState,
  type ImmortalCourtRelation,
  type ImmortalCourtStorageCategory,
} from '../utils/immortalCourtMvuHelper';
import { ResolvedAvatarImage } from './ResolvedAvatarImage';

export interface ImmortalCourtMvuProps {
  snapshot: MvuSnapshot | null;
  world?: WorldInfo;
  lorebook?: WorldLorebookEntry[];
  player?: PlayerInfo;
  mcName: string;
  mcAvatarData?: string;
  storyDateLabel?: string;
  companionNpcs?: CompanionNpc[];
  characterStates?: CharacterStateSnapshot[];
  turns?: Turn[];
  currentPageIndex?: number;
  sourcePageIndex?: number | null;
  isLiveStream?: boolean;
  onClose: () => void;
  onInjectAction?: (actionText: string) => void;
  onOpenJournal?: () => void;
  journalBadgeCount?: number;
}

type ImmortalCourtTabId = 'identity' | 'court' | 'relations' | 'arts';
type RelationGenderFilter = 'all' | 'male' | 'female';

const DYNASTY_TIERS: readonly ImmortalCourtDynastyTier[] = [
  'Vương Triều',
  'Hoàng Triều',
  'Tiên Triều',
  'Đế Triều',
];

interface CourtPaletteTheme {
  themeName: string;
  outerFrame: string;
  headerBg: string;
  avatarBox: string;
  titleText: string;
  subtitleText: string;
  metaText: string;
  tierBadge: string;
  journalBtn: string;
  journalIcon: string;
  journalBadge: string;
  closeBtn: string;
  tabBarBg: string;
  tabActive: string;
  tabInactive: string;
  tabIconActive: string;
  bannerCard: string;
  eyebrowText: string;
  tierChipActive: string;
  locationText: string;
  locationIcon: string;
  statCard: string;
  statLabel: string;
  statValue: string;
  realmCard: string;
  realmLabel: string;
  realmValue: string;
  rootCard: string;
  rootLabel: string;
  rootValue: string;
  daoCard: string;
  daoLabel: string;
  daoValue: string;
  dragonCard: string;
  dragonPercentBadge: string;
  dragonTrack: string;
  dragonFill: string;
  dragonStageText: string;
  authorityFill: string;
  treasuryCard: string;
  treasuryLabel: string;
  treasuryValue: string;
  legionCard: string;
  legionLabel: string;
  sectCard: string;
  sectCourtText: string;
  sectBarFill: string;
  actionPrimaryBtn: string;
  actionSecondaryBtn: string;
  filterBar: string;
  filterActiveBtn: string;
  emptyBox: string;
  emptyIcon: string;
  relationCardMale: string;
  relationCardFemale: string;
  stanceBadge: string;
  trustText: string;
  trustFill: string;
  artifactCard: string;
  artifactBorder: string;
  artifactHeading: string;
  artifactEquippedBadge: string;
  decreeCard: string;
  decreeBorder: string;
  decreeHeading: string;
  decreeCatBadge: string;
  footerBg: string;
  footerIcon: string;
  footerMotto: string;
}

const COURT_TIER_THEMES: Record<ImmortalCourtDynastyTier, CourtPaletteTheme> = {
  // 1. Vương Triều — Huyền Thanh & Đồng Cổ (Trầm ổn, thành trì, biên cương, quyền mưu sơ khai)
  'Vương Triều': {
    themeName: 'Huyền Thanh · Đồng Cổ',
    outerFrame:
      'border-[#b88d54]/42 bg-[#0d131a] text-[#f3ead8] shadow-[0_24px_64px_rgba(4,9,16,0.9)]',
    headerBg:
      'border-[#b88d54]/28 bg-gradient-to-r from-[#101a25] via-[#162331] to-[#1d1812]',
    avatarBox:
      'border-[#cca064]/50 bg-gradient-to-br from-[#273d54]/55 via-[#5c4324]/35 to-[#0d131a]',
    titleText: 'text-[#faf1df]',
    subtitleText: 'text-[#dfc08d]',
    metaText: 'text-[#9aa8b6]',
    tierBadge:
      'border-[#cfa264]/55 bg-gradient-to-r from-[#22364a]/85 to-[#4f3a20]/65 text-[#f6e4c3]',
    journalBtn:
      'border-[#c79a5c]/40 bg-[#b88d54]/14 text-[#f0d8af] hover:border-[#dfb578]/65 hover:bg-[#b88d54]/24 hover:text-white',
    journalIcon: 'text-[#deb374]',
    journalBadge: 'bg-[#c79a5c]/28 text-[#fbf0db]',
    closeBtn:
      'border-[#b88d54]/28 bg-white/[0.06] text-[#d8e0e8] hover:bg-white/[0.14] hover:text-white',
    tabBarBg: 'border-[#b88d54]/22 bg-[#0a1017]',
    tabActive:
      'border-[#cfa264]/55 bg-gradient-to-r from-[#23374d]/80 via-[#1d2e40]/75 to-[#573f21]/50 text-[#faf0dc] shadow-sm',
    tabInactive:
      'border-white/[0.07] bg-white/[0.02] text-[#9eb0c2] hover:bg-white/[0.06] hover:text-[#f2e5cb]',
    tabIconActive: 'text-[#e0b878]',
    bannerCard:
      'border-[#b88d54]/32 bg-gradient-to-br from-[#142130] via-[#101924] to-[#1d1711]',
    eyebrowText: 'text-[#d9ae6e]',
    tierChipActive:
      'border-[#d5a86a]/65 bg-[#b88d54]/24 text-[#faf0dc]',
    locationText: 'text-[#e3c798]',
    locationIcon: 'text-[#d8ab69]',
    statCard: 'border-[#b88d54]/22 bg-[#121a24]/92',
    statLabel: 'text-[#d4aa6d]',
    statValue: 'text-[#f7eedc]',
    realmCard:
      'border-sky-400/28 bg-gradient-to-br from-[#11202d] to-[#13181f]',
    realmLabel: 'text-sky-300',
    realmValue: 'text-sky-100',
    rootCard: 'border-teal-400/22 bg-[#101d21]/92',
    rootLabel: 'text-teal-300',
    rootValue: 'text-teal-100',
    daoCard: 'border-[#c59a5d]/28 bg-[#18171c]/92',
    daoLabel: 'text-[#e0ba82]',
    daoValue: 'text-[#f6ebd7]',
    dragonCard:
      'border-[#c79b5e]/34 bg-gradient-to-br from-[#142231] via-[#111b26] to-[#1f1912]',
    dragonPercentBadge:
      'border-[#d4a96b]/50 bg-[#b88d54]/22 text-[#faf0db]',
    dragonTrack: 'bg-black/50 ring-1 ring-[#b88d54]/25',
    dragonFill: 'bg-gradient-to-r from-[#31587d] via-[#7c947d] to-[#ddb26e]',
    dragonStageText: 'text-[#e2c28e]',
    authorityFill: 'bg-gradient-to-r from-[#6d4c26] via-[#b88a4d] to-[#e7c58a]',
    treasuryCard: 'border-emerald-400/24 bg-[#101c1c]/92',
    treasuryLabel: 'text-emerald-300',
    treasuryValue: 'text-emerald-100',
    legionCard: 'border-[#b88d54]/26 bg-[#17181d]/92',
    legionLabel: 'text-[#e3b97a]',
    sectCard: 'border-[#b88d54]/24 bg-[#121922]/92',
    sectCourtText: 'text-[#e2b979]',
    sectBarFill: 'bg-gradient-to-r from-[#2c5275] via-[#836c45] to-[#ddb26e]',
    actionPrimaryBtn:
      'border-[#cfa264]/42 bg-[#b88d54]/18 text-[#f8ead0] hover:bg-[#b88d54]/28',
    actionSecondaryBtn:
      'border-sky-400/35 bg-sky-500/14 text-sky-100 hover:bg-sky-500/24',
    filterBar: 'border-[#b88d54]/22 bg-[#111922]',
    filterActiveBtn:
      'bg-[#b88d54]/26 text-[#faf0dc] ring-1 ring-[#d4a96b]/50',
    emptyBox: 'border-[#b88d54]/25 bg-[#101821]/85',
    emptyIcon: 'text-[#d6aa6b]/70',
    relationCardMale: 'border-[#b88d54]/22 bg-[#121a24]/90',
    relationCardFemale: 'border-rose-400/24 bg-[#1b151a]/88',
    stanceBadge: 'border-[#b88d54]/25 bg-white/[0.04] text-[#e6c896]',
    trustText: 'text-[#e2bc80]',
    trustFill: 'bg-gradient-to-r from-[#876233] to-[#e0ba7c]',
    artifactCard: 'border-[#b88d54]/24 bg-[#131b24]/92',
    artifactBorder: 'border-[#b88d54]/24',
    artifactHeading: 'text-[#e2bd82]',
    artifactEquippedBadge:
      'border-[#d5a96b]/48 bg-[#b88d54]/22 text-[#fbf0dc]',
    decreeCard:
      'border-[#c49257]/26 bg-gradient-to-br from-[#191d26] to-[#181411]',
    decreeBorder: 'border-[#c49257]/26',
    decreeHeading: 'text-[#e8c38c]',
    decreeCatBadge: 'border-[#cfa264]/40 bg-[#b88d54]/20 text-[#f8ead0]',
    footerBg: 'border-[#b88d54]/22 bg-[#0a1017]',
    footerIcon: 'text-[#deb475]',
    footerMotto: 'text-[#d9af71]',
  },

  // 2. Hoàng Triều — Chu Sa & Minh Hoàng (Uy nghi, long mạch đỉnh thịnh, bách quan chầu lễ)
  'Hoàng Triều': {
    themeName: 'Chu Sa · Minh Hoàng',
    outerFrame:
      'border-amber-400/45 bg-[#160b0a] text-amber-50 shadow-[0_24px_64px_rgba(22,4,4,0.9)]',
    headerBg:
      'border-amber-400/28 bg-gradient-to-r from-[#2c0e0d] via-[#381410] to-[#24120b]',
    avatarBox:
      'border-amber-300/55 bg-gradient-to-br from-red-700/45 via-amber-600/30 to-[#1a0b09]',
    titleText: 'text-amber-50',
    subtitleText: 'text-amber-200',
    metaText: 'text-stone-300/80',
    tierBadge:
      'border-amber-300/65 bg-gradient-to-r from-red-700/55 via-amber-600/38 to-yellow-500/28 text-amber-100',
    journalBtn:
      'border-amber-400/42 bg-amber-500/16 text-amber-100 hover:border-amber-300/65 hover:bg-amber-500/26 hover:text-white',
    journalIcon: 'text-amber-300',
    journalBadge: 'bg-amber-400/28 text-amber-50',
    closeBtn:
      'border-amber-400/28 bg-white/[0.06] text-amber-100/90 hover:bg-white/[0.14] hover:text-white',
    tabBarBg: 'border-amber-500/22 bg-[#120908]',
    tabActive:
      'border-amber-300/60 bg-gradient-to-r from-red-800/62 via-amber-600/32 to-amber-500/24 text-amber-50 shadow-sm',
    tabInactive:
      'border-white/[0.07] bg-white/[0.02] text-stone-300 hover:bg-white/[0.06] hover:text-amber-100',
    tabIconActive: 'text-amber-300',
    bannerCard:
      'border-amber-400/34 bg-gradient-to-br from-[#32120f] via-[#230e0c] to-[#2c170d]',
    eyebrowText: 'text-amber-300',
    tierChipActive:
      'border-amber-300/70 bg-gradient-to-r from-red-700/50 to-amber-500/32 text-amber-50',
    locationText: 'text-amber-200',
    locationIcon: 'text-amber-400',
    statCard: 'border-amber-500/22 bg-[#1f100e]/92',
    statLabel: 'text-amber-300/90',
    statValue: 'text-amber-50',
    realmCard:
      'border-emerald-400/25 bg-gradient-to-br from-[#151e18] to-[#1c110e]',
    realmLabel: 'text-emerald-300',
    realmValue: 'text-emerald-100',
    rootCard: 'border-amber-400/24 bg-[#20130f]/92',
    rootLabel: 'text-amber-300',
    rootValue: 'text-amber-100',
    daoCard: 'border-rose-400/26 bg-[#241113]/92',
    daoLabel: 'text-rose-300',
    daoValue: 'text-rose-100',
    dragonCard:
      'border-amber-400/38 bg-gradient-to-br from-[#351310] via-[#240f0c] to-[#2c190c]',
    dragonPercentBadge:
      'border-amber-300/55 bg-amber-500/24 text-amber-100',
    dragonTrack: 'bg-black/50 ring-1 ring-amber-400/25',
    dragonFill: 'bg-gradient-to-r from-red-700 via-amber-500 to-yellow-300',
    dragonStageText: 'text-amber-200',
    authorityFill: 'bg-gradient-to-r from-red-700 via-amber-500 to-yellow-200',
    treasuryCard: 'border-amber-400/26 bg-[#1f150d]/92',
    treasuryLabel: 'text-amber-300',
    treasuryValue: 'text-amber-100',
    legionCard: 'border-red-500/28 bg-[#251010]/92',
    legionLabel: 'text-red-300',
    sectCard: 'border-amber-500/24 bg-[#1e110f]/92',
    sectCourtText: 'text-amber-300',
    sectBarFill: 'bg-gradient-to-r from-red-700 via-amber-500 to-yellow-300',
    actionPrimaryBtn:
      'border-amber-400/45 bg-gradient-to-r from-red-800/35 to-amber-500/22 text-amber-100 hover:from-red-700/45 hover:to-amber-500/32',
    actionSecondaryBtn:
      'border-emerald-400/35 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25',
    filterBar: 'border-amber-500/22 bg-[#1c0f0d]',
    filterActiveBtn:
      'bg-amber-500/26 text-amber-50 ring-1 ring-amber-400/50',
    emptyBox: 'border-amber-500/26 bg-[#1c0f0d]/85',
    emptyIcon: 'text-amber-300/70',
    relationCardMale: 'border-amber-500/22 bg-[#1f110f]/90',
    relationCardFemale: 'border-rose-400/26 bg-[#241215]/90',
    stanceBadge: 'border-amber-400/26 bg-white/[0.04] text-amber-200',
    trustText: 'text-amber-200',
    trustFill: 'bg-gradient-to-r from-red-600 to-amber-300',
    artifactCard: 'border-amber-400/24 bg-[#20130e]/92',
    artifactBorder: 'border-amber-400/24',
    artifactHeading: 'text-amber-200',
    artifactEquippedBadge:
      'border-amber-300/50 bg-amber-500/24 text-amber-100',
    decreeCard:
      'border-red-500/28 bg-gradient-to-br from-[#2b1110] to-[#1b0e0d]',
    decreeBorder: 'border-red-400/26',
    decreeHeading: 'text-rose-200',
    decreeCatBadge: 'border-red-400/45 bg-red-700/28 text-rose-100',
    footerBg: 'border-amber-500/22 bg-[#120908]',
    footerIcon: 'text-amber-300',
    footerMotto: 'text-amber-300/90',
  },

  // 3. Tiên Triều — Ngọc Bích & Nguyệt Bạch (Thanh tao, siêu phàm thoát tục, tiên khí lượn lờ)
  'Tiên Triều': {
    themeName: 'Ngọc Bích · Nguyệt Bạch',
    outerFrame:
      'border-teal-300/42 bg-[#071415] text-slate-50 shadow-[0_24px_64px_rgba(2,18,22,0.92)]',
    headerBg:
      'border-teal-300/26 bg-gradient-to-r from-[#092121] via-[#0e2a2c] to-[#0f1f2c]',
    avatarBox:
      'border-cyan-200/50 bg-gradient-to-br from-emerald-500/30 via-teal-500/25 to-[#081518]',
    titleText: 'text-slate-50',
    subtitleText: 'text-teal-200',
    metaText: 'text-slate-300/80',
    tierBadge:
      'border-cyan-200/55 bg-gradient-to-r from-emerald-600/38 via-teal-500/30 to-sky-400/25 text-cyan-50',
    journalBtn:
      'border-teal-300/38 bg-teal-500/15 text-teal-100 hover:border-cyan-200/60 hover:bg-teal-500/25 hover:text-white',
    journalIcon: 'text-cyan-200',
    journalBadge: 'bg-teal-400/28 text-cyan-50',
    closeBtn:
      'border-teal-300/28 bg-white/[0.06] text-slate-200 hover:bg-white/[0.14] hover:text-white',
    tabBarBg: 'border-teal-400/20 bg-[#051011]',
    tabActive:
      'border-cyan-200/55 bg-gradient-to-r from-emerald-700/46 via-teal-600/34 to-sky-500/26 text-cyan-50 shadow-sm',
    tabInactive:
      'border-white/[0.07] bg-white/[0.02] text-slate-300 hover:bg-white/[0.06] hover:text-teal-100',
    tabIconActive: 'text-cyan-200',
    bannerCard:
      'border-teal-300/32 bg-gradient-to-br from-[#0b2625] via-[#091d1f] to-[#0f2230]',
    eyebrowText: 'text-teal-300',
    tierChipActive:
      'border-cyan-200/65 bg-teal-500/26 text-cyan-50',
    locationText: 'text-cyan-100',
    locationIcon: 'text-teal-300',
    statCard: 'border-teal-400/20 bg-[#0b1c1d]/92',
    statLabel: 'text-teal-300/90',
    statValue: 'text-slate-50',
    realmCard:
      'border-cyan-300/28 bg-gradient-to-br from-[#0c2529] to-[#0b1b22]',
    realmLabel: 'text-cyan-200',
    realmValue: 'text-cyan-50',
    rootCard: 'border-emerald-300/24 bg-[#0b211c]/92',
    rootLabel: 'text-emerald-300',
    rootValue: 'text-emerald-50',
    daoCard: 'border-sky-300/25 bg-[#0c1c28]/92',
    daoLabel: 'text-sky-200',
    daoValue: 'text-sky-50',
    dragonCard:
      'border-teal-300/34 bg-gradient-to-br from-[#0c2927] via-[#091f22] to-[#102432]',
    dragonPercentBadge:
      'border-cyan-200/50 bg-teal-500/24 text-cyan-50',
    dragonTrack: 'bg-black/50 ring-1 ring-teal-300/25',
    dragonFill: 'bg-gradient-to-r from-emerald-500 via-teal-300 to-sky-100',
    dragonStageText: 'text-teal-200',
    authorityFill: 'bg-gradient-to-r from-teal-600 via-cyan-300 to-slate-100',
    treasuryCard: 'border-emerald-300/24 bg-[#0a1f1b]/92',
    treasuryLabel: 'text-emerald-300',
    treasuryValue: 'text-emerald-50',
    legionCard: 'border-cyan-300/26 bg-[#0b1d26]/92',
    legionLabel: 'text-cyan-200',
    sectCard: 'border-teal-400/22 bg-[#0a1b1d]/92',
    sectCourtText: 'text-cyan-200',
    sectBarFill: 'bg-gradient-to-r from-emerald-500 via-teal-300 to-slate-100',
    actionPrimaryBtn:
      'border-cyan-200/42 bg-teal-500/18 text-cyan-50 hover:bg-teal-500/28',
    actionSecondaryBtn:
      'border-emerald-300/38 bg-emerald-500/15 text-emerald-50 hover:bg-emerald-500/25',
    filterBar: 'border-teal-400/20 bg-[#09191a]',
    filterActiveBtn:
      'bg-teal-500/26 text-cyan-50 ring-1 ring-cyan-200/50',
    emptyBox: 'border-teal-400/24 bg-[#09191b]/85',
    emptyIcon: 'text-teal-300/70',
    relationCardMale: 'border-teal-400/20 bg-[#0b1c1e]/90',
    relationCardFemale: 'border-rose-300/24 bg-[#181620]/88',
    stanceBadge: 'border-cyan-200/26 bg-white/[0.04] text-cyan-100',
    trustText: 'text-cyan-200',
    trustFill: 'bg-gradient-to-r from-teal-500 to-cyan-200',
    artifactCard: 'border-teal-300/22 bg-[#0b1e20]/92',
    artifactBorder: 'border-teal-300/24',
    artifactHeading: 'text-cyan-200',
    artifactEquippedBadge:
      'border-cyan-200/48 bg-teal-500/22 text-cyan-50',
    decreeCard:
      'border-sky-300/24 bg-gradient-to-br from-[#0e222e] to-[#0a181c]',
    decreeBorder: 'border-sky-300/24',
    decreeHeading: 'text-sky-200',
    decreeCatBadge: 'border-cyan-200/40 bg-teal-600/24 text-cyan-50',
    footerBg: 'border-teal-400/20 bg-[#051011]',
    footerIcon: 'text-cyan-200',
    footerMotto: 'text-teal-200/90',
  },

  // 4. Đế Triều / Thánh Triều — Tử Kim & Hắc Diệu (Chí tôn, chấp chưởng chư thiên)
  'Đế Triều': {
    themeName: 'Tử Kim · Hắc Diệu',
    outerFrame:
      'border-yellow-400/45 bg-[#0c0813] text-amber-50 shadow-[0_24px_64px_rgba(10,4,22,0.94)]',
    headerBg:
      'border-yellow-400/28 bg-gradient-to-r from-[#180e28] via-[#231234] to-[#1a111a]',
    avatarBox:
      'border-yellow-300/60 bg-gradient-to-br from-purple-600/42 via-amber-500/32 to-[#0e0916]',
    titleText: 'text-amber-50',
    subtitleText: 'text-yellow-200',
    metaText: 'text-purple-200/75',
    tierBadge:
      'border-yellow-300/70 bg-gradient-to-r from-purple-700/60 via-amber-500/38 to-yellow-400/30 text-yellow-100',
    journalBtn:
      'border-yellow-400/40 bg-purple-600/20 text-yellow-100 hover:border-yellow-300/65 hover:bg-purple-600/32 hover:text-white',
    journalIcon: 'text-yellow-300',
    journalBadge: 'bg-yellow-400/26 text-yellow-50',
    closeBtn:
      'border-purple-400/30 bg-white/[0.06] text-purple-100 hover:bg-white/[0.14] hover:text-white',
    tabBarBg: 'border-purple-400/22 bg-[#09060f]',
    tabActive:
      'border-yellow-300/60 bg-gradient-to-r from-purple-700/52 via-fuchsia-800/34 to-amber-500/28 text-yellow-50 shadow-sm',
    tabInactive:
      'border-white/[0.07] bg-white/[0.02] text-purple-200/75 hover:bg-white/[0.06] hover:text-yellow-100',
    tabIconActive: 'text-yellow-300',
    bannerCard:
      'border-yellow-400/34 bg-gradient-to-br from-[#201132] via-[#140c20] to-[#24190e]',
    eyebrowText: 'text-yellow-300',
    tierChipActive:
      'border-yellow-300/75 bg-gradient-to-r from-purple-700/55 to-amber-500/34 text-yellow-50',
    locationText: 'text-yellow-200',
    locationIcon: 'text-yellow-300',
    statCard: 'border-purple-400/24 bg-[#140e1f]/92',
    statLabel: 'text-yellow-300/90',
    statValue: 'text-amber-50',
    realmCard:
      'border-yellow-400/28 bg-gradient-to-br from-[#1d142a] to-[#1b150e]',
    realmLabel: 'text-yellow-300',
    realmValue: 'text-yellow-100',
    rootCard: 'border-purple-400/26 bg-[#170f24]/92',
    rootLabel: 'text-purple-300',
    rootValue: 'text-purple-100',
    daoCard: 'border-amber-400/28 bg-[#1e1513]/92',
    daoLabel: 'text-amber-300',
    daoValue: 'text-amber-100',
    dragonCard:
      'border-yellow-400/38 bg-gradient-to-br from-[#221236] via-[#150d22] to-[#271b0e]',
    dragonPercentBadge:
      'border-yellow-300/60 bg-purple-600/28 text-yellow-100',
    dragonTrack: 'bg-black/55 ring-1 ring-yellow-400/26',
    dragonFill: 'bg-gradient-to-r from-purple-600 via-amber-400 to-yellow-200',
    dragonStageText: 'text-yellow-200',
    authorityFill: 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-yellow-300',
    treasuryCard: 'border-yellow-400/26 bg-[#1b1511]/92',
    treasuryLabel: 'text-yellow-300',
    treasuryValue: 'text-yellow-100',
    legionCard: 'border-purple-400/28 bg-[#180f24]/92',
    legionLabel: 'text-purple-200',
    sectCard: 'border-purple-400/24 bg-[#140e1e]/92',
    sectCourtText: 'text-yellow-300',
    sectBarFill: 'bg-gradient-to-r from-purple-600 via-amber-400 to-yellow-200',
    actionPrimaryBtn:
      'border-yellow-400/45 bg-gradient-to-r from-purple-700/40 to-amber-500/22 text-yellow-100 hover:from-purple-600/50 hover:to-amber-500/32',
    actionSecondaryBtn:
      'border-purple-400/40 bg-purple-600/18 text-purple-100 hover:bg-purple-600/28',
    filterBar: 'border-purple-400/22 bg-[#130c1d]',
    filterActiveBtn:
      'bg-purple-600/30 text-yellow-100 ring-1 ring-yellow-300/50',
    emptyBox: 'border-purple-400/26 bg-[#130c1d]/85',
    emptyIcon: 'text-yellow-300/70',
    relationCardMale: 'border-purple-400/22 bg-[#140e1f]/90',
    relationCardFemale: 'border-fuchsia-400/26 bg-[#1c1020]/90',
    stanceBadge: 'border-yellow-400/28 bg-white/[0.04] text-yellow-200',
    trustText: 'text-yellow-200',
    trustFill: 'bg-gradient-to-r from-purple-500 to-yellow-300',
    artifactCard: 'border-yellow-400/24 bg-[#181120]/92',
    artifactBorder: 'border-yellow-400/26',
    artifactHeading: 'text-yellow-200',
    artifactEquippedBadge:
      'border-yellow-300/55 bg-purple-600/28 text-yellow-100',
    decreeCard:
      'border-purple-400/28 bg-gradient-to-br from-[#211131] to-[#170f16]',
    decreeBorder: 'border-purple-400/26',
    decreeHeading: 'text-purple-200',
    decreeCatBadge: 'border-yellow-300/45 bg-purple-700/35 text-yellow-100',
    footerBg: 'border-purple-400/22 bg-[#09060f]',
    footerIcon: 'text-yellow-300',
    footerMotto: 'text-yellow-300/90',
  },
};

function getFactionRoleBadgeClass(role: string): string {
  const lower = role.toLocaleLowerCase('vi-VN');
  if (/hoàng\s*thất/.test(lower)) {
    return 'border-amber-400/40 bg-amber-500/18 text-amber-200';
  }
  if (/hậu\s*cung/.test(lower)) {
    return 'border-rose-400/40 bg-rose-500/18 text-rose-200';
  }
  if (/quốc\s*sư/.test(lower)) {
    return 'border-violet-400/40 bg-violet-500/18 text-violet-200';
  }
  if (/tông\s*môn/.test(lower)) {
    return 'border-emerald-400/40 bg-emerald-500/18 text-emerald-200';
  }
  if (/quân\s*đội/.test(lower)) {
    return 'border-red-400/40 bg-red-600/18 text-red-200';
  }
  return 'border-sky-400/35 bg-sky-500/15 text-sky-200';
}

function getDecreeStatusBadgeClass(status: ImmortalCourtDecree['status']): string {
  switch (status) {
    case 'Hoàn thành':
      return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
    case 'Khẩn cấp':
      return 'border-rose-400/45 bg-rose-500/18 text-rose-200';
    case 'Bí mật':
      return 'border-violet-400/40 bg-violet-500/18 text-violet-200';
    default:
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
  }
}

function getInitialChar(name: string): string {
  const match = /[\p{L}\p{N}]/u.exec((name || '').trim());
  return match ? match[0].toLocaleUpperCase('vi-VN') : '?';
}

interface RoleQuickAction {
  label: string;
  prompt: string;
  icon: 'landmark' | 'compass' | 'scroll';
  hasCourtAudienceRight: boolean;
}

function resolveCourtRoleQuickAction(
  data: ImmortalCourtMvuState,
): RoleQuickAction {
  const roleCorpus = `${data.origin || ''} ${data.officialRank || ''}`.toLocaleLowerCase(
    'vi-VN',
  );

  // Thất sủng / hàn sĩ / tán tu / đệ tử mới / ám vệ / quan nhỏ KHÔNG hiện "Thượng triều nghị sự"
  const isRestrictedRole =
    /thất\s*sủng|lãnh\s*cung|giáng\s*biên|biên\s*trấn|chờ\s*cơ\s*hội|hàn\s*sĩ|hàn\s*môn|tán\s*tu|đệ\s*tử|ngoại\s*môn|tạp\s*dịch|ám\s*vệ|trấn\s*ma\s*ti|bách\s*hộ|chính\s*cửu|tòng\s*(?:bát|cửu)|cung\s*phụng|khách\s*khanh|đặc\s*sứ|con\s*tin|lưu\s*lạc|thường\s*dân|phàm\s*nhân/i.test(
      roleCorpus,
    );

  // Chỉ Hoàng đế / Nhiếp chính / Thái tử / Hoàng tử đắc sủng / Tể tướng / Đại thần nắm quyền mới có "Thượng triều nghị sự"
  const isRulerOrHighMinister =
    !isRestrictedRole &&
    (/(?:hoàng\s*đế|nữ\s*đế|thiên\s*tử|quốc\s*chủ|nhiếp\s*chính|giám\s*quốc|thái\s*tử|hoàng\s*tử\s*đắc\s*sủng|thân\s*vương|tể\s*tướng|thừa\s*tướng|thủ\s*phụ|nội\s*các\s*đại\s*học\s*sĩ|quốc\s*sư|thượng\s*thư|đại\s*tướng\s*quân|nhất\s*phẩm|nhị\s*phẩm)/i.test(
      roleCorpus,
    ) ||
      data.courtAuthority >= 65);

  if (isRulerOrHighMinister) {
    return {
      label: 'Thượng triều nghị sự',
      prompt: `${data.name} chỉnh đốn triều phục mang theo quan ấn, tiến điện thượng triều xem xét tấu chương và định đoạt đại sự triều chính.`,
      icon: 'landmark',
      hasCourtAudienceRight: true,
    };
  }

  const isSchemingComebackRole =
    /thất\s*sủng|lãnh\s*cung|giáng\s*biên|chờ\s*cơ\s*hội|thế\s*tử|con\s*tin|lập\s*công|tướng\s*môn/i.test(
      roleCorpus,
    );

  if (isSchemingComebackRole) {
    return {
      label: 'Mưu tính lập công',
      prompt: `${data.name} ngồi bên án thư rà soát thế cục các phe phái trong triều, âm thầm mưu tính bước đi lập công để từng bước xoay chuyển tình cảnh hiện tại.`,
      icon: 'scroll',
      hasCourtAudienceRight: false,
    };
  }

  return {
    label: 'Nghe ngóng phong thanh',
    prompt: `${data.name} kín đáo ra ngoài giao thiệp qua trà lâu, nha môn và các mối quen để nghe ngóng phong thanh biến động mới nhất trong triều dã.`,
    icon: 'compass',
    hasCourtAudienceRight: false,
  };
}

export function ImmortalCourtMvu({
  snapshot,
  world,
  lorebook,
  player,
  mcName,
  mcAvatarData,
  storyDateLabel,
  companionNpcs,
  characterStates,
  turns,
  currentPageIndex,
  sourcePageIndex,
  isLiveStream,
  onClose,
  onInjectAction,
  onOpenJournal,
  journalBadgeCount = 0,
}: ImmortalCourtMvuProps) {
  const [activeTab, setActiveTab] = useState<ImmortalCourtTabId>('identity');
  const [genderFilter, setGenderFilter] = useState<RelationGenderFilter>('all');
  const [storageFilter, setStorageFilter] = useState<
    'all' | ImmortalCourtStorageCategory
  >('all');

  const data = useMemo(
    () =>
      resolveImmortalCourtState({
        snapshot,
        world,
        player,
        mcName,
        companionNpcs,
        characterStates,
        turns,
        lorebook,
      }),
    [
      snapshot,
      world,
      player,
      mcName,
      companionNpcs,
      characterStates,
      turns,
      lorebook,
    ],
  );

  // Tự động chọn 1 trong 4 bộ màu cổ phong dựa trên dynastyTier đã chuẩn hóa
  const activeTier: ImmortalCourtDynastyTier = useMemo(
    () =>
      data.dynastyTier ||
      detectExplicitDynastyTier(data.dynastyName) ||
      detectExplicitDynastyTier(data.courtTier) ||
      'Vương Triều',
    [data.dynastyTier, data.dynastyName, data.courtTier],
  );
  const theme = COURT_TIER_THEMES[activeTier];
  const roleQuickAction = useMemo(
    () => resolveCourtRoleQuickAction(data),
    [data],
  );

  const maleRelations = useMemo(
    () => data.relations.filter((r) => r.gender === 'male'),
    [data.relations],
  );
  const femaleRelations = useMemo(
    () => data.relations.filter((r) => r.gender === 'female'),
    [data.relations],
  );
  const filteredStorageItems = useMemo(
    () =>
      storageFilter === 'all'
        ? data.storageRing
        : data.storageRing.filter((item) => item.category === storageFilter),
    [data.storageRing, storageFilter],
  );

  const syncLabel = isLiveStream
    ? `Trang ${(currentPageIndex ?? 0) + 1} · Trực tiếp`
    : sourcePageIndex !== null &&
        sourcePageIndex !== undefined &&
        sourcePageIndex >= 0
      ? `Đồng bộ Trang ${sourcePageIndex + 1}`
      : `Trang ${(currentPageIndex ?? 0) + 1}`;

  const triggerAction = (promptText: string) => {
    if (!onInjectAction) return;
    onInjectAction(promptText);
    onClose();
  };

  const tabs: Array<{
    id: ImmortalCourtTabId;
    label: string;
    shortLabel: string;
    icon: typeof Crown;
    count?: number;
  }> = [
    {
      id: 'identity',
      label: 'Thân Thế & Tu Vi',
      shortLabel: 'Thân Thế',
      icon: Crown,
    },
    {
      id: 'court',
      label: 'Triều Chính & Khí Vận',
      shortLabel: 'Triều Chính',
      icon: Landmark,
    },
    {
      id: 'relations',
      label: 'Quan Hệ & Thế Lực',
      shortLabel: 'Quan Hệ',
      icon: Users,
      count: data.relations.length,
    },
    {
      id: 'arts',
      label: 'Trữ Vật & Công Pháp',
      shortLabel: 'Trữ Vật',
      icon: ScrollText,
      count:
        data.storageRing.length +
        data.techniques.length +
        data.artifacts.length +
        data.decrees.length,
    },
  ];

  const renderRelationCard = (rel: ImmortalCourtRelation, idx: number) => {
    const isFemale = rel.gender === 'female';
    return (
      <div
        key={`${rel.gender}_${idx}_${rel.name}`}
        className={`rounded-xl border p-3 transition-colors ${
          isFemale ? theme.relationCardFemale : theme.relationCardMale
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-bold ${
                isFemale
                  ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                  : 'border-sky-400/35 bg-sky-500/15 text-sky-200'
              }`}
            >
              {getInitialChar(rel.name)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`truncate text-sm font-semibold ${theme.titleText}`}>
                  {rel.name}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                    isFemale
                      ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                      : 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                  }`}
                >
                  {isFemale ? 'Nữ' : 'Nam'}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getFactionRoleBadgeClass(
                    rel.factionRole,
                  )}`}
                >
                  {rel.factionRole}
                </span>
              </div>
              <p className="mt-0.5 text-[11.5px] text-stone-300">
                {rel.affiliation}
                {rel.realm ? ` · ${rel.realm}` : ''}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] font-medium ${theme.stanceBadge}`}
          >
            {rel.stance}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between text-[10.5px]">
              <span className="text-stone-400">Tín nhiệm</span>
              <span className={`font-semibold tabular-nums ${theme.trustText}`}>
                {rel.trust}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={`h-full rounded-full ${theme.trustFill}`}
                style={{ width: `${rel.trust}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[10.5px]">
              <span className="text-stone-400">Thiện cảm</span>
              <span className="font-semibold text-emerald-200 tabular-nums">
                {rel.affinity}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-300"
                style={{ width: `${rel.affinity}%` }}
              />
            </div>
          </div>
        </div>

        {rel.note && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-stone-300/90">
            {rel.note}
          </p>
        )}

        {onInjectAction && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                triggerAction(
                  `${data.name} gửi thiệp mời mật đàm riêng với ${rel.name} (${rel.affiliation}), thăm dò thái độ và trao đổi thế cục triều đình hiện tại.`,
                )
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${theme.actionPrimaryBtn}`}
            >
              <Send className="h-3 w-3 shrink-0" />
              <span>Mật đàm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerAction(
                  `${data.name} âm thầm cho người dò xét động tĩnh và lập trường gần đây của ${rel.name} trong triều dã.`,
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-stone-200 transition-colors hover:bg-white/[0.10]"
            >
              <Compass className="h-3 w-3 shrink-0" />
              <span>Dò xét</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden overscroll-contain bg-black/82 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label="Ngọc Điệp Triều Đình Tu Tiên"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border transition-colors ${theme.outerFrame}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header (Always visible on mobile, never clipped by notch/scroll) */}
        <div
          className={`sticky top-0 z-20 shrink-0 border-b px-3.5 py-3 sm:px-5 ${theme.headerBg}`}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border shadow-inner ${theme.avatarBox}`}
              >
                {mcAvatarData || snapshot?.portraitImage ? (
                  <ResolvedAvatarImage
                    src={mcAvatarData || snapshot?.portraitImage || ''}
                    keyHint={`immortal_court_mc_${data.name}`}
                    alt={data.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Crown className={`h-5 w-5 ${theme.locationIcon}`} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2
                    className={`truncate font-serif text-sm font-bold tracking-wide sm:text-base ${theme.titleText}`}
                  >
                    {data.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${theme.tierBadge}`}
                  >
                    <Landmark className="h-2.5 w-2.5 shrink-0" />
                    <span>{activeTier}</span>
                  </span>
                </div>
                <p
                  className={`mt-0.5 truncate text-[11.5px] font-medium ${theme.subtitleText}`}
                >
                  {data.dynastyName} · {data.cultivationRealm}
                </p>
                <div
                  className={`mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] ${theme.metaText}`}
                >
                  <span className="truncate">{data.officialRank}</span>
                  {storyDateLabel && (
                    <>
                      <span>·</span>
                      <span className="tabular-nums">{storyDateLabel}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenJournal && (
                <button
                  type="button"
                  onClick={onOpenJournal}
                  aria-label="Mở Sổ Nhật Ký Hành Trình"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${theme.journalBtn}`}
                >
                  <BookOpen className={`h-3.5 w-3.5 shrink-0 ${theme.journalIcon}`} />
                  <span>Nhật ký</span>
                  {journalBadgeCount > 0 && (
                    <span
                      className={`rounded px-1 py-0.5 text-[10px] font-bold tabular-nums ${theme.journalBadge}`}
                    >
                      {journalBadgeCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng bảng MVU Triều Đình Tu Tiên"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${theme.closeBtn}`}
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Fixed 4-Tab Bar (Never scrolls off-screen) */}
        <div
          role="tablist"
          aria-label="Chuyên mục Triều Đình Tu Tiên"
          className={`z-10 grid shrink-0 grid-cols-2 gap-1.5 border-b px-3 py-2 sm:grid-cols-4 sm:px-4 ${theme.tabBarBg}`}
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
                className={`inline-flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11.5px] font-semibold transition-all ${
                  active ? theme.tabActive : theme.tabInactive
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? theme.tabIconActive : 'text-stone-400'
                  }`}
                />
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
                <span className="hidden truncate sm:inline">{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="shrink-0 text-[10px] opacity-80 tabular-nums">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sole Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5 [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:px-5">
          {activeTab === 'identity' && (
            <div className="space-y-3">
              {/* Banner Quốc độ & Cấp bậc Triều đại */}
              <div className={`rounded-2xl border p-3.5 ${theme.bannerCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p
                      className={`text-[10.5px] font-semibold uppercase tracking-widest ${theme.eyebrowText}`}
                    >
                      Quốc Độ · Triều Đại
                    </p>
                    <h3
                      className={`mt-0.5 font-serif text-base font-bold ${theme.titleText}`}
                    >
                      {data.dynastyName}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {DYNASTY_TIERS.map((tier) => {
                      const isCurrent = tier === activeTier;
                      return (
                        <span
                          key={tier}
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                            isCurrent
                              ? theme.tierChipActive
                              : 'border-white/[0.08] bg-white/[0.02] text-stone-500'
                          }`}
                        >
                          {tier}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11.5px]">
                  <span
                    className={`inline-flex items-center gap-1 ${theme.locationText}`}
                  >
                    <MapPin className={`h-3.5 w-3.5 shrink-0 ${theme.locationIcon}`} />
                    <span>{data.location}</span>
                  </span>
                  <span className={`text-[10.5px] font-medium ${theme.metaText}`}>
                    {theme.themeName}
                  </span>
                </div>
              </div>

              {/* Grid chỉ số Thân Thế & Tu Vi */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className={`rounded-xl border p-3 ${theme.statCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.statLabel}`}
                  >
                    <UserRound className="h-3.5 w-3.5" />
                    <span>Họ Tên &amp; Xuất Thân</span>
                  </div>
                  <p className={`mt-1.5 text-sm font-semibold ${theme.statValue}`}>
                    {data.name}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-300">{data.origin}</p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.statCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.statLabel}`}
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>Quan Hàm / Tước Vị</span>
                  </div>
                  <p className={`mt-1.5 text-sm font-semibold ${theme.statValue}`}>
                    {data.officialRank}
                  </p>
                  <p className={`mt-0.5 text-[11.5px] ${theme.metaText}`}>
                    {data.courtAuthorityLabel}
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.realmCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.realmLabel}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Cảnh Giới Hiện Tại</span>
                  </div>
                  <p className={`mt-1.5 text-sm font-bold ${theme.realmValue}`}>
                    {data.cultivationRealm}
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.statCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.statLabel}`}
                  >
                    <Hourglass className="h-3.5 w-3.5" />
                    <span>Thọ Nguyên</span>
                  </div>
                  <p
                    className={`mt-1.5 text-sm font-semibold tabular-nums ${theme.statValue}`}
                  >
                    {data.lifespan}
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.rootCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.rootLabel}`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>Linh Căn</span>
                  </div>
                  <p
                    className={`mt-1.5 text-xs font-semibold leading-relaxed ${theme.rootValue}`}
                  >
                    {data.spiritRoot}
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.daoCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.daoLabel}`}
                  >
                    <Gem className="h-3.5 w-3.5" />
                    <span>Đạo Cốt / Thể Chất</span>
                  </div>
                  <p
                    className={`mt-1.5 text-xs font-semibold leading-relaxed ${theme.daoValue}`}
                  >
                    {data.daoBody}
                  </p>
                </div>
              </div>

              {onInjectAction && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      triggerAction(
                        `${data.name} trở về mật thất bế quan tĩnh tọa, vận chuyển công pháp hấp nạp linh khí và long khí triều đình để củng cố cảnh giới ${data.cultivationRealm}.`,
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${theme.actionSecondaryBtn}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Bế quan tu luyện</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerAction(roleQuickAction.prompt)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${theme.actionPrimaryBtn}`}
                  >
                    {roleQuickAction.icon === 'landmark' ? (
                      <Landmark className="h-3.5 w-3.5" />
                    ) : roleQuickAction.icon === 'scroll' ? (
                      <ScrollText className="h-3.5 w-3.5" />
                    ) : (
                      <Compass className="h-3.5 w-3.5" />
                    )}
                    <span>{roleQuickAction.label}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'court' && (
            <div className="space-y-3">
              {/* Long Mạch / Khí Vận Quốc Gia */}
              <div className={`rounded-2xl border p-4 ${theme.dragonCard}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p
                      className={`text-[10.5px] font-semibold uppercase tracking-widest ${theme.eyebrowText}`}
                    >
                      Long Mạch · Khí Vận Quốc Gia
                    </p>
                    <h3
                      className={`mt-0.5 font-serif text-sm font-bold sm:text-base ${theme.titleText}`}
                    >
                      {data.dragonVeinName}
                    </h3>
                  </div>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${theme.dragonPercentBadge}`}
                  >
                    {data.dragonVeinPercent}%
                  </span>
                </div>

                <div
                  className={`mt-3 h-2.5 overflow-hidden rounded-full ${theme.dragonTrack}`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${theme.dragonFill}`}
                    style={{ width: `${data.dragonVeinPercent}%` }}
                  />
                </div>
                <p className={`mt-2 text-xs font-medium ${theme.dragonStageText}`}>
                  {data.dragonVeinStage}
                </p>
              </div>

              {/* Cấp bậc triều đình & Quốc Khố */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className={`rounded-xl border p-3 ${theme.statCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.statLabel}`}
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>Cấp Bậc Triều Đình</span>
                  </div>
                  <p className={`mt-1.5 text-sm font-semibold ${theme.statValue}`}>
                    {data.courtTier}
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.treasuryCard}`}>
                  <div
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.treasuryLabel}`}
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>Quốc Khố / Linh Thạch</span>
                  </div>
                  <p
                    className={`mt-1.5 text-sm font-semibold ${theme.treasuryValue}`}
                  >
                    {data.treasurySpiritStones}
                  </p>
                </div>
              </div>

              {/* Quyền lực triều chính */}
              <div className={`rounded-xl border p-3.5 ${theme.statCard}`}>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex items-center gap-1.5 text-xs font-semibold ${theme.subtitleText}`}
                  >
                    <Award className={`h-3.5 w-3.5 ${theme.locationIcon}`} />
                    <span>Quyền Lực Triều Chính</span>
                  </span>
                  <span
                    className={`text-xs font-bold tabular-nums ${theme.statValue}`}
                  >
                    {data.courtAuthority}/100
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full ${theme.authorityFill}`}
                    style={{ width: `${data.courtAuthority}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11.5px] text-stone-300">
                  {data.courtAuthorityLabel}
                </p>
              </div>

              {/* Quân đoàn / Hộ Quốc Đại Trận */}
              <div className={`rounded-xl border p-3.5 ${theme.legionCard}`}>
                <div
                  className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${theme.legionLabel}`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Quân Đoàn · Hộ Quốc Đại Trận</span>
                </div>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-stone-100">
                  {data.legionsAndArray}
                </p>
              </div>

              {/* Tình thế: Tông Môn vs Triều Đình */}
              <div className={`rounded-xl border p-3.5 ${theme.sectCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`flex items-center gap-1.5 text-xs font-semibold ${theme.subtitleText}`}
                  >
                    <Swords className={`h-3.5 w-3.5 ${theme.locationIcon}`} />
                    <span>Tình Thế · Tông Môn vs Triều Đình</span>
                  </span>
                  <span className={`text-[11px] font-semibold ${theme.statValue}`}>
                    {data.sectVsCourtLabel}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[10.5px] font-semibold">
                  <span className={theme.sectCourtText}>
                    Triều Đình {data.sectVsCourtBalance}%
                  </span>
                  <span className="text-emerald-300">
                    Tông Môn {100 - data.sectVsCourtBalance}%
                  </span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-emerald-500/30">
                  <div
                    className={`h-full ${theme.sectBarFill}`}
                    style={{ width: `${data.sectVsCourtBalance}%` }}
                  />
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-stone-300">
                  {data.sectVsCourtNote}
                </p>
              </div>

              {onInjectAction && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      triggerAction(
                        roleQuickAction.hasCourtAudienceRight
                          ? `${data.name} triệu tập Khâm Thiên Giám và Hộ Bộ kiểm tra tình trạng ${data.dragonVeinName} cùng linh thạch trong Quốc Khố.`
                          : `${data.name} âm thầm dò la tin tức về biến động ${data.dragonVeinName}, tình hình Quốc Khố và động thái giữa Triều Đình với các đại Tông Môn.`,
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${theme.actionPrimaryBtn}`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>
                      {roleQuickAction.hasCourtAudienceRight
                        ? 'Thị sát Long Mạch & Quốc Khố'
                        : 'Dò xét Long Mạch & Thế Cục'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'relations' && (
            <div className="space-y-3.5">
              {/* Filter bar */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${theme.filterBar}`}
              >
                <span className={`text-xs font-semibold ${theme.subtitleText}`}>
                  Nhân Mạch Triều Dã ({data.relations.length})
                </span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${data.relations.length})` },
                      { id: 'male', label: `Nam (${maleRelations.length})` },
                      { id: 'female', label: `Nữ (${femaleRelations.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGenderFilter(f.id)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                        genderFilter === f.id
                          ? theme.filterActiveBtn
                          : 'bg-white/[0.04] text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {data.relations.length === 0 ? (
                <div
                  className={`rounded-2xl border border-dashed px-4 py-7 text-center ${theme.emptyBox}`}
                >
                  <Users className={`mx-auto h-6 w-6 ${theme.emptyIcon}`} />
                  <p className={`mt-2 text-sm font-semibold ${theme.titleText}`}>
                    Chưa ghi nhận nhân vật triều đình hay tông môn
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    Khi các nhân vật Hoàng thất, Bách quan, Quốc sư, Hậu cung hoặc Tông môn xuất hiện trong truyện, hệ thống sẽ tự động phân loại đúng giới tính Nam / Nữ tại đây.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Nhóm Nhân Vật Nam */}
                  {(genderFilter === 'all' || genderFilter === 'male') && (
                    <section className="space-y-2" aria-label="Nhân vật Nam">
                      <div className="flex items-center gap-2 border-b border-sky-400/20 pb-1.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/18 text-sky-300">
                          <UserRound className="h-3.5 w-3.5" />
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-sky-200">
                          Nhân Vật Nam ({maleRelations.length})
                        </h3>
                      </div>
                      {maleRelations.length > 0 ? (
                        <div className="space-y-2.5">
                          {maleRelations.map((rel, idx) =>
                            renderRelationCard(rel, idx),
                          )}
                        </div>
                      ) : (
                        <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3 text-center text-xs text-stone-400">
                          Chưa có nhân vật nam nào.
                        </p>
                      )}
                    </section>
                  )}

                  {/* Nhóm Nhân Vật Nữ */}
                  {(genderFilter === 'all' || genderFilter === 'female') && (
                    <section className="space-y-2" aria-label="Nhân vật Nữ">
                      <div className="flex items-center gap-2 border-b border-rose-400/20 pb-1.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/18 text-rose-300">
                          <Heart className="h-3.5 w-3.5" />
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-rose-200">
                          Nhân Vật Nữ ({femaleRelations.length})
                        </h3>
                      </div>
                      {femaleRelations.length > 0 ? (
                        <div className="space-y-2.5">
                          {femaleRelations.map((rel, idx) =>
                            renderRelationCard(rel, idx),
                          )}
                        </div>
                      ) : (
                        <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3 text-center text-xs text-stone-400">
                          Chưa có nhân vật nữ nào.
                        </p>
                      )}
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'arts' && (
            <div className="space-y-4">
              {/* 0. Nhẫn Trữ Vật (Không Gian Trữ Vật) */}
              <section className="space-y-2.5" aria-label="Nhẫn Trữ Vật">
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b pb-1.5 ${theme.artifactBorder}`}
                >
                  <h3
                    className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${theme.artifactHeading}`}
                  >
                    <Backpack className={`h-3.5 w-3.5 ${theme.locationIcon}`} />
                    <span>
                      Nhẫn Trữ Vật ({data.storageRing.length})
                    </span>
                  </h3>
                  <span className="text-[10.5px] text-stone-400">
                    Không Gian Trữ Vật · Tự đồng bộ
                  </span>
                </div>

                {/* 5 Nhóm Phân Loại Nhẫn Trữ Vật */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStorageFilter('all')}
                    className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      storageFilter === 'all'
                        ? theme.filterActiveBtn
                        : 'bg-white/[0.04] text-stone-400 hover:bg-white/[0.08] hover:text-stone-200'
                    }`}
                  >
                    Tất cả ({data.storageRing.length})
                  </button>
                  {IMMORTAL_COURT_STORAGE_CATEGORIES.map((cat) => {
                    const count = data.storageRing.filter(
                      (i) => i.category === cat,
                    ).length;
                    const shortCatLabel =
                      cat === 'Pháp Bảo / Linh Khí'
                        ? 'Pháp Bảo'
                        : cat === 'Công Pháp / Ngọc Giản'
                          ? 'Ngọc Giản'
                          : cat === 'Tài Nguyên / Vật Phẩm Khác'
                            ? 'Tài Nguyên'
                            : cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setStorageFilter(cat)}
                        className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          storageFilter === cat
                            ? theme.filterActiveBtn
                            : 'bg-white/[0.04] text-stone-400 hover:bg-white/[0.08] hover:text-stone-200'
                        }`}
                      >
                        {shortCatLabel}
                        {count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  })}
                </div>

                {filteredStorageItems.length > 0 ? (
                  <div className="space-y-2">
                    {filteredStorageItems.map((item, idx) => (
                      <div
                        key={`ring_${idx}_${item.name}`}
                        className={`rounded-xl border p-3 ${theme.artifactCard}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span
                              className={`text-sm font-semibold ${theme.titleText}`}
                            >
                              {item.name}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${theme.artifactEquippedBadge}`}
                            >
                              {item.quantity}
                            </span>
                            {item.grade && (
                              <span className="rounded-md border border-white/[0.12] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-stone-200">
                                {item.grade}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-medium text-stone-300">
                            {item.category}
                          </span>
                        </div>
                        {item.effect && (
                          <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                            {item.effect}
                          </p>
                        )}
                        {onInjectAction && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                triggerAction(
                                  `${data.name} đưa thần thức vào nhẫn trữ vật lấy ra ${item.name} (${item.quantity}) để kiểm tra và sử dụng vào lúc này.`,
                                )
                              }
                              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${theme.actionPrimaryBtn}`}
                            >
                              <Backpack className="h-3 w-3 shrink-0" />
                              <span>Lấy ra sử dụng</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border border-dashed px-3.5 py-5 text-center ${theme.emptyBox}`}
                  >
                    <Backpack
                      className={`mx-auto h-5 w-5 ${theme.emptyIcon}`}
                    />
                    <p className="mt-1.5 text-xs font-medium text-stone-300">
                      {storageFilter === 'all'
                        ? 'Nhẫn trữ vật hiện chưa có vật phẩm nổi bật'
                        : `Chưa có vật phẩm nào thuộc nhóm ${storageFilter}`}
                    </p>
                  </div>
                )}
              </section>

              {/* 1. Công Pháp */}
              <section className="space-y-2" aria-label="Công pháp">
                <div className="flex items-center justify-between border-b border-emerald-400/20 pb-1.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Công Pháp ({data.techniques.length})</span>
                  </h3>
                </div>
                {data.techniques.length > 0 ? (
                  <div className="space-y-2">
                    {data.techniques.map((tech, idx) => (
                      <div
                        key={`tech_${idx}_${tech.name}`}
                        className="rounded-xl border border-emerald-400/20 bg-[#0f1b18]/90 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-emerald-50">
                              {tech.name}
                            </span>
                            {tech.grade && (
                              <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                {tech.grade}
                              </span>
                            )}
                          </div>
                          {tech.realmProgress && (
                            <span
                              className={`text-[11px] font-medium ${theme.subtitleText}`}
                            >
                              {tech.realmProgress}
                            </span>
                          )}
                        </div>
                        {tech.effect && (
                          <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                            {tech.effect}
                          </p>
                        )}
                        {onInjectAction && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                triggerAction(
                                  `${data.name} vận chuyển công pháp ${tech.name}, điều động linh lực tuần hoàn trong kinh mạch ứng biến theo tình thế hiện tại.`,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/25"
                            >
                              <Sparkles className="h-3 w-3" />
                              <span>Vận công / Thi triển</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3 text-xs text-stone-400">
                    Chưa ghi nhận công pháp tu luyện nào trong mạch truyện.
                  </p>
                )}
              </section>

              {/* 2. Linh Khí / Pháp Bảo */}
              <section className="space-y-2" aria-label="Linh khí và pháp bảo">
                <div
                  className={`flex items-center justify-between border-b pb-1.5 ${theme.artifactBorder}`}
                >
                  <h3
                    className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${theme.artifactHeading}`}
                  >
                    <Gem className={`h-3.5 w-3.5 ${theme.locationIcon}`} />
                    <span>Linh Khí &amp; Pháp Bảo ({data.artifacts.length})</span>
                  </h3>
                </div>
                {data.artifacts.length > 0 ? (
                  <div className="space-y-2">
                    {data.artifacts.map((art, idx) => (
                      <div
                        key={`art_${idx}_${art.name}`}
                        className={`rounded-xl border p-3 ${theme.artifactCard}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-sm font-semibold ${theme.titleText}`}
                            >
                              {art.name}
                            </span>
                            {art.equipped && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${theme.artifactEquippedBadge}`}
                              >
                                Đang tế luyện
                              </span>
                            )}
                            {art.grade && (
                              <span className="rounded-md border border-white/[0.12] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-stone-200">
                                {art.grade}
                              </span>
                            )}
                          </div>
                          {art.kind && (
                            <span className="text-[11px] text-stone-400">
                              {art.kind}
                            </span>
                          )}
                        </div>
                        {art.effect && (
                          <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                            {art.effect}
                          </p>
                        )}
                        {onInjectAction && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                triggerAction(
                                  `${data.name} tế ra ${art.name}, rót linh lực kích hoạt uy năng pháp bảo trước tình huống hiện tại.`,
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${theme.actionPrimaryBtn}`}
                            >
                              <Swords className="h-3 w-3" />
                              <span>Tế ra pháp bảo</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3 text-xs text-stone-400">
                    Chưa ghi nhận linh khí, quan ấn hay pháp bảo hộ thân nào.
                  </p>
                )}
              </section>

              {/* 3. Thánh Chỉ / Mật Vụ / Nhiệm Vụ Triều Đình & Sắc Phong */}
              <section
                className="space-y-2"
                aria-label="Thánh chỉ, mật vụ và sắc phong"
              >
                <div
                  className={`flex items-center justify-between border-b pb-1.5 ${theme.decreeBorder}`}
                >
                  <h3
                    className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${theme.decreeHeading}`}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span>
                      Thánh Chỉ · Mật Vụ · Sắc Phong ({data.decrees.length})
                    </span>
                  </h3>
                </div>
                {data.decrees.length > 0 ? (
                  <div className="space-y-2">
                    {data.decrees.map((decree, idx) => (
                      <div
                        key={`decree_${idx}_${decree.title}`}
                        className={`rounded-xl border p-3 ${theme.decreeCard}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${theme.decreeCatBadge}`}
                              >
                                {decree.category}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getDecreeStatusBadgeClass(
                                  decree.status,
                                )}`}
                              >
                                {decree.status}
                              </span>
                            </div>
                            <h4
                              className={`mt-1.5 text-sm font-semibold ${theme.titleText}`}
                            >
                              {decree.title}
                            </h4>
                            {decree.issuer && (
                              <p className="mt-0.5 text-[11px] text-stone-400">
                                Ban bố: {decree.issuer}
                              </p>
                            )}
                          </div>
                        </div>
                        {decree.detail && (
                          <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                            {decree.detail}
                          </p>
                        )}
                        {decree.reward && (
                          <p
                            className={`mt-1.5 text-[11.5px] font-medium ${theme.subtitleText}`}
                          >
                            Ban thưởng: {decree.reward}
                          </p>
                        )}
                        {onInjectAction && decree.status !== 'Hoàn thành' && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                triggerAction(
                                  `${data.name} tiếp chỉ thi hành "${decree.title}", lập tức triển khai bước đi tiếp theo theo đúng thế cục triều đình.`,
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${theme.actionPrimaryBtn}`}
                            >
                              <Send className="h-3 w-3" />
                              <span>Thi hành chỉ dụ</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3 text-xs text-stone-400">
                    Hiện chưa có Thánh chỉ, Mật vụ hay Sắc phong nào đang mở.
                  </p>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Fixed Inside-Modal Footer (Safe-area bottom padded, never floating outside) */}
        <div
          className={`z-20 flex shrink-0 items-center justify-between gap-2 border-t px-3.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[11px] text-stone-400 sm:px-5 ${theme.footerBg}`}
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <Sparkles className={`h-3.5 w-3.5 shrink-0 ${theme.footerIcon}`} />
            <span className="truncate">
              Ngọc Điệp Triều Đình · {syncLabel}
            </span>
          </span>
          <span
            className={`shrink-0 font-serif text-[11px] font-medium ${theme.footerMotto}`}
          >
            {activeTier} · {theme.themeName}
          </span>
        </div>
      </div>
    </div>
  );
}
