import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Car,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gem,
  Heart,
  Landmark,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Watch,
  X,
} from 'lucide-react';
import type {
  MvuSnapshot,
  MvuTycoonCashbackAssetCategory,
  MvuTycoonCashbackMessageCategory,
  MvuTycoonCashbackMessageItem,
  MvuTycoonCashbackQuestItem,
  TycoonCashbackProfile,
} from '../types/ark';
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
import { ResolvedAvatarImage } from './ResolvedAvatarImage';

interface TycoonCashbackMvuProps {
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
}

type CashbackTabId = 'system' | 'assets' | 'relations';

function getMessageCategoryMeta(category: MvuTycoonCashbackMessageCategory): {
  label: string;
  badgeClass: string;
  cardClass: string;
} {
  switch (category) {
    case 'quest':
      return {
        label: 'Nhiệm vụ',
        badgeClass: 'bg-sky-500/18 text-sky-200 ring-sky-400/35',
        cardClass: 'border-sky-400/25 bg-sky-950/20',
      };
    case 'cashback':
      return {
        label: 'Hoàn tiền / Thưởng',
        badgeClass: 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/35',
        cardClass: 'border-emerald-400/25 bg-emerald-950/20',
      };
    case 'tease':
      return {
        label: 'Hệ Thống trêu',
        badgeClass: 'bg-violet-500/18 text-violet-200 ring-violet-400/35',
        cardClass: 'border-violet-400/25 bg-violet-950/20',
      };
    case 'warning':
      return {
        label: 'Cảnh báo luật',
        badgeClass: 'bg-rose-500/18 text-rose-200 ring-rose-400/35',
        cardClass: 'border-rose-400/25 bg-rose-950/20',
      };
    default:
      return {
        label: 'Hệ Thống',
        badgeClass: 'bg-amber-500/18 text-amber-200 ring-amber-400/35',
        cardClass: 'border-amber-400/20 bg-[#141c2d]',
      };
  }
}

function getAssetCategoryMeta(category: MvuTycoonCashbackAssetCategory) {
  switch (category) {
    case 'real_estate':
      return { label: 'Bất động sản', Icon: Building2, color: 'text-amber-300' };
    case 'supercar':
      return { label: 'Siêu xe', Icon: Car, color: 'text-sky-300' };
    case 'equity':
      return { label: 'Cổ phần', Icon: TrendingUp, color: 'text-emerald-300' };
    case 'luxury':
      return { label: 'Hàng hiệu', Icon: Watch, color: 'text-violet-300' };
    default:
      return { label: 'Tài sản khác', Icon: Gem, color: 'text-slate-300' };
  }
}

function parsePointsFromReward(rewardText: string): number {
  const m = /(\d+)\s*(?:điểm|diem|pts|points)/i.exec(rewardText || '');
  if (!m) return 150;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 150;
}

function parseBonusCashFromReward(quest: MvuTycoonCashbackQuestItem): number {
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

export function TycoonCashbackMvu({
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
}: TycoonCashbackMvuProps) {
  const meta = useMemo(() => {
    if (snapshot?.tycoonCashback) return snapshot.tycoonCashback;
    return createDefaultTycoonCashbackMeta(
      profile,
      mcName,
      storyDateLabel,
    );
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

  const [activeTab, setActiveTab] = useState<CashbackTabId>('system');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTab === 'system') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, meta.systemMessages.length]);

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

  const openQuestCount = meta.activeQuests.filter(
    (q) => q.status === 'active' || q.status === 'completed',
  ).length;

  const tabs: Array<{ id: CashbackTabId; label: string }> = [
    {
      id: 'system',
      label: `Hệ Thống & Nhiệm Vụ (${openQuestCount})`,
    },
    { id: 'assets', label: `Tài Sản (${meta.assets.length})` },
    { id: 'relations', label: `Nhân Mạch (${meta.relationships.length})` },
  ];

  const handleSendSystemChat = (overrideText?: string) => {
    const clean = (overrideText ?? chatInput).trim();
    if (!clean) return;
    if (!overrideText) {
      setChatInput('');
    }

    if (onUpdateSnapshot) {
      const nextMsg: MvuTycoonCashbackMessageItem = {
        id: `mc_query_${Date.now()}`,
        sender: 'mc',
        category: 'user_query',
        content: clean,
        timestampLabel: 'Vừa gửi',
      };
      const nextMeta = {
        ...meta,
        systemMessages: [...(meta.systemMessages || []), nextMsg].slice(-30),
      };
      const synced = syncTycoonCashbackSnapshotFromMeta(
        nextMeta,
        snapshot,
        mcName,
      );
      onUpdateSnapshot(synced, 'Đã gửi câu hỏi tới Hệ Thống');
    }

    onInjectAction?.(
      `[Trò chuyện trực tiếp với Hệ Thống (${branch.label})]: "${clean}". Hãy để Hệ Thống phản hồi trực tiếp theo đúng quy tắc nhánh ${branch.label} và cập nhật đầy đủ systemMessages trong <mvu_state>.`,
    );
  };

  const handleClaimQuestReward = (quest: MvuTycoonCashbackQuestItem) => {
    const rewardCash = parseBonusCashFromReward(quest);
    const rewardPoints = parsePointsFromReward(quest.reward);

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
      const claimNotice: MvuTycoonCashbackMessageItem = {
        id: `sys_claim_${Date.now()}`,
        sender: 'system',
        category: 'cashback',
        content:
          rewardCash > 0
            ? `【Đinh! Đã nhận thưởng "${quest.title}"】 Cộng +${formatCashbackMoney(rewardCash, currencyCode)} vào Tiền Mặt Cá Nhân và +${rewardPoints} Điểm Hệ Thống.`
            : `【Đinh! Đã xác nhận nhận thưởng "${quest.title}"】 +${rewardPoints} Điểm Hệ Thống. Đang chuẩn bị giải ngân phần thưởng đặc biệt.`,
        timestampLabel: 'Nhận thưởng',
        ...(rewardCash > 0 ? { amountDelta: rewardCash } : {}),
      };

      const nextMeta = {
        ...meta,
        currencyCode,
        personalCash: (meta.personalCash || 0) + rewardCash,
        systemLevel: nextLevel,
        systemPoints: nextPoints,
        systemPointsNext: nextThreshold,
        activeQuests: nextQuests,
        systemMessages: [...(meta.systemMessages || []), claimNotice].slice(-30),
      };
      const synced = syncTycoonCashbackSnapshotFromMeta(
        nextMeta,
        snapshot,
        mcName,
      );
      onUpdateSnapshot(synced, `Đã nhận thưởng nhiệm vụ "${quest.title}"`);
    }

    onInjectAction?.(
      `Nhận thưởng nhiệm vụ "${quest.title}" (${quest.reward}). Hãy xác nhận phát thưởng đầy đủ cho Ký chủ và để Hệ Thống phát nhiệm vụ tiêu tiền tiếp theo đúng luật nhánh ${branch.label}.`,
    );
  };

  const quickSystemPrompts = useMemo(() => {
    const branchSpecific =
      resolvedSystemType === 'self_spending'
        ? {
            label: 'Chi cho người khác có tính không?',
            prompt:
              'Hỏi Hệ Thống: Nếu tôi dùng Quỹ Hệ Thống mua quà cho người khác hoặc trả hộ tiền ăn thì có được tính tiến độ hoàn tiền không?',
          }
        : resolvedSystemType === 'daily_black_card'
          ? {
              label: 'Kiểm tra hạn mức hôm nay',
              prompt:
                'Hỏi Hệ Thống: Hạn mức Thẻ Đen hôm nay còn bao nhiêu và còn bao lâu nữa sẽ reset về 0?',
            }
          : {
              label: 'Kích hoạt kèo vả mặt',
              prompt:
                'Hỏi Hệ Thống: Tình huống xung quanh hiện tại có đủ cẩu huyết để giải ngân nóng Quỹ Hệ Thống vả mặt không?',
            };

    return [
      {
        label: 'Xin nhiệm vụ tiêu tiền mới',
        prompt: `Hỏi Hệ Thống: Hãy giao cho tôi một nhiệm vụ tiêu tiền mới phù hợp với nhánh ${branch.label} ngay lúc này.`,
      },
      {
        label: 'Kiểm tra điều kiện hợp lệ',
        prompt: `Hỏi Hệ Thống: Nhắc lại chính xác điều kiện hợp lệ để khoản chi từ Quỹ Hệ Thống được tính hoàn thành nhiệm vụ.`,
      },
      branchSpecific,
    ];
  }, [resolvedSystemType, branch.label]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center overflow-hidden overscroll-contain bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng Điều Khiển Hệ Thống Thần Hào Cẩu Huyết"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-amber-400/25 bg-[#0b111c] text-slate-100 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] sm:max-h-[90dvh] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top System Header */}
        <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#11192b] via-[#131d2f] to-[#1c1710] px-4 py-3.5 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-400/35 bg-[#152036]">
                {mcAvatarData || snapshot?.portraitImage ? (
                  <ResolvedAvatarImage
                    src={mcAvatarData || snapshot?.portraitImage || ''}
                    keyHint={`tycoon_cashback_mvu_${mcName}`}
                    alt={mcName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Crown className="h-6 w-6 text-amber-300" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="truncate text-sm font-bold text-white sm:text-base">
                    {mcName || snapshot?.destiny?.name || 'Ký Chủ Hệ Thống'}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-200 ring-1 ring-inset ring-amber-400/40">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>{branch.shortBadge}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/18 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35 tabular-nums">
                    <Award className="h-3 w-3 shrink-0" />
                    <span>Hệ Thống Lv.{meta.systemLevel}</span>
                  </span>
                </div>

                {/* System Level XP Bar */}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/[0.08] sm:w-36">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${levelProgressPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-amber-200/90 tabular-nums">
                    Điểm tích lũy: {meta.systemPoints.toLocaleString('en-US')}/
                    {pointsNext.toLocaleString('en-US')}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-sky-300" />
                    {meta.city}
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

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng Hệ Thống Thần Hào"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 3 Separated Finance KPI Cards */}
        <div className="grid grid-cols-1 gap-2 border-b border-white/[0.07] bg-[#0e1523] px-4 py-3 sm:grid-cols-3 sm:px-5">
          <div className="rounded-2xl border border-amber-400/25 bg-amber-950/20 px-3 py-2.5">
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-amber-200/90">
              <span className="inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span>Quỹ Hệ Thống</span>
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                {formatCashbackCompactMoney(meta.systemFund, currencyCode)}
              </span>
            </div>
            <div className="mt-1 truncate text-base font-extrabold tracking-tight text-amber-100 tabular-nums">
              {formatCashbackMoney(meta.systemFund, currencyCode)}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-amber-200/70">
              Chỉ giải ngân nhiệm vụ ({branch.shortBadge})
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 px-3 py-2.5">
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-emerald-200/90">
              <span className="inline-flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5 text-emerald-300" />
                <span>Tiền Mặt Cá Nhân</span>
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                {formatCashbackCompactMoney(meta.personalCash, currencyCode)}
              </span>
            </div>
            <div className="mt-1 truncate text-base font-extrabold tracking-tight text-white tabular-nums">
              {formatCashbackMoney(meta.personalCash, currencyCode)}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-emerald-200/70">
              Thưởng / Hoàn tiền được tiêu tự do
            </div>
          </div>

          <div className="rounded-2xl border border-sky-400/25 bg-sky-950/20 px-3 py-2.5">
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-sky-200/90">
              <span className="inline-flex items-center gap-1">
                <Landmark className="h-3.5 w-3.5 text-sky-300" />
                <span>Tổng Tài Sản</span>
              </span>
              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 tabular-nums">
                {meta.assets.length} món
              </span>
            </div>
            <div className="mt-1 truncate text-base font-extrabold tracking-tight text-sky-100 tabular-nums">
              {formatCashbackMoney(meta.totalAssetsValue, currencyCode)}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-sky-200/70">
              Nhà, siêu xe, hàng hiệu &amp; cổ phần
            </div>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/[0.07] bg-[#0c1320] px-4 py-2 sm:px-5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-amber-500/20 text-amber-100 ring-1 ring-inset ring-amber-400/45'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:px-5">
          {activeTab === 'system' && (
            <>
              {/* Active Branch Rule Summary */}
              <div className="rounded-2xl border border-amber-400/20 bg-[#121a2b] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>Nhánh Hệ Thống: {branch.label}</span>
                  </span>
                  {resolvedSystemType === 'daily_black_card' &&
                    typeof meta.dailySpendLimit === 'number' &&
                    meta.dailySpendLimit > 0 && (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                        Hạn mức ngày:{' '}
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
                    )}
                </div>
                <p className="mt-1 leading-relaxed text-[11px] text-slate-300">
                  {meta.systemRuleSummary || branch.validSpendRule}
                </p>
              </div>

              {/* (b) Active Spending Quests Table */}
              <section className="space-y-2.5" aria-label="Bảng Nhiệm Vụ Tiêu Tiền">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                    <Target className="h-3.5 w-3.5 text-amber-300" />
                    <span>Bảng Nhiệm Vụ Tiêu Tiền Đang Chạy</span>
                  </h3>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {meta.activeQuests.length} nhiệm vụ
                  </span>
                </div>

                {meta.activeQuests.length > 0 ? (
                  <div className="space-y-2.5">
                    {(() => {
                      const byId = new Map<string, number>();
                      const deduped: typeof meta.activeQuests = [];
                      for (const q of meta.activeQuests) {
                        const idKey = String(q.id || q.title || '').trim().toLowerCase();
                        if (idKey && byId.has(idKey)) {
                          deduped[byId.get(idKey)!] = q;
                        } else {
                          if (idKey) byId.set(idKey, deduped.length);
                          deduped.push(q);
                        }
                      }
                      return deduped;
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
                          className={`rounded-2xl border p-3.5 ${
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
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-white">
                                  {quest.title}
                                </span>
                                {quest.cashbackMultiplier &&
                                  quest.cashbackMultiplier > 1 && (
                                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                                      Hoàn x{quest.cashbackMultiplier}
                                    </span>
                                  )}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-400">
                                Thời hạn: {quest.deadline}
                              </div>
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

                          {/* Spend Progress Bar */}
                          <div className="mt-3">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-slate-300">
                                Đã tiêu hợp lệ
                              </span>
                              <span className="font-bold text-white tabular-nums">
                                {formatCashbackMoney(
                                  quest.spentAmount,
                                  currencyCode,
                                )}{' '}
                                /{' '}
                                {formatCashbackMoney(
                                  quest.targetAmount,
                                  currencyCode,
                                )}{' '}
                                ({pct}%)
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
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

                          {/* Valid Condition & Reward */}
                          <div className="mt-3 space-y-1.5 rounded-xl border border-white/[0.06] bg-[#0b121f] px-3 py-2 text-[11px]">
                            <div className="flex items-start gap-1.5 text-slate-300">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                              <div>
                                <span className="font-semibold text-amber-200">
                                  Điều kiện hợp lệ:{' '}
                                </span>
                                <span>{quest.validCondition}</span>
                              </div>
                            </div>
                            <div className="flex items-start gap-1.5 text-slate-300">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                              <div>
                                <span className="font-semibold text-emerald-200">
                                  Phần thưởng:{' '}
                                </span>
                                <span>{quest.reward}</span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          {!isClaimed && !isFailed && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {isReadyToClaim ? (
                                <button
                                  type="button"
                                  onClick={() => handleClaimQuestReward(quest)}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-500/25 px-3.5 text-xs font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/50 transition-colors hover:bg-emerald-500/35"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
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
                                    <Flame className="h-3.5 w-3.5" />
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
                  <div className="rounded-2xl border border-dashed border-amber-400/25 bg-[#101827] px-4 py-5 text-center text-xs text-slate-400">
                    Chưa có nhiệm vụ tiêu tiền đang chạy. Hãy nhắn tin xin nhiệm
                    vụ mới ở khung đối thoại Hệ Thống bên dưới!
                  </div>
                )}
              </section>

              {/* (a) System Live Dialogue & Direct Chat Frame */}
              <section
                className="rounded-2xl border border-white/[0.1] bg-[#0f1726] overflow-hidden"
                aria-label="Khung Trò Chuyện Trực Tiếp Với Hệ Thống"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#131d30] px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                    <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
                    <span>Kênh Đối Thoại &amp; Thông Báo Hệ Thống</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {branch.shortBadge}
                  </span>
                </div>

                {/* Message Thread */}
                <div className="max-h-64 space-y-2.5 overflow-y-auto p-3.5">
                  {meta.systemMessages.length > 0 ? (
                    meta.systemMessages.map((msg) => {
                      const isMc = msg.sender === 'mc';
                      if (isMc) {
                        return (
                          <div
                            key={msg.id}
                            className="flex justify-end"
                          >
                            <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-sky-400/30 bg-sky-500/15 px-3 py-2 text-xs leading-relaxed text-sky-100">
                              <div className="mb-0.5 flex items-center justify-end gap-1.5 text-[10px] font-semibold text-sky-300">
                                <span>{mcName || 'Ký chủ'}</span>
                                {msg.timestampLabel && (
                                  <span className="text-sky-300/70">
                                    · {msg.timestampLabel}
                                  </span>
                                )}
                              </div>
                              <div>{msg.content}</div>
                            </div>
                          </div>
                        );
                      }

                      const catMeta = getMessageCategoryMeta(msg.category);
                      return (
                        <div key={msg.id} className="flex justify-start">
                          <div
                            className={`max-w-[92%] rounded-2xl rounded-tl-sm border px-3 py-2 text-xs leading-relaxed text-slate-100 ${catMeta.cardClass}`}
                          >
                            <div className="mb-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${catMeta.badgeClass}`}
                              >
                                {catMeta.label}
                              </span>
                              {typeof msg.amountDelta === 'number' &&
                                msg.amountDelta > 0 && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                                    +
                                    {formatCashbackMoney(
                                      msg.amountDelta,
                                      currencyCode,
                                    )}
                                  </span>
                                )}
                              {msg.timestampLabel && (
                                <span className="text-[10px] text-slate-400">
                                  {msg.timestampLabel}
                                </span>
                              )}
                            </div>
                            <div>{msg.content}</div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Hệ Thống đang chờ kết nối — hãy gửi tin nhắn để hỏi hoặc
                      nhận nhiệm vụ mới.
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Ask Buttons & Text Input */}
                <div className="space-y-2 border-t border-white/[0.08] bg-[#11192a] p-3">
                  <div className="flex flex-wrap gap-1.5">
                    {quickSystemPrompts.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        onClick={() => handleSendSystemChat(qp.prompt)}
                        className="min-h-[32px] rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-amber-100"
                      >
                        {qp.label}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendSystemChat();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Nhắn hỏi hoặc thương lượng trực tiếp với Hệ Thống..."
                      className="min-h-[38px] flex-1 rounded-xl border border-white/[0.12] bg-[#0b111c] px-3 text-xs text-white placeholder-slate-500 focus:border-amber-400/50 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim()}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500/25 px-3.5 text-xs font-bold text-amber-100 ring-1 ring-inset ring-amber-400/45 transition-colors hover:bg-amber-500/35 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Gửi</span>
                    </button>
                  </form>
                </div>
              </section>
            </>
          )}

          {activeTab === 'assets' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                  <Gem className="h-3.5 w-3.5 text-sky-300" />
                  <span>Danh Mục Tài Sản Đã Sở Hữu</span>
                </h3>
                <span className="text-xs font-bold text-sky-200 tabular-nums">
                  Tổng: {formatCashbackMoney(meta.totalAssetsValue, currencyCode)}
                </span>
              </div>

              {meta.assets.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {meta.assets.map((asset, idx) => {
                    const catMeta = getAssetCategoryMeta(asset.category);
                    const Icon = catMeta.Icon;
                    return (
                      <div
                        key={`${asset.name}-${idx}`}
                        className="rounded-2xl border border-white/[0.09] bg-[#121c2e] p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2">
                            <Icon
                              className={`mt-0.5 h-4 w-4 shrink-0 ${catMeta.color}`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white">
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
                          <div className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                            {asset.note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#101827] px-4 py-7 text-center text-xs text-slate-400">
                  Chưa sở hữu bất động sản, siêu xe, đồng hồ xa xỉ hay cổ phần
                  nào. Hãy dùng Quỹ Hệ Thống hoàn thành nhiệm vụ để tích lũy tài
                  sản!
                </div>
              )}
            </div>
          )}

          {activeTab === 'relations' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                  <Users className="h-3.5 w-3.5 text-rose-300" />
                  <span>Nhân Mạch, Mỹ Nhân &amp; Đối Thủ</span>
                </h3>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {meta.relationships.length} người
                </span>
              </div>

              {meta.relationships.length > 0 ? (
                <div className="space-y-2">
                  {meta.relationships.map((rel, idx) => {
                    const gender = inferTycoonCashbackRelationGender({
                      gender: rel.gender,
                      name: rel.name,
                      role: rel.role,
                      shockLevel: rel.shockLevel,
                      note: rel.note,
                      beautyScore: rel.beautyScore,
                    });
                    const isFemale = gender === 'female';
                    return (
                      <div
                        key={`${rel.name}-${idx}`}
                        className="rounded-2xl border border-white/[0.08] bg-[#121c2e] px-3.5 py-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-white">
                                {rel.name}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  isFemale
                                    ? 'bg-pink-500/18 text-pink-200'
                                    : 'bg-sky-500/18 text-sky-200'
                                }`}
                              >
                                {isFemale ? 'Nữ' : 'Nam'}
                              </span>
                              {isFemale &&
                                typeof rel.beautyScore === 'number' &&
                                rel.beautyScore > 0 && (
                                  <span className="rounded bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                                    Nhan sắc {rel.beautyScore}/100
                                  </span>
                                )}
                            </div>
                            <div className="text-[11px] text-sky-200/90">
                              {rel.role}
                              {rel.shockLevel ? ` · ${rel.shockLevel}` : ''}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 ring-1 ring-inset ring-rose-400/30 tabular-nums">
                            <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                            <span>{rel.affinity}/100</span>
                          </div>
                        </div>
                        {rel.note && (
                          <div className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                            {rel.note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#101827] px-4 py-7 text-center text-xs text-slate-400">
                  Chưa ghi nhận mỹ nhân, bạn cùng phòng, trà xanh hay phú nhị đại
                  nào trong mạch truyện hiện tại.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
