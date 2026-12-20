import type {
  MvuDestinyProfile,
  MvuRelationItem,
  MvuSnapshot,
  MvuTycoonCashbackAssetCategory,
  MvuTycoonCashbackAssetItem,
  MvuTycoonCashbackMessageCategory,
  MvuTycoonCashbackMessageItem,
  MvuTycoonCashbackMessageSender,
  MvuTycoonCashbackMeta,
  MvuTycoonCashbackQuestItem,
  MvuTycoonCashbackQuestStatus,
  MvuTycoonCashbackRelationItem,
  PlayerInfo,
  TycoonCashbackCity,
  TycoonCashbackCurrencyCode,
  TycoonCashbackDramaMode,
  TycoonCashbackModeId,
  TycoonCashbackProfile,
  WorldInfo,
} from '../types/ark';
import {
  DEFAULT_TYCOON_CASHBACK_PROFILE,
  TYCOON_CASHBACK_LOREBOOK_NPC_PRIORITY_RULE,
  TYCOON_CASHBACK_MINOR_NPC_NAMING_RULE,
  detectTycoonCashbackRegion,
  getTycoonCashbackCurrencyMeta,
  getTycoonCashbackDramaMeta,
  getTycoonCashbackModeMeta,
  normalizeTycoonCashbackProfile,
  resolveTycoonCashbackIdentity,
  resolveTycoonCashbackOpeningBalance,
  type TycoonCashbackCurrencyOption,
  type TycoonCashbackWealthTier,
} from '../data/tycoonCashbackBuiltInLorebook';

declare module '../types/ark' {
  interface MvuTycoonCashbackMeta {
    currencyCode?: TycoonCashbackCurrencyCode;
  }
  interface MvuTycoonCashbackRelationItem {
    gender?: 'male' | 'female';
  }
}

export type TycoonCashbackRelationGender = 'male' | 'female';

export interface TycoonCashbackBranchRules {
  systemType: TycoonCashbackModeId;
  label: string;
  shortBadge: string;
  fundUsageRule: string;
  validSpendRule: string;
  systemTone: string;
  starterFundRmb: number;
  starterQuest: MvuTycoonCashbackQuestItem;
  starterMessages: MvuTycoonCashbackMessageItem[];
}

export function resolveTycoonCashbackSystemType(options?: {
  rawSystemType?: unknown;
  profile?: Partial<TycoonCashbackProfile> | null;
  worldRules?: string;
  personalRules?: string;
}): TycoonCashbackModeId {
  const rawStr = String(options?.rawSystemType || '')
    .trim()
    .toLowerCase();

  if (
    rawStr === 'self_spending' ||
    /tiêu\s*cho\s*bản\s*thân|chi\s*cho\s*bản\s*thân|bản\s*thân|self[_\s-]*spend/.test(
      rawStr,
    )
  ) {
    return 'self_spending';
  }
  if (
    rawStr === 'drama_disbursement' ||
    /cẩu\s*huyết|giải\s*ngân|drama|vả\s*mặt|hiểu\s*lầm/.test(rawStr)
  ) {
    return 'drama_disbursement';
  }
  if (
    rawStr === 'daily_black_card' ||
    /thẻ\s*đen|theo\s*ngày|daily[_\s-]*black|hạn\s*mức\s*ngày/.test(rawStr)
  ) {
    return 'daily_black_card';
  }
  if (rawStr === 'cashback_x2_x10' || /hoàn\s*tiền\s*x2|cashback/.test(rawStr)) {
    return 'cashback_x2_x10';
  }

  const profileMode = options?.profile?.systemMode;
  if (profileMode === 'self_spending') return 'self_spending';
  if (profileMode === 'drama_disbursement') return 'drama_disbursement';
  if (profileMode === 'daily_black_card') return 'daily_black_card';
  if (profileMode === 'cashback_x2_x10') {
    const hints = `${options?.personalRules || ''} ${options?.worldRules || ''}`;
    if (/tiêu\s*cho\s*bản\s*thân|self[_\s-]*spending/i.test(hints)) {
      return 'self_spending';
    }
    return 'cashback_x2_x10';
  }

  const hints = `${options?.personalRules || ''} ${options?.worldRules || ''}`;
  if (/tiêu\s*cho\s*bản\s*thân|self[_\s-]*spending/i.test(hints)) {
    return 'self_spending';
  }
  if (/thẻ\s*đen|theo\s*ngày/i.test(hints)) {
    return 'daily_black_card';
  }
  if (/giải\s*ngân\s*cẩu\s*huyết/i.test(hints)) {
    return 'drama_disbursement';
  }
  return DEFAULT_TYCOON_CASHBACK_PROFILE.systemMode;
}

export interface TycoonCashbackBranchRuleContext {
  openingBalanceFormatted?: string;
  wealthTier?: TycoonCashbackWealthTier;
  identityLabel?: string;
  currencyCode?: TycoonCashbackCurrencyCode;
}

export function getTycoonCashbackBranchRules(
  systemType?: TycoonCashbackModeId | null,
  openingBalanceOrContext?: string | TycoonCashbackBranchRuleContext,
): TycoonCashbackBranchRules {
  const mode = systemType || 'self_spending';
  const ctx: TycoonCashbackBranchRuleContext =
    typeof openingBalanceOrContext === 'string'
      ? { openingBalanceFormatted: openingBalanceOrContext }
      : openingBalanceOrContext || {};
  const balLabel = (ctx.openingBalanceFormatted || '').trim();
  const wealthTier: TycoonCashbackWealthTier = ctx.wealthTier || 'rock_bottom';
  const identityLabel = (ctx.identityLabel || '').trim();
  const currencyCode: TycoonCashbackCurrencyCode = ctx.currencyCode || 'CNY';
  const fmtMoney = (amt: number) => formatCashbackMoney(amt, currencyCode);
  const isWealthy = wealthTier === 'wealthy';
  const isMiddle = wealthTier === 'middle_class';

  if (mode === 'drama_disbursement') {
    const fundUsageRule = isWealthy
      ? 'Quỹ Hệ Thống chuyên giải ngân bạo kích khi Ký chủ nghiền nát đối thủ khoe mẽ tại private club, sàn đấu giá, bàn VIP hoặc áp đảo đẳng cấp trong giới thượng lưu.'
      : isMiddle
        ? 'Quỹ Hệ Thống chuyên giải ngân nóng khi Ký chủ đối đầu kẻ hợm hĩnh khoe mẽ, vượt trần đẳng cấp tầng lớp trung lưu hoặc tạo màn vả mặt cực gắt.'
        : 'Quỹ Hệ Thống chuyên giải ngân nóng khi Ký chủ kích hoạt tình huống hiểu lầm nghèo – giàu, bị coi thường hoặc vả mặt trà xanh / phú nhị đại.';

    const validSpendRule = isWealthy
      ? 'Tính các khoản chi tiêu áp đảo đẳng cấp trước đối thủ thượng lưu, tranh suất VIP/private club/đấu giá hoặc bành trướng thương hiệu cá nhân khiến giới tinh hoa chấn động.'
      : isMiddle
        ? 'Tính các khoản chi tiêu vả mặt kẻ khoe mẽ, nâng tầm đẳng cấp vượt xa chuẩn trung lưu hoặc tạo tương phản bất ngờ trước đồng nghiệp và người quen.'
        : 'Tính các khoản chi tiêu vả mặt đối thủ, tạo tương phản thân phận hoặc duy trì vỏ bọc giản dị trước gia đình và người quen.';

    const questTitle = isWealthy
      ? 'Áp Đảo Đẳng Cấp & Giải Ngân Đỉnh Cấp'
      : isMiddle
        ? 'Bứt Phá Đẳng Cấp & Giải Ngân Đầu Tiên'
        : 'Màn Vả Mặt & Giải Ngân Đầu Tiên';

    const questCondition = isWealthy
      ? 'Chi tiêu từ Quỹ Hệ Thống tại không gian cao cấp (private club, nhà hàng/lounge VIP, showroom hoặc buổi đấu giá) để áp đảo đối thủ khoe mẽ và kích hoạt giải ngân bạo kích.'
      : isMiddle
        ? 'Chi tiêu từ Quỹ Hệ Thống trong tình huống bị so bì đẳng cấp hoặc trước mặt kẻ hợm hĩnh để kích hoạt hiệu ứng vả mặt và giải ngân nóng.'
        : 'Chi tiêu từ Quỹ Hệ Thống trong tình huống bị khinh thường là người nghèo hoặc trước mặt đối thủ / trà xanh để kích hoạt hiệu ứng vả mặt.';

    const initMsg = isWealthy
      ? `【Đinh! Hệ Thống Quỹ Giải Ngân Cẩu Huyết đã liên kết】 Số dư cá nhân mở màn: ${balLabel || 'nền tảng giàu sẵn'}. Với vị thế sẵn có${identityLabel ? ` (${identityLabel})` : ''}, Ký chủ không cần giải thích bằng lời — chỉ cần xuống tiền áp đảo đẳng cấp tại các sân chơi đỉnh cao, Quỹ Hệ Thống sẽ lập tức giải ngân bạo kích!`
      : isMiddle
        ? `【Đinh! Hệ Thống Quỹ Giải Ngân Cẩu Huyết đã liên kết】 Số dư cá nhân mở màn: ${balLabel || 'ổn định'}. Đã nạp quỹ khởi đầu làm đòn bẩy vả mặt mọi kẻ hợm hĩnh và đưa Ký chủ bứt thẳng khỏi tầng lớp trung lưu!`
        : balLabel
          ? `【Đinh! Hệ Thống Quỹ Giải Ngân Cẩu Huyết đã liên kết】 Số dư cá nhân mở màn hiện tại: ${balLabel}. Càng bị nhìn bằng nửa con mắt, Quỹ Hệ Thống càng ting ting mạnh tay. Đã nạp quỹ khởi đầu chờ Ký chủ xuất chiêu!`
          : '【Đinh! Hệ Thống Quỹ Giải Ngân Cẩu Huyết đã liên kết】 Số dư chạm đáy thật thảm thương, nhưng càng bị nhìn bằng nửa con mắt, Quỹ Hệ Thống càng ting ting mạnh tay. Đã nạp quỹ khởi đầu chờ Ký chủ xuất chiêu!';

    const questMsg = isWealthy
      ? `Nhiệm vụ mới: "${questTitle}" — Xuống tiền áp đảo kẻ gáy sớm tại sân chơi thượng lưu hoặc bàn VIP để mở khóa thưởng giải ngân quy mô lớn vào Tiền Mặt Cá Nhân.`
      : isMiddle
        ? `Nhiệm vụ mới: "${questTitle}" — Chi hợp lệ để vả mặt kẻ khoe mẽ và nâng tầm đẳng cấp vượt trội, mở khóa thưởng nóng vào Tiền Mặt Cá Nhân.`
        : 'Nhiệm vụ mới: "Màn Vả Mặt & Giải Ngân Đầu Tiên" — Chi hợp lệ trong bối cảnh bị coi thường hoặc hiểu lầm nghèo khó để mở khóa thưởng nóng vào Tiền Mặt Cá Nhân.';

    return {
      systemType: 'drama_disbursement',
      label: 'Quỹ Giải Ngân Cẩu Huyết',
      shortBadge: 'Giải Ngân Cẩu Huyết',
      fundUsageRule,
      validSpendRule,
      systemTone: isWealthy
        ? 'Hệ Thống đồng hành sắc sảo kiểu quân sư giới siêu giàu, chuyên kích hoạt giải ngân bạo kích đúng khoảnh khắc Ký chủ đè bẹp đẳng cấp đối thủ.'
        : 'Hệ Thống hóng drama sắc sảo, thích kích thích màn vả mặt cực gắt và ting ting giải ngân đúng thời điểm cao trào.',
      starterFundRmb: 200_000,
      starterQuest: {
        id: 'quest_drama_init_1',
        title: questTitle,
        targetAmount: 100_000,
        spentAmount: 0,
        validCondition: questCondition,
        deadline: 'Trong 24 giờ tới',
        reward: `Giải ngân nóng +${fmtMoney(500_000)} Tiền Mặt Cá Nhân + 250 Điểm Hệ Thống`,
        cashbackMultiplier: 5,
        status: 'active',
      },
      starterMessages: [
        {
          id: 'sys_msg_init_1',
          sender: 'system',
          category: 'dialogue',
          content: initMsg,
          timestampLabel: 'Khởi tạo',
        },
        {
          id: 'sys_msg_init_2',
          sender: 'system',
          category: 'quest',
          content: questMsg,
          timestampLabel: 'Nhiệm vụ #1',
        },
      ],
    };
  }

  if (mode === 'daily_black_card') {
    const blackCardLimitStr = fmtMoney(500_000);
    const blackCardZeroStr = fmtMoney(0);
    const blackCardBonusStr = fmtMoney(200_000);
    const initMsg = isWealthy
      ? `【Đinh! Thẻ Đen Vô Hạn Theo Ngày đã kích hoạt】 Số dư cá nhân hiện hữu: ${balLabel || 'tài lực vững mạnh'}. Đã cấp thêm hạn mức Quỹ Hệ Thống hôm nay: ${blackCardLimitStr} phục vụ mở rộng trải nghiệm private club, thương hiệu bespoke, bất động sản và siêu xe. 00:00 đêm nay hạn mức chưa dùng sẽ tự reset!`
      : isMiddle
        ? `【Đinh! Thẻ Đen Vô Hạn Theo Ngày đã kích hoạt】 Số dư cá nhân mở màn: ${balLabel || 'ổn định'}. Đã cấp hạn mức Quỹ Hệ Thống hôm nay: ${blackCardLimitStr} giúp Ký chủ nâng cấp toàn diện lối sống. Lưu ý: 00:00 đêm nay toàn bộ hạn mức chưa tiêu sẽ tự reset!`
        : balLabel
          ? `【Đinh! Thẻ Đen Vô Hạn Theo Ngày đã kích hoạt】 Số dư cá nhân mở màn: ${balLabel}. Đã cấp hạn mức Quỹ Hệ Thống hôm nay: ${blackCardLimitStr}. Lưu ý: 00:00 đêm nay toàn bộ hạn mức chưa tiêu sẽ tự xóa sạch!`
          : `【Đinh! Thẻ Đen Vô Hạn Theo Ngày đã kích hoạt】 Đã cấp hạn mức Quỹ Hệ Thống hôm nay: ${blackCardLimitStr}. Lưu ý: 00:00 đêm nay toàn bộ hạn mức chưa tiêu sẽ tự xóa sạch!`;

    return {
      systemType: 'daily_black_card',
      label: 'Thẻ Đen Vô Hạn Theo Ngày',
      shortBadge: 'Thẻ Đen Theo Ngày',
      fundUsageRule:
        'Quỹ Hệ Thống cấp hạn mức Thẻ Đen khổng lồ mỗi ngày (tự reset lúc 00:00, không cộng dồn sang ngày mới).',
      validSpendRule:
        'Phải tiêu hết 100% hạn mức ngày cho trải nghiệm thực tế, mua sắm, xe cộ, private club hoặc tài sản hợp lệ trước 24:00; nghiêm cấm chuyển khoản lách luật hay rút tiền mặt giữ lại.',
      systemTone:
        'Hệ Thống lạnh lùng chuẩn xác kiểu quản gia Thẻ Đen, luôn thúc giục Ký chủ tiêu sạch hạn mức trước giờ G.',
      starterFundRmb: 500_000,
      starterQuest: {
        id: 'quest_blackcard_init_1',
        title: 'Tiêu Sạch Hạn Mức Thẻ Đen Ngày 1',
        targetAmount: 500_000,
        spentAmount: 0,
        validCondition: isWealthy
          ? `Tiêu hết toàn bộ hạn mức ${blackCardLimitStr} từ Quỹ Hệ Thống trong ngày cho private club, đồng hồ/hàng hiệu bespoke, siêu xe hoặc trải nghiệm đỉnh cấp; không tính chuyển khoản giữ hộ.`
          : `Tiêu hết toàn bộ hạn mức ${blackCardLimitStr} từ Quỹ Hệ Thống trong ngày (mua sắm, ăn chơi thượng lưu, xe/đồng hồ...); không tính chuyển khoản giữ hộ hoặc đầu cơ rửa tiền.`,
        deadline: 'Trước 00:00 đêm nay',
        reward:
          `Mở khóa Tài Sản Cứng (Bất động sản lõi trung tâm hoặc Siêu xe) + ${blackCardBonusStr} Tiền Mặt Cá Nhân + 300 Điểm Hệ Thống`,
        status: 'active',
      },
      starterMessages: [
        {
          id: 'sys_msg_init_1',
          sender: 'system',
          category: 'dialogue',
          content: initMsg,
          timestampLabel: 'Khởi tạo',
        },
        {
          id: 'sys_msg_init_2',
          sender: 'system',
          category: 'quest',
          content:
            `Nhiệm vụ ngày: "Tiêu Sạch Hạn Mức Thẻ Đen Ngày 1" (${blackCardZeroStr} / ${blackCardLimitStr}). Hoàn thành 100% để mở khóa tài sản bất động sản hoặc siêu xe vĩnh viễn.`,
          timestampLabel: 'Nhiệm vụ #1',
        },
      ],
    };
  }

  if (mode === 'cashback_x2_x10') {
    const starterFundStr = fmtMoney(100_000);
    const initMsg = isWealthy
      ? `【Đinh! Hệ Thống Hoàn Tiền Tiêu Xài x2–x10 đã kích hoạt】 Số dư cá nhân mở màn: ${balLabel || 'nền tảng giàu sẵn'}. Quỹ Hệ Thống đã nạp hạn mức khởi động ${starterFundStr} để Ký chủ khuếch đại sức chi tại các sân chơi đỉnh cấp và nhân bội dòng tiền!`
      : balLabel
        ? `【Đinh! Hệ Thống Hoàn Tiền Tiêu Xài x2–x10 đã kích hoạt】 Số dư cá nhân mở màn: ${balLabel}. Quỹ Hệ Thống đã nạp ${starterFundStr}. Tiêu càng sảng khoái, hoàn tiền về Tiền Mặt Cá Nhân càng đậm!`
        : `【Đinh! Hệ Thống Hoàn Tiền Tiêu Xài x2–x10 đã kích hoạt】 Quỹ Hệ Thống đã nạp ${starterFundStr}. Tiêu càng sảng khoái, hoàn tiền về Tiền Mặt Cá Nhân càng đậm!`;

    return {
      systemType: 'cashback_x2_x10',
      label: 'Hoàn Tiền Tiêu Xài (x2–x10 lần)',
      shortBadge: 'Hoàn Tiền x2–x10',
      fundUsageRule:
        'Quỹ Hệ Thống giải ngân cho các nhiệm vụ tiêu xài hưởng thụ, tặng quà mỹ nhân (85+ nhan sắc) hoặc mở rộng sân chơi thượng lưu.',
      validSpendRule:
        'Tính khoản chi hưởng thụ cá nhân, quà tặng mỹ nhân đạt chuẩn nhan sắc 85+ hoặc chi tiêu tạo tiếng vang đẳng cấp.',
      systemTone:
        'Hệ Thống sảng văn nhiệt tình, tính nhanh hệ số hoàn tiền x2–x10 theo độ chịu chơi.',
      starterFundRmb: 100_000,
      starterQuest: {
        id: 'quest_cashback_init_1',
        title: isWealthy
          ? 'Kích Hoạt Vòng Hoàn Tiền Thượng Lưu Đầu Tiên'
          : 'Khởi Động Hoàn Tiền Đầu Tiên',
        targetAmount: 50_000,
        spentAmount: 0,
        validCondition:
          'Dùng Quỹ Hệ Thống để chi tiêu hưởng thụ xa hoa hoặc tặng quà cho mỹ nhân đạt chuẩn nhan sắc ≥ 85.',
        deadline: 'Trong hôm nay (trước 23:59)',
        reward: 'Hoàn tiền x5 vào Tiền Mặt Cá Nhân + 200 Điểm Hệ Thống',
        cashbackMultiplier: 5,
        status: 'active',
      },
      starterMessages: [
        {
          id: 'sys_msg_init_1',
          sender: 'system',
          category: 'dialogue',
          content: initMsg,
          timestampLabel: 'Khởi tạo',
        },
      ],
    };
  }

  // Canonical default: 'self_spending' (Tiêu Cho Bản Thân)
  const selfZeroStr = fmtMoney(0);
  const selfTargetStr = fmtMoney(50_000);
  const selfQuestTitle = isWealthy
    ? 'Mở Khóa Trải Nghiệm Đỉnh Cấp Bản Thân'
    : isMiddle
      ? 'Bứt Phá Chuẩn Sống Thượng Lưu Đầu Tiên'
      : 'Nâng Cấp Trải Nghiệm Bản Thân Đầu Tiên';

  const selfInitMsg = isWealthy
    ? `【Đinh! Hệ Thống Thần Hào — Nhánh "Tiêu Cho Bản Thân" đã kích hoạt】 Số dư cá nhân hiện hữu của Ký chủ là ${balLabel || 'nền tảng giàu sẵn'}. Quỹ Hệ Thống đã giải ngân hạn mức khởi động đầu tiên để mở rộng sân chơi hưởng thụ đỉnh cấp. Nguyên tắc bất biến: mọi khoản chi từ Quỹ này chỉ hợp lệ khi phục vụ trực tiếp bản thân Ký chủ!`
    : isMiddle
      ? `【Đinh! Hệ Thống Thần Hào — Nhánh "Tiêu Cho Bản Thân" đã kích hoạt】 Số dư cá nhân mở màn của Ký chủ đang ở mức ổn định ${balLabel || ''}. Quỹ Hệ Thống đã giải ngân hạn mức đòn bẩy khởi đầu để nâng tầm lối sống vượt hẳn chuẩn trung lưu. Nhắc trước: từng xu trong Quỹ này chỉ tính khi Ký chủ tiêu cho CHÍNH MÌNH!`
      : balLabel
        ? `【Đinh! Hệ Thống Thần Hào — Nhánh "Tiêu Cho Bản Thân" đã kích hoạt】 Số dư cá nhân mở màn của Ký chủ là ${balLabel}, vừa hay Quỹ Hệ Thống đã giải ngân sẵn hạn mức khởi đầu. Nhắc trước: từng xu trong Quỹ này chỉ được tính nếu Ký chủ tiêu cho CHÍNH MÌNH!`
        : '【Đinh! Hệ Thống Thần Hào — Nhánh "Tiêu Cho Bản Thân" đã kích hoạt】 Tài khoản cá nhân của Ký chủ vừa chạm đáy, vừa hay Quỹ Hệ Thống đã giải ngân sẵn hạn mức khởi đầu. Nhắc trước: từng xu trong Quỹ này chỉ được tính nếu Ký chủ tiêu cho CHÍNH MÌNH!';

  const selfQuestMsg = isWealthy
    ? `Nhiệm vụ đầu tiên: "${selfQuestTitle}" (${selfZeroStr} / ${selfTargetStr}). Lựa chọn một trải nghiệm xứng tầm đẳng cấp (private club, ẩm thực Michelin, đồng hồ/trang phục bespoke hoặc nâng cấp sưu tầm cá nhân) — hoàn thành sẽ hoàn tiền x4 về Tiền Mặt Cá Nhân!`
    : isMiddle
      ? `Nhiệm vụ đầu tiên: "${selfQuestTitle}" (${selfZeroStr} / ${selfTargetStr}). Phá vỡ giới hạn chi tiêu quen thuộc bằng một trải nghiệm ẩm thực, thời trang hoặc nâng cấp cá nhân chuẩn thượng lưu — hoàn thành sẽ hoàn tiền x4 về Tiền Mặt Cá Nhân!`
      : `Nhiệm vụ đầu tiên: "Nâng Cấp Trải Nghiệm Bản Thân Đầu Tiên" (${selfZeroStr} / ${selfTargetStr}). Rời khỏi không gian chật hẹp hiện tại, ăn một bữa ra trò hoặc sắm sửa cho bản thân — hoàn thành sẽ hoàn tiền x4 về Tiền Mặt Cá Nhân!`;

  return {
    systemType: 'self_spending',
    label: 'Tiêu Cho Bản Thân (Hoàn Tiền x2–x10)',
    shortBadge: 'Tiêu Cho Bản Thân',
    fundUsageRule:
      'Quỹ Hệ Thống CHỈ dùng để giải ngân làm nhiệm vụ tiêu tiền cho chính bản thân Ký chủ; Tiền Mặt Cá Nhân thu về từ hoàn tiền mới được chi tiêu tự do.',
    validSpendRule:
      'CHỈ tính khoản chi trực tiếp cho trải nghiệm, ẩm thực, trang phục, đồng hồ, xe cộ, nơi ở, private club hoặc nâng cấp bản thân của chính main — TUYỆT ĐỐI KHÔNG tính mua quà, bao nuôi hay trả tiền hộ người khác.',
    systemTone: isWealthy
      ? 'Hệ Thống tinh gọn, tôn trọng đẳng cấp nhưng cực kỳ nguyên tắc; luôn khuyến khích Ký chủ mở rộng chuẩn hưởng thụ đỉnh cao cho chính mình để nhân bội hoàn tiền x2–x10.'
      : 'Hệ Thống cực kỳ nguyên tắc nhưng cũng hay trêu chọc Ký chủ nếu định lén lút lấy Quỹ Hệ Thống chi cho gái hoặc bạn bè; cực kỳ hào phóng hoàn tiền x2–x10 khi main biết tự chiều chuộng bản thân.',
    starterFundRmb: 100_000,
    starterQuest: {
      id: 'quest_self_init_1',
      title: selfQuestTitle,
      targetAmount: 50_000,
      spentAmount: 0,
      validCondition:
        'CHỈ tính khoản chi trực tiếp cho trải nghiệm, ăn uống, mua sắm đồ dùng, tài sản hoặc nâng cấp của chính bản thân main; KHÔNG tính chi hộ hay tặng quà cho người khác.',
      deadline: 'Trong hôm nay (trước 23:59)',
      reward:
        'Hoàn tiền x4 vào Tiền Mặt Cá Nhân (tiêu tự do) + 200 Điểm Tích Lũy Hệ Thống',
      cashbackMultiplier: 4,
      status: 'active',
    },
    starterMessages: [
      {
        id: 'sys_msg_init_1',
        sender: 'system',
        category: 'dialogue',
        content: selfInitMsg,
        timestampLabel: 'Khởi tạo',
      },
      {
        id: 'sys_msg_init_2',
        sender: 'system',
        category: 'quest',
        content: selfQuestMsg,
        timestampLabel: 'Nhiệm vụ #1',
      },
    ],
  };
}

export function normalizeTycoonCashbackCurrencyCode(
  raw: unknown,
): TycoonCashbackCurrencyCode | undefined {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return undefined;
  if (s === 'CNY' || s === 'RMB' || s === 'TỆ' || s === 'TE') return 'CNY';
  if (s === 'USD' || s === 'US$' || s === '$' || s === 'ĐÔ' || s === 'DOLLAR')
    return 'USD';
  if (s === 'VND' || s === 'VNĐ' || s === '₫' || s === 'Đ') return 'VND';
  if (s === 'JPY' || s === 'YEN' || s === 'YÊN') return 'JPY';
  if (s === 'KRW' || s === '₩' || s === 'WON') return 'KRW';
  if (s === 'EUR' || s === '€' || s === 'EURO') return 'EUR';
  if (s === 'GBP' || s === '£' || s === 'POUND' || s === 'BẢNG') return 'GBP';
  if (s === 'SGD' || s === 'S$') return 'SGD';
  if (s === 'AED' || s === 'DIRHAM') return 'AED';
  return undefined;
}

export function resolveTycoonCashbackCurrency(options?: {
  currencyCode?: unknown;
  profile?: Partial<TycoonCashbackProfile> | null;
  city?: string | null;
}): TycoonCashbackCurrencyOption {
  const profile = options?.profile;
  if (profile?.currencyCustomOverride && profile.currencyCode) {
    return getTycoonCashbackCurrencyMeta(profile.currencyCode);
  }
  const explicit = normalizeTycoonCashbackCurrencyCode(options?.currencyCode);
  if (explicit) {
    return getTycoonCashbackCurrencyMeta(explicit);
  }
  if (profile?.currencyCode) {
    return getTycoonCashbackCurrencyMeta(profile.currencyCode);
  }
  return detectTycoonCashbackRegion(options?.city || profile?.city).currency;
}

export function formatCashbackMoney(
  amount: number,
  currencyCode?: TycoonCashbackCurrencyCode | null,
): string {
  const code = currencyCode || 'CNY';
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  switch (code) {
    case 'USD':
      return `${sign}$${abs.toLocaleString('en-US')}`;
    case 'EUR':
      return `${sign}€${abs.toLocaleString('en-US')}`;
    case 'GBP':
      return `${sign}£${abs.toLocaleString('en-US')}`;
    case 'SGD':
      return `${sign}S$${abs.toLocaleString('en-US')}`;
    case 'AED':
      return `${sign}${abs.toLocaleString('en-US')} AED`;
    case 'VND':
      return `${sign}${abs.toLocaleString('vi-VN')}đ`;
    case 'KRW':
      return `${sign}₩${abs.toLocaleString('en-US')}`;
    case 'JPY':
      return `${sign}¥${abs.toLocaleString('en-US')}`;
    case 'CNY':
    default:
      return `${sign}¥${abs.toLocaleString('en-US')}`;
  }
}

export function formatCashbackCompactMoney(
  amount: number,
  currencyCode?: TycoonCashbackCurrencyCode | null,
): string {
  const code = currencyCode || 'CNY';
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  const fmt = (val: number, decimals = 1): string => {
    if (val % 1 === 0) return val.toFixed(0);
    return Number(val.toFixed(decimals)).toString();
  };

  if (code === 'CNY') {
    if (abs >= 100_000_000) {
      return `${sign}¥${fmt(abs / 100_000_000, 2)} ức`;
    }
    if (abs >= 1_000_000) {
      return `${sign}¥${fmt(abs / 1_000_000, 2)} triệu`;
    }
    if (abs >= 10_000) {
      return `${sign}¥${fmt(abs / 10_000, 1)} vạn`;
    }
    return `${sign}¥${Math.round(abs).toLocaleString('en-US')}`;
  }

  if (code === 'VND') {
    if (abs >= 1_000_000_000) {
      return `${sign}${fmt(abs / 1_000_000_000, 2)} tỷ đ`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${fmt(abs / 1_000_000, 1)} triệu đ`;
    }
    if (abs >= 1_000) {
      return `${sign}${fmt(abs / 1_000, 0)}K đ`;
    }
    return `${sign}${Math.round(abs).toLocaleString('vi-VN')}đ`;
  }

  const wrap = (numStr: string): string => {
    switch (code) {
      case 'USD':
        return `${sign}$${numStr}`;
      case 'EUR':
        return `${sign}€${numStr}`;
      case 'GBP':
        return `${sign}£${numStr}`;
      case 'SGD':
        return `${sign}S$${numStr}`;
      case 'AED':
        return `${sign}${numStr} AED`;
      case 'KRW':
        return `${sign}₩${numStr}`;
      case 'JPY':
        return `${sign}¥${numStr}`;
      default:
        return `${sign}¥${numStr}`;
    }
  };

  if (abs >= 1_000_000_000) return wrap(`${fmt(abs / 1_000_000_000, 2)}B`);
  if (abs >= 1_000_000) return wrap(`${fmt(abs / 1_000_000, 2)}M`);
  if (abs >= 1_000) return wrap(`${fmt(abs / 1_000, 1)}K`);
  return wrap(Math.round(abs).toLocaleString('en-US'));
}

export function formatCashbackRmb(
  amount: number,
  currencyCode?: TycoonCashbackCurrencyCode | null,
): string {
  return formatCashbackMoney(amount, currencyCode);
}

export function formatCashbackCompactRmb(
  amount: number,
  currencyCode?: TycoonCashbackCurrencyCode | null,
): string {
  return formatCashbackCompactMoney(amount, currencyCode);
}

export function formatCashbackCurrencyLabel(
  meta: MvuTycoonCashbackMeta,
  currencyCodeOverride?: TycoonCashbackCurrencyCode | null,
): string {
  const code =
    currencyCodeOverride ||
    resolveTycoonCashbackCurrency({
      currencyCode: meta.currencyCode,
      city: meta.city,
    }).code;
  return `Quỹ HT ${formatCashbackCompactMoney(meta.systemFund, code)} · Cá nhân ${formatCashbackCompactMoney(meta.personalCash, code)} · Tài sản ${formatCashbackCompactMoney(meta.totalAssetsValue, code)}`;
}

export function parseCashbackMoneyRmb(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : fallback;
  }
  const str = String(raw || '').trim();
  if (!str) return fallback;
  // Handle Vietnamese thousands-dot notation (e.g. "480.000đ" -> "480000")
  const normalizedDots = str.replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (seg) =>
    seg.replace(/\./g, ''),
  );
  const cleaned = normalizedDots.replace(/,/g, '').replace(/\s+/g, ' ');
  const m =
    /(-?\d+(?:\.\d+)?)\s*(ức|tỷ|ty|triệu|trieu|vạn|van|nghìn|nghin|k|m|b)?/i.exec(
      cleaned,
    );
  if (!m) return fallback;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return fallback;
  const unit = (m[2] || '').toLowerCase();
  let multiplier = 1;
  if (unit === 'ức') multiplier = 100_000_000;
  else if (unit === 'tỷ' || unit === 'ty' || unit === 'b')
    multiplier = 1_000_000_000;
  else if (unit === 'triệu' || unit === 'trieu' || unit === 'm')
    multiplier = 1_000_000;
  else if (unit === 'vạn' || unit === 'van') multiplier = 10_000;
  else if (unit === 'nghìn' || unit === 'nghin' || unit === 'k')
    multiplier = 1_000;
  return Math.max(0, Math.round(base * multiplier));
}

const CASHBACK_FEMALE_EXPLICIT_RX =
  /(?:^|[\s,.;:!?()[\]"'/-])(bạn\s*cùng\s*phòng\s*nữ|quản\s*gia\s*nữ|thư\s*ký\s*nữ|nữ\s*quản\s*gia|nữ\s*tổng\s*tài|nữ\s*chính|nữ\s*thần|nữ\s*sinh|nữ\s*nhân|nữ\s*phục\s*vụ|nữ\s*tiếp\s*tân|nữ\s*nhân\s*viên|nữ\s*quản\s*lý|nữ\s*diễn\s*viên|nữ\s*ca\s*sĩ|nữ\s*streamer|nữ\s*bác\s*sĩ|nữ|tiểu\s*thư|thiên\s*kim|hoa\s*khôi|mỹ\s*nhân|mỹ\s*nữ|trà\s*xanh|bạch\s*nguyệt\s*quang|phu\s*nhân|cô\s*nương|cô\s*gái|cô\s*chủ|cô\s*giáo|cô\s*ấy|cô\s*ta|cô|chị\s*gái|chị\s*họ|chị\s*ấy|chị|em\s*gái|bạn\s*gái|bạn\s*gái\s*cũ|vợ\s*cũ|người\s*yêu\s*cũ|đàn\s*chị|nàng|thiếu\s*nữ|bà\s*chủ|mẹ|dì|mợ|y\s*tá|female|woman|girl|lady|she|her|sister|actress)(?=$|[\s,.;:!?()[\]"'/-])/i;

const CASHBACK_MALE_EXPLICIT_RX =
  /(?:^|[\s,.;:!?()[\]"'/-])(bạn\s*cùng\s*phòng\s*nam|bạn\s*thân\s*nam|quản\s*gia\s*nam|thư\s*ký\s*nam|quản\s*lý\s*nam|sếp\s*nam|nam\s*tổng\s*tài|nam\s*chính|nam\s*thần|nam\s*sinh|nam\s*nhân|nam\s*nhân\s*viên|nam\s*quản\s*lý|nam\s*diễn\s*viên|nam\s*ca\s*sĩ|nam|thiếu\s*gia|công\s*tử|phú\s*nhị\s*đại|bạn\s*trai|chồng\s*cũ|anh\s*trai|anh\s*họ|anh\s*chàng|anh\s*ấy|anh\s*ta|em\s*trai|đàn\s*anh|ông\s*chủ|ông\s*bạn|ông\s*ấy|ông\s*ta|ông|chú\s*em|chú|bác|cậu\s*ta|cậu\s*ấy|cậu\s*bạn|cậu|thằng\s*bạn|thằng|bố|cha|gã|hắn|chàng\s*trai|chàng|thanh\s*niên|đàn\s*ông|con\s*trai|lão\s*đại|đại\s*ca|tình\s*địch|male|man|boy|guy|he|him|his|brother|bro|dude)(?=$|[\s,.;:!?()[\]"'/-])/i;

const CASHBACK_FEMALE_ROLE_HINT_RX =
  /(lễ\s*tân|tiếp\s*tân|tiếp\s*viên|thư\s*ký|tư\s*vấn\s*viên|người\s*mẫu|hoa\s*hậu|idol\s*nữ|nữ\s*idol|hot\s*girl|y\s*tá|nữ\s*thần)/i;

const CASHBACK_MALE_ROLE_HINT_RX =
  /(bạn\s*cùng\s*phòng|roommate|tài\s*xế|bảo\s*vệ|vệ\s*sĩ|tổng\s*giám\s*đốc|phó\s*tổng|giám\s*đốc|chủ\s*tịch|đại\s*gia|đối\s*thủ|trưởng\s*phòng|cạ\s*cứng|chiến\s*hữu|bạn\s*nhậu|anh\s*em|huấn\s*luyện\s*viên)/i;

const CASHBACK_FEMALE_GIVEN_NAMES = new Set([
  'linh',
  'nhi',
  'hương',
  'lan',
  'mai',
  'trang',
  'tuyết',
  'vy',
  'yến',
  'nhã',
  'thư',
  'uyên',
  'kiều',
  'giai',
  'mẫn',
  'hân',
  'nghi',
  'dao',
  'my',
  'mi',
  'trâm',
  'trinh',
  'thảo',
  'huyền',
  'nguyệt',
  'như',
  'quỳnh',
  'diễm',
  'hạnh',
  'oanh',
  'ngân',
  'dung',
  'nhung',
  'khả',
  'băng',
  'ly',
  'lệ',
  'trúc',
  'hiền',
  'diệu',
  'châu',
  'thúy',
  'duyên',
  'loan',
  'đào',
  'cúc',
  'ngà',
  'sương',
  'bích',
  'nhược',
  'lộ',
  'thiến',
  'dĩnh',
  'tĩnh',
  'mạn',
  'vãn',
  'nhan',
  'san',
  'vân',
  'ngọc',
  'hồng',
  'thu',
  'chi',
  'mộng',
  'thủy',
  'mỹ',
  'hiểu',
  'ngưng',
  'tịch',
  'phương',
  'lộc',
  'mịch',
  'phi',
  'tư',
  'anna',
  'emma',
  'sophia',
  'lily',
  'chloe',
  'emily',
  'olivia',
  'grace',
  'claire',
  'elena',
  'alice',
  'mia',
  'eva',
  'sara',
  'sarah',
  'lucy',
  'hannah',
  'jessica',
  'rachel',
  'victoria',
  'sophie',
  'isabella',
  'jennie',
  'jisoo',
  'lisa',
  'rose',
  'rosé',
  'yoona',
  'irene',
  'karina',
  'winter',
  'wonyoung',
  'suzy',
  'iu',
  'tzuyu',
  'mina',
  'sana',
  'momo',
  'taylor',
  'scarlett',
  'zendaya',
  'margot',
  'selena',
  'ariana',
  'bella',
  'gigi',
  'kendall',
  'kylie',
  'sydney',
  'sabrina',
  'sakura',
  'yui',
  'kanna',
  'haruka',
  'minami',
  'hana',
]);

const CASHBACK_FEMALE_MIDDLE_NAMES = new Set([
  'thị',
  'ngọc',
  'mỹ',
  'kiều',
  'tuyết',
  'thu',
  'diễm',
  'khả',
  'nhã',
  'bích',
  'tiểu',
  'hồng',
]);

const CASHBACK_MALE_GIVEN_NAMES = new Set([
  'hùng',
  'dũng',
  'hạo',
  'long',
  'phong',
  'quân',
  'tuấn',
  'kiệt',
  'lực',
  'đạt',
  'huy',
  'khoa',
  'khang',
  'khôi',
  'cường',
  'thắng',
  'thịnh',
  'phát',
  'tài',
  'tiến',
  'trung',
  'trọng',
  'tùng',
  'vũ',
  'vương',
  'hải',
  'sơn',
  'đức',
  'bảo',
  'nam',
  'bình',
  'hoàng',
  'hưng',
  'kiên',
  'lâm',
  'lộc',
  'mạnh',
  'nghĩa',
  'phúc',
  'quang',
  'quốc',
  'sang',
  'tân',
  'thành',
  'thiện',
  'thông',
  'toàn',
  'triết',
  'trí',
  'vinh',
  'việt',
  'hậu',
  'trạch',
  'thần',
  'hiên',
  'dật',
  'kiêu',
  'hàn',
  'kình',
  'tước',
  'hách',
  'đình',
  'dương',
  'hào',
  'chí',
  'đông',
  'hiếu',
  'duy',
  'minh',
  'khánh',
  'khải',
  'mặc',
  'phàm',
  'bác',
  'ngôn',
  'david',
  'alex',
  'kevin',
  'daniel',
  'michael',
  'james',
  'john',
  'lucas',
  'leo',
  'ryan',
  'eric',
  'jason',
  'mark',
  'peter',
  'tom',
  'jack',
  'william',
  'henry',
  'thomas',
  'chris',
]);

const CASHBACK_MALE_MIDDLE_NAMES = new Set([
  'văn',
  'đức',
  'quốc',
  'mạnh',
  'tiến',
  'hữu',
  'công',
  'trọng',
  'chí',
  'đình',
  'duy',
  'quang',
  'tuấn',
  'hạo',
  'minh',
  'hoàng',
  'khải',
  'bá',
  'tấn',
  'đăng',
  'thế',
]);

const CASHBACK_MALE_COMPOUND_GIVEN_RX =
  /\b(hạo\s*nhiên|tử\s*hiên|tử\s*mặc|tử\s*thần|trạch\s*vũ|nhất\s*phàm|nhất\s*bác|vũ\s*trạch|gia\s*hào|gia\s*khang|gia\s*huy|gia\s*bảo|minh\s*quân|minh\s*khôi|minh\s*triết|thiên\s*vũ|trác\s*nhiên)\b/i;

export function normalizeTycoonCashbackGender(
  raw: unknown,
): TycoonCashbackRelationGender | undefined {
  const g = String(raw || '')
    .toLocaleLowerCase('vi-VN')
    .trim();
  if (!g) return undefined;
  if (
    /^(nữ|nu|female|woman|girl|f|cô|chị|bà|she|her)$/i.test(g) ||
    /\b(nữ|female|woman|girl)\b/i.test(g)
  ) {
    return 'female';
  }
  if (
    /^(nam|male|man|boy|m|ông|anh|he|him)$/i.test(g) ||
    /\b(nam|male|man|boy)\b/i.test(g)
  ) {
    return 'male';
  }
  return undefined;
}

export function inferTycoonCashbackRelationGender(input: {
  gender?: unknown;
  name?: string;
  role?: string;
  kind?: string;
  shockLevel?: string;
  note?: string;
  statusNote?: string;
  beautyScore?: number;
}): TycoonCashbackRelationGender {
  // 1. Explicit gender field always wins
  const explicit = normalizeTycoonCashbackGender(input.gender);
  if (explicit) return explicit;

  const stripPlaceNam = (text: string) =>
    text.replace(
      /\b(việt\s*nam|đông\s*nam|nam\s*kinh|hà\s*nam|quảng\s*nam|hồ\s*nam|nam\s*sơn|nam\s*thành|trung\s*nam|phía\s*nam|miền\s*nam|hướng\s*nam)\b/gi,
      ' ',
    );

  const roleOnly = stripPlaceNam(`${input.role || ''} ${input.kind || ''}`);
  const noteContext = stripPlaceNam(
    [input.shockLevel || '', input.note || '', input.statusNote || ''].join(' '),
  );

  // 2. Role-level explicit gender markers take priority over narrative notes
  const roleHasFemale = CASHBACK_FEMALE_EXPLICIT_RX.test(roleOnly);
  const roleHasMale = CASHBACK_MALE_EXPLICIT_RX.test(roleOnly);
  if (roleHasFemale && !roleHasMale) return 'female';
  if (roleHasMale && !roleHasFemale) return 'male';

  // 3. Role-level strong hints (checked BEFORE beautyScore so roommates/drivers/rivals stay male)
  const roleHintMale = CASHBACK_MALE_ROLE_HINT_RX.test(roleOnly);
  const roleHintFemale = CASHBACK_FEMALE_ROLE_HINT_RX.test(roleOnly);
  if (roleHintMale && !roleHintFemale && !roleHasFemale) return 'male';
  if (roleHintFemale && !roleHintMale && !roleHasMale) return 'female';

  // Standalone "anh" / "em" in role/title
  if (
    /(?:^|[\s,.;:!?()[\]"'/-])anh(?=$|[\s,.;:!?()[\]"'/-])/i.test(roleOnly)
  ) {
    return 'male';
  }
  if (
    /(?:^|[\s,.;:!?()[\]"'/-])em(?=$|[\s,.;:!?()[\]"'/-])/i.test(roleOnly)
  ) {
    return 'female';
  }

  // 4. Narrative context / pronouns ("cậu ta", "anh ta", "bạn cùng phòng nam", "cô ta", "nàng"...)
  const noteHasFemale = CASHBACK_FEMALE_EXPLICIT_RX.test(noteContext);
  const noteHasMale = CASHBACK_MALE_EXPLICIT_RX.test(noteContext);
  if (noteHasMale && !noteHasFemale) return 'male';
  if (noteHasFemale && !noteHasMale) return 'female';

  // 5. Name token & compound analysis (ignoring surname on multi-word names)
  const cleanName = (input.name || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\s]/gu, ' ')
    .trim()
    .toLocaleLowerCase('vi-VN');

  if (cleanName && CASHBACK_MALE_COMPOUND_GIVEN_RX.test(cleanName)) {
    return 'male';
  }

  const tokens = cleanName.split(/\s+/).filter(Boolean);
  if (tokens.length > 0) {
    const lastToken = tokens[tokens.length - 1];
    const middleTokens = tokens.length >= 3 ? tokens.slice(1, -1) : [];

    if (middleTokens.some((t) => CASHBACK_MALE_MIDDLE_NAMES.has(t))) {
      return 'male';
    }
    if (middleTokens.some((t) => CASHBACK_FEMALE_MIDDLE_NAMES.has(t))) {
      return 'female';
    }
    if (CASHBACK_MALE_GIVEN_NAMES.has(lastToken)) {
      return 'male';
    }
    if (CASHBACK_FEMALE_GIVEN_NAMES.has(lastToken)) {
      return 'female';
    }
  }

  // 6. Weak tie-breaker: only high female-tier beautyScore (>= 80) when no male hint matched
  if (typeof input.beautyScore === 'number' && input.beautyScore >= 80) {
    return 'female';
  }

  // 7. Do NOT blindly push ambiguous NPCs into Female
  return 'male';
}

function normalizeCity(raw: unknown, fallback: TycoonCashbackCity): TycoonCashbackCity {
  const s = String(raw || '').trim();
  if (!s) return fallback || DEFAULT_TYCOON_CASHBACK_PROFILE.city;
  if (s === 'Thượng Hải' || /^thượng\s*hải$|^shanghai$/i.test(s)) return 'Thượng Hải';
  if (s === 'Hàng Châu' || /^hàng\s*châu$|^hangzhou$/i.test(s)) return 'Hàng Châu';
  if (s === 'Thâm Quyến' || /^thâm\s*quyến$|^shenzhen$/i.test(s)) return 'Thâm Quyến';
  if (s === 'Bắc Kinh' || /^bắc\s*kinh$|^beijing$/i.test(s)) return 'Bắc Kinh';
  if (s === 'Thành Đô' || /^thành\s*đô$|^chengdu$/i.test(s)) return 'Thành Đô';
  return s;
}

function normalizeDramaMode(
  raw: unknown,
  fallback: TycoonCashbackDramaMode,
): TycoonCashbackDramaMode {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'heavy_dogblood' || /đậm|heavy|intense|cao/.test(s)) {
    return 'heavy_dogblood';
  }
  if (s === 'balanced_fun' || /cân\s*bằng|balanced/.test(s)) {
    return 'balanced_fun';
  }
  return fallback;
}

function normalizeAssetCategory(raw: unknown): MvuTycoonCashbackAssetCategory {
  const s = String(raw || '').toLowerCase();
  if (/real_estate|nhà|biệt\s*thự|penthouse|căn\s*hộ|bất\s*động\s*sản|villa/.test(s)) {
    return 'real_estate';
  }
  if (/supercar|xe|ferrari|lamborghini|porsche|rolls|maybach|bugatti|koenigsegg/.test(s)) {
    return 'supercar';
  }
  if (/equity|cổ\s*phần|cổ\s*phiếu|tập\s*đoàn|công\s*ty|hđqt/.test(s)) {
    return 'equity';
  }
  if (/luxury|đồng\s*hồ|patek|richard\s*mille|rolex|hàng\s*hiệu|túi|hermes|lv/.test(s)) {
    return 'luxury';
  }
  return 'other';
}

function sanitizeAssets(raw: unknown): MvuTycoonCashbackAssetItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MvuTycoonCashbackAssetItem[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (!clean) continue;
      out.push({
        name: clean,
        category: normalizeAssetCategory(clean),
        estimatedValueRmb: parseCashbackMoneyRmb(clean, 0),
      });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const name = String(o.name || o.title || '').trim();
    if (!name) continue;
    const estimatedValueRmb = parseCashbackMoneyRmb(
      o.estimatedValueRmb ?? o.valueRmb ?? o.value ?? o.price,
      0,
    );
    const note = String(o.note || o.desc || '').trim();
    out.push({
      name,
      category: normalizeAssetCategory(o.category || o.type || name),
      estimatedValueRmb,
      ...(note ? { note } : {}),
    });
  }
  return out.slice(0, 24);
}

function sanitizeQuestStatus(
  rawStatus: unknown,
  spentAmount: number,
  targetAmount: number,
): MvuTycoonCashbackQuestStatus {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'claimed' || /đã\s*nhận|claimed|nhận\s*thưởng\s*xong/.test(s)) {
    return 'claimed';
  }
  if (s === 'failed' || /thất\s*bại|hết\s*hạn|failed|expired/.test(s)) {
    return 'failed';
  }
  if (
    s === 'completed' ||
    /hoàn\s*thành|đủ\s*điều\s*kiện|completed|done|ready/.test(s) ||
    (targetAmount > 0 && spentAmount >= targetAmount)
  ) {
    return 'completed';
  }
  return 'active';
}

function dedupeTycoonQuestsByIdKeepLatest(
  list: MvuTycoonCashbackQuestItem[],
): MvuTycoonCashbackQuestItem[] {
  const byIdIdx = new Map<string, number>();
  const out: MvuTycoonCashbackQuestItem[] = [];
  for (const q of list) {
    const idKey = String(q.id || '').trim().toLowerCase();
    if (idKey && byIdIdx.has(idKey)) {
      const idx = byIdIdx.get(idKey)!;
      const prev = out[idx];
      out[idx] = {
        ...q,
        status: prev.status === 'claimed' ? 'claimed' : q.status,
      };
    } else {
      if (idKey) byIdIdx.set(idKey, out.length);
      out.push(q);
    }
  }
  return out.slice(0, 12);
}

function sanitizeQuests(
  raw: unknown,
  defaultRule: string,
): MvuTycoonCashbackQuestItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MvuTycoonCashbackQuestItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const title = String(
      o.title || o.name || o.questName || o.tenNhiemVu || '',
    ).trim();
    if (!title) continue;
    const targetAmount = Math.max(
      1,
      parseCashbackMoneyRmb(
        o.targetAmount ?? o.quota ?? o.hanMuc ?? o.target ?? o.limit,
        50_000,
      ),
    );
    const spentAmount = parseCashbackMoneyRmb(
      o.spentAmount ?? o.spent ?? o.daTieu ?? o.progress,
      0,
    );
    const validCondition = String(
      o.validCondition ||
        o.condition ||
        o.rule ||
        o.dieuKienHopLe ||
        o.dieuKien ||
        defaultRule,
    ).trim();
    const deadline = String(
      o.deadline || o.timeLimit || o.thoiHan || 'Trong ngày',
    ).trim();
    const reward = String(
      o.reward || o.phanThuong || 'Hoàn tiền & Điểm Tích Lũy Hệ Thống',
    ).trim();
    const rawMult = Number(o.cashbackMultiplier ?? o.multiplier);
    const status = sanitizeQuestStatus(o.status, spentAmount, targetAmount);
    const id =
      String(o.id || '').trim() ||
      `quest_${i + 1}_${title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`;

    out.push({
      id,
      title,
      targetAmount,
      spentAmount,
      validCondition,
      deadline,
      reward,
      ...(Number.isFinite(rawMult) && rawMult > 1
        ? { cashbackMultiplier: Math.round(rawMult * 10) / 10 }
        : {}),
      status,
    });
  }
  return dedupeTycoonQuestsByIdKeepLatest(out);
}

function normalizeMessageSender(raw: unknown): MvuTycoonCashbackMessageSender {
  const s = String(raw || '').toLowerCase();
  if (s === 'mc' || s === 'user' || s === 'player' || s === 'main') {
    return 'mc';
  }
  return 'system';
}

function normalizeMessageCategory(
  raw: unknown,
  sender: MvuTycoonCashbackMessageSender,
): MvuTycoonCashbackMessageCategory {
  if (sender === 'mc') return 'user_query';
  const s = String(raw || '').toLowerCase();
  if (s === 'quest' || /nhiệm\s*vụ|quest/.test(s)) return 'quest';
  if (s === 'cashback' || /hoàn\s*tiền|giải\s*ngân|ting\s*ting|thưởng/.test(s)) {
    return 'cashback';
  }
  if (s === 'tease' || /trêu|cà\s*khịa|tease/.test(s)) return 'tease';
  if (s === 'warning' || /cảnh\s*báo|vi\s*phạm|từ\s*chối|warning/.test(s)) {
    return 'warning';
  }
  return 'dialogue';
}

function sanitizeSystemMessages(raw: unknown): MvuTycoonCashbackMessageItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MvuTycoonCashbackMessageItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (typeof item === 'string') {
      const clean = item.trim();
      if (!clean) continue;
      out.push({
        id: `sys_msg_${i + 1}`,
        sender: 'system',
        category: 'dialogue',
        content: clean,
      });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const content = String(o.content || o.text || o.message || '').trim();
    if (!content) continue;
    const sender = normalizeMessageSender(o.sender || o.role || o.from);
    const category = normalizeMessageCategory(o.category || o.type, sender);
    const timestampLabel = String(
      o.timestampLabel || o.time || o.timestamp || '',
    ).trim();
    const rawDelta =
      o.amountDelta !== undefined
        ? parseCashbackMoneyRmb(o.amountDelta, 0)
        : undefined;
    const id =
      String(o.id || '').trim() ||
      `sys_msg_${i + 1}_${content.length}`;
    out.push({
      id,
      sender,
      category,
      content,
      ...(timestampLabel ? { timestampLabel } : {}),
      ...(rawDelta && rawDelta > 0 ? { amountDelta: rawDelta } : {}),
    });
  }
  return out.slice(-30);
}

function sanitizeRelationships(raw: unknown): MvuTycoonCashbackRelationItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MvuTycoonCashbackRelationItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const name = String(o.name || '').trim();
    if (!name) continue;
    const role = String(o.role || o.kind || 'Nhân mạch').trim();
    const rawBeauty = Number(o.beautyScore ?? o.beauty ?? o.nhanSac);
    const rawAff = Number(o.affinity ?? o.haoCam);
    const shockLevel = String(o.shockLevel || o.kinhNgac || '').trim();
    const note = String(o.note || o.statusNote || '').trim();
    const rawGender =
      o.gender ?? o.sex ?? o.gioiTinh ?? o.gioi_tinh ?? o['giới tính'];
    const gender = inferTycoonCashbackRelationGender({
      gender: rawGender,
      name,
      role,
      shockLevel,
      note,
      beautyScore: Number.isFinite(rawBeauty) ? rawBeauty : undefined,
    });
    const beautyScore =
      gender === 'female' && Number.isFinite(rawBeauty) && rawBeauty > 0
        ? Math.min(100, Math.max(0, Math.round(rawBeauty)))
        : undefined;
    out.push({
      name,
      role,
      gender,
      ...(beautyScore !== undefined ? { beautyScore } : {}),
      affinity: Number.isFinite(rawAff)
        ? Math.min(100, Math.max(0, Math.round(rawAff)))
        : 50,
      ...(shockLevel ? { shockLevel } : {}),
      ...(note ? { note } : {}),
    });
  }
  return out.slice(0, 20);
}

export function createDefaultTycoonCashbackMeta(
  profile?: Partial<TycoonCashbackProfile> | null,
  _mcName?: string,
  clockLabel?: string,
  world?: Partial<WorldInfo> | null,
  player?: Partial<PlayerInfo> | null,
): MvuTycoonCashbackMeta {
  const normalized = normalizeTycoonCashbackProfile(profile);
  const resolvedSystemType = resolveTycoonCashbackSystemType({
    profile: normalized,
    worldRules: world?.rules,
    personalRules: player?.personalRules,
  });
  const openingBal = resolveTycoonCashbackOpeningBalance(normalized);
  const identity = resolveTycoonCashbackIdentity(normalized);
  const resolvedCurrency = resolveTycoonCashbackCurrency({
    profile: normalized,
    city: normalized.city,
  });
  const branch = getTycoonCashbackBranchRules(resolvedSystemType, {
    openingBalanceFormatted: openingBal.formatted,
    wealthTier: openingBal.wealthTier,
    identityLabel: identity.label,
    currencyCode: resolvedCurrency.code,
  });

  return {
    systemType: resolvedSystemType,
    systemTypeLabel: branch.label,
    systemRuleSummary: branch.validSpendRule,
    city: normalized.city,
    currencyCode: resolvedCurrency.code,
    dramaMode: normalized.dramaMode,
    storyDate: clockLabel || 'Thứ Ba · 12/05/2026 · 09:30',
    systemFund: branch.starterFundRmb,
    personalCash: openingBal.amount,
    totalAssetsValue: 0,
    systemLevel: 1,
    systemPoints: 0,
    systemPointsNext: 1000,
    ...(resolvedSystemType === 'daily_black_card'
      ? {
          dailySpendLimit: branch.starterFundRmb,
          dailySpentAmount: 0,
        }
      : {}),
    assets: [],
    activeQuests: [branch.starterQuest],
    systemMessages: branch.starterMessages,
    relationships: [],
  };
}

export function sanitizeMvuTycoonCashbackMeta(
  raw: Record<string, unknown>,
  fallback?: MvuTycoonCashbackMeta | null,
  profile?: Partial<TycoonCashbackProfile> | null,
): MvuTycoonCashbackMeta {
  const base = fallback || createDefaultTycoonCashbackMeta(profile);
  const systemType = fallback?.systemType
    ? resolveTycoonCashbackSystemType({
        rawSystemType: raw.systemType ?? raw.systemMode ?? fallback.systemType,
        profile,
      })
    : resolveTycoonCashbackSystemType({
        rawSystemType: raw.systemType ?? raw.systemMode ?? profile?.systemMode,
        profile,
      });
  const resolvedCity = normalizeCity(raw.city ?? raw.location, base.city);
  const resolvedCurrency = resolveTycoonCashbackCurrency({
    currencyCode: raw.currencyCode ?? raw.currency ?? base.currencyCode,
    profile,
    city: resolvedCity,
  });
  const profileOpening = profile
    ? resolveTycoonCashbackOpeningBalance(profile)
    : null;
  const profileIdentity = profile
    ? resolveTycoonCashbackIdentity(profile)
    : null;
  const branch = getTycoonCashbackBranchRules(
    systemType,
    profileOpening
      ? {
          openingBalanceFormatted: profileOpening.formatted,
          wealthTier: profileOpening.wealthTier,
          identityLabel: profileIdentity?.label,
          currencyCode: resolvedCurrency.code,
        }
      : { currencyCode: resolvedCurrency.code },
  );

  const systemFund = parseCashbackMoneyRmb(
    raw.systemFund ?? raw.quyHeThong ?? raw.fundBalance,
    base.systemFund,
  );
  const personalCash = parseCashbackMoneyRmb(
    raw.personalCash ?? raw.tienMatCaNhan ?? raw.cashBalance ?? raw.personalBalance,
    base.personalCash,
  );

  const parsedAssets = sanitizeAssets(raw.assets ?? raw.taiSan);
  const assets = parsedAssets.length > 0 ? parsedAssets : base.assets;
  const computedAssetsSum = assets.reduce(
    (sum, a) => sum + (a.estimatedValueRmb || 0),
    0,
  );
  const rawTotalAssets = parseCashbackMoneyRmb(
    raw.totalAssetsValue ?? raw.totalAssets ?? raw.tongTaiSan,
    base.totalAssetsValue,
  );
  const totalAssetsValue = Math.max(rawTotalAssets, computedAssetsSum);

  const rawLv = Number(raw.systemLevel ?? raw.capDoHeThong ?? raw.level);
  const systemLevel =
    Number.isFinite(rawLv) && rawLv >= 1
      ? Math.min(99, Math.round(rawLv))
      : base.systemLevel;

  const rawPts = Number(
    raw.systemPoints ?? raw.diemTichLuy ?? raw.points ?? raw.exp,
  );
  const systemPoints =
    Number.isFinite(rawPts) && rawPts >= 0
      ? Math.round(rawPts)
      : base.systemPoints;

  const rawPtsNext = Number(raw.systemPointsNext ?? raw.pointsNext);
  const systemPointsNext =
    Number.isFinite(rawPtsNext) && rawPtsNext > 0
      ? Math.round(rawPtsNext)
      : systemLevel * 1000;

  const parsedQuests = sanitizeQuests(
    raw.activeQuests ?? raw.quests ?? raw.nhiemVu,
    branch.validSpendRule,
  );
  const activeQuests = parsedQuests.length > 0 ? parsedQuests : base.activeQuests;

  const parsedMessages = sanitizeSystemMessages(
    raw.systemMessages ?? raw.messages ?? raw.systemDialogue ?? raw.kenhHeThong,
  );
  const systemMessages =
    parsedMessages.length > 0 ? parsedMessages : base.systemMessages;

  const parsedRels = sanitizeRelationships(
    raw.relationships ?? raw.relations ?? raw.nhanMach,
  );
  const relationships = parsedRels.length > 0 ? parsedRels : base.relationships;

  const dailySpendLimit =
    raw.dailySpendLimit !== undefined
      ? parseCashbackMoneyRmb(raw.dailySpendLimit, base.dailySpendLimit ?? 0)
      : base.dailySpendLimit;
  const dailySpentAmount =
    raw.dailySpentAmount !== undefined
      ? parseCashbackMoneyRmb(raw.dailySpentAmount, base.dailySpentAmount ?? 0)
      : base.dailySpentAmount;

  const headline = String(raw.headline || base.headline || '').trim();

  return {
    systemType,
    systemTypeLabel:
      String(raw.systemTypeLabel || '').trim() || branch.label,
    systemRuleSummary:
      String(raw.systemRuleSummary || '').trim() || branch.validSpendRule,
    city: resolvedCity,
    currencyCode: resolvedCurrency.code,
    dramaMode: normalizeDramaMode(raw.dramaMode, base.dramaMode),
    storyDate: String(raw.storyDate || raw.date || base.storyDate).trim(),
    systemFund,
    personalCash,
    totalAssetsValue,
    systemLevel,
    systemPoints,
    systemPointsNext,
    ...(dailySpendLimit !== undefined ? { dailySpendLimit } : {}),
    ...(dailySpentAmount !== undefined ? { dailySpentAmount } : {}),
    assets,
    activeQuests,
    systemMessages,
    relationships,
    ...(headline ? { headline } : {}),
  };
}

export function mergeMvuTycoonCashbackMeta(
  prev?: MvuTycoonCashbackMeta | null,
  incoming?: MvuTycoonCashbackMeta | null,
): MvuTycoonCashbackMeta | undefined {
  if (!prev && !incoming) return undefined;
  if (!prev) return incoming || undefined;
  if (!incoming) return prev;

  // Always lock character-creation systemType from prev if valid
  const systemType = prev.systemType || incoming.systemType;
  const mergedCity = incoming.city || prev.city;
  const mergedCurrencyCode = resolveTycoonCashbackCurrency({
    currencyCode: incoming.currencyCode || prev.currencyCode,
    city: mergedCity,
  }).code;
  const branch = getTycoonCashbackBranchRules(systemType, {
    currencyCode: mergedCurrencyCode,
  });

  // Merge quests preserving locally claimed statuses and deduplicating by id & title (keep latest)
  const prevQuestByKey = new Map<string, MvuTycoonCashbackQuestItem>();
  for (const q of prev.activeQuests || []) {
    const idKey = q.id.trim().toLowerCase();
    const titleKey = q.title.trim().toLowerCase();
    if (idKey) prevQuestByKey.set(idKey, q);
    if (titleKey) prevQuestByKey.set(titleKey, q);
  }

  const mergedQuests: MvuTycoonCashbackQuestItem[] = [];
  const seenQuestIds = new Set<string>();
  const seenQuestTitle = new Set<string>();
  for (const q of incoming.activeQuests || []) {
    const idKey = q.id.trim().toLowerCase();
    const titleKey = q.title.trim().toLowerCase();
    const matchedPrev =
      (idKey ? prevQuestByKey.get(idKey) : undefined) ||
      (titleKey ? prevQuestByKey.get(titleKey) : undefined);
    const finalStatus: MvuTycoonCashbackQuestStatus =
      matchedPrev?.status === 'claimed' ? 'claimed' : q.status;
    mergedQuests.push({
      ...q,
      status: finalStatus,
    });
    if (idKey) seenQuestIds.add(idKey);
    if (titleKey) seenQuestTitle.add(titleKey);
  }
  // Keep still-active quests from prev if incoming omitted them transiently (skip same id OR title)
  for (const pq of prev.activeQuests || []) {
    const idKey = pq.id.trim().toLowerCase();
    const titleKey = pq.title.trim().toLowerCase();
    if (
      !(idKey && seenQuestIds.has(idKey)) &&
      !seenQuestTitle.has(titleKey) &&
      pq.status === 'active'
    ) {
      mergedQuests.push(pq);
      if (idKey) seenQuestIds.add(idKey);
      if (titleKey) seenQuestTitle.add(titleKey);
    }
  }
  const dedupedMergedQuests = dedupeTycoonQuestsByIdKeepLatest(mergedQuests);

  // Merge system messages chronologically without duplicating recent content
  const mergedMessages: MvuTycoonCashbackMessageItem[] = [
    ...(prev.systemMessages || []),
  ];
  const seenContents = new Set(
    mergedMessages.map((m) => `${m.sender}:${m.content.trim().toLowerCase()}`),
  );
  for (const msg of incoming.systemMessages || []) {
    const key = `${msg.sender}:${msg.content.trim().toLowerCase()}`;
    if (!seenContents.has(key)) {
      mergedMessages.push(msg);
      seenContents.add(key);
    }
  }

  // Merge assets by normalized name
  const assetMap = new Map<string, MvuTycoonCashbackAssetItem>();
  for (const a of prev.assets || []) {
    assetMap.set(a.name.trim().toLowerCase(), a);
  }
  for (const a of incoming.assets || []) {
    assetMap.set(a.name.trim().toLowerCase(), a);
  }
  const mergedAssets = Array.from(assetMap.values()).slice(0, 24);
  const assetsSum = mergedAssets.reduce(
    (sum, a) => sum + (a.estimatedValueRmb || 0),
    0,
  );

  // Merge relationships without silently deleting met characters
  const relMap = new Map<string, MvuTycoonCashbackRelationItem>();
  for (const r of prev.relationships || []) {
    relMap.set(r.name.trim().toLowerCase(), r);
  }
  for (const r of incoming.relationships || []) {
    const key = r.name.trim().toLowerCase();
    const oldR = relMap.get(key);
    const mergedGender =
      r.gender ||
      oldR?.gender ||
      inferTycoonCashbackRelationGender({
        name: r.name,
        role: r.role || oldR?.role,
        shockLevel: r.shockLevel || oldR?.shockLevel,
        note: r.note || oldR?.note,
        beautyScore: r.beautyScore ?? oldR?.beautyScore,
      });
    relMap.set(key, {
      ...(oldR || {}),
      ...r,
      gender: mergedGender,
      beautyScore:
        mergedGender === 'female' ? r.beautyScore ?? oldR?.beautyScore : undefined,
      shockLevel: r.shockLevel || oldR?.shockLevel,
      note: r.note || oldR?.note,
    });
  }

  const nextLevel = Math.max(prev.systemLevel || 1, incoming.systemLevel || 1);

  return {
    systemType,
    systemTypeLabel: branch.label,
    systemRuleSummary: incoming.systemRuleSummary || prev.systemRuleSummary || branch.validSpendRule,
    city: mergedCity,
    currencyCode: mergedCurrencyCode,
    dramaMode: incoming.dramaMode || prev.dramaMode,
    storyDate: incoming.storyDate || prev.storyDate,
    systemFund: Number.isFinite(incoming.systemFund)
      ? incoming.systemFund
      : prev.systemFund,
    personalCash: Number.isFinite(incoming.personalCash)
      ? incoming.personalCash
      : prev.personalCash,
    totalAssetsValue: Math.max(
      Number.isFinite(incoming.totalAssetsValue)
        ? incoming.totalAssetsValue
        : prev.totalAssetsValue,
      assetsSum,
    ),
    systemLevel: nextLevel,
    systemPoints: Number.isFinite(incoming.systemPoints)
      ? incoming.systemPoints
      : prev.systemPoints,
    systemPointsNext: incoming.systemPointsNext || nextLevel * 1000,
    ...(incoming.dailySpendLimit !== undefined || prev.dailySpendLimit !== undefined
      ? {
          dailySpendLimit:
            incoming.dailySpendLimit ?? prev.dailySpendLimit,
          dailySpentAmount:
            incoming.dailySpentAmount ?? prev.dailySpentAmount ?? 0,
        }
      : {}),
    assets: mergedAssets,
    activeQuests: dedupedMergedQuests,
    systemMessages: mergedMessages.slice(-30),
    relationships: Array.from(relMap.values()).slice(0, 20),
    ...(incoming.headline || prev.headline
      ? { headline: incoming.headline || prev.headline }
      : {}),
  };
}

export function syncTycoonCashbackSnapshotFromMeta(
  meta: MvuTycoonCashbackMeta,
  baseSnapshot?: MvuSnapshot | null,
  mcName?: string,
): MvuSnapshot {
  const currencyCode = resolveTycoonCashbackCurrency({
    currencyCode: meta.currencyCode,
    city: meta.city,
  }).code;
  const branch = getTycoonCashbackBranchRules(meta.systemType, {
    currencyCode,
  });
  const normalizedMeta: MvuTycoonCashbackMeta = {
    ...meta,
    currencyCode,
    systemTypeLabel: meta.systemTypeLabel || branch.label,
    systemRuleSummary: meta.systemRuleSummary || branch.validSpendRule,
  };

  const prevDestiny = baseSnapshot?.destiny || ({} as MvuDestinyProfile);
  const syncedRelations: MvuRelationItem[] =
    normalizedMeta.relationships.length > 0
      ? normalizedMeta.relationships.map((r) => {
          const gender = inferTycoonCashbackRelationGender({
            gender: r.gender,
            name: r.name,
            role: r.role,
            shockLevel: r.shockLevel,
            note: r.note,
            beautyScore: r.beautyScore,
          });
          return {
            name: r.name,
            kind: r.role || 'Nhân mạch',
            realm:
              gender === 'female' &&
              typeof r.beautyScore === 'number' &&
              r.beautyScore > 0
                ? `Nhan sắc ${r.beautyScore}/100`
                : r.role || 'Nhân vật',
            faction: normalizedMeta.city || '',
            attitude: r.shockLevel || r.role || 'Bình thường',
            affinity: r.affinity,
            statusNote: r.note || r.shockLevel || r.role,
          };
        })
      : baseSnapshot?.relations || [];

  const activeQuestCount = normalizedMeta.activeQuests.filter(
    (q) => q.status === 'active' || q.status === 'completed',
  ).length;

  const nextSnap: MvuSnapshot = {
    ...(baseSnapshot || {}),
    destiny: {
      ...prevDestiny,
      name: prevDestiny.name || mcName || 'Trần Mặc',
      title: `Hệ Thống Lv.${normalizedMeta.systemLevel} · ${branch.shortBadge}`,
      realm: `${branch.shortBadge} · ${normalizedMeta.systemPoints}/${normalizedMeta.systemPointsNext || normalizedMeta.systemLevel * 1000} Điểm`,
      aptitude: branch.label,
      faction: `Quỹ HT ${formatCashbackCompactMoney(normalizedMeta.systemFund, currencyCode)}`,
      location: normalizedMeta.city,
    },
    vitals: {
      ...(baseSnapshot?.vitals || {}),
      hp: baseSnapshot?.vitals?.hp || { current: 100, max: 100 },
      condition: `${activeQuestCount} nhiệm vụ đang mở`,
      currency: formatCashbackCurrencyLabel(normalizedMeta, currencyCode),
      reputation: `Tổng tài sản ${formatCashbackCompactMoney(normalizedMeta.totalAssetsValue, currencyCode)}`,
    },
    techniques: baseSnapshot?.techniques || [],
    inventory: baseSnapshot?.inventory || [],
    relations: syncedRelations,
    tycoonCashback: normalizedMeta,
  };

  // Strictly isolate from Showbiz and Thương Trường Tycoon MVU keys
  delete nextSnap.showbiz;
  delete nextSnap.tycoon;
  return nextSnap;
}

export function buildTycoonCashbackProfilePromptBlock(
  profile?: Partial<TycoonCashbackProfile> | null,
  worldRules?: string,
  personalRules?: string,
): string {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const identity = resolveTycoonCashbackIdentity(p);
  const openingBal = resolveTycoonCashbackOpeningBalance(p);
  const resolvedType = resolveTycoonCashbackSystemType({
    profile: p,
    worldRules,
    personalRules,
  });
  const branch = getTycoonCashbackBranchRules(resolvedType, {
    openingBalanceFormatted: openingBal.formatted,
    wealthTier: openingBal.wealthTier,
    identityLabel: identity.label,
    currencyCode: region.currency.code,
  });
  const dramaMeta = getTycoonCashbackDramaMeta(p.dramaMode);
  const modeMeta = getTycoonCashbackModeMeta(resolvedType);
  const usdApprox = Math.round(openingBal.usdEquivalent).toLocaleString('en-US');
  const cnyApprox = Math.round(openingBal.cnyEquivalent).toLocaleString('vi-VN');

  return [
    '[HỒ SƠ KHỞI ĐẦU THẦN HÀO CẨU HUYẾT — BẮT BUỘC TUÂN THỦ 100%]',
    `- Thành phố & Khu vực xuất phát: ${region.city} (${region.countryLabel} · năm 2026).`,
    `- Đơn vị tiền tệ & Hệ sinh thái địa phương: ${region.currency.label} (mã tiền tệ MVU currencyCode = "${region.currency.code}", số dư mở màn: ${openingBal.formatted}) · MXH: ${region.socialApps} · Ngân hàng/Thanh toán: ${region.bankingApps}.`,
    `- Số dư tiền mặt cá nhân mở màn (bắt buộc đồng bộ ở lượt đầu): ${openingBal.formatted} (giá trị MVU personalCash khởi đầu = ${openingBal.amount}; quy đổi tương đương ~$${usdApprox} USD / ~${cnyApprox} tệ).`,
    `- PHÂN TẦNG QUY MÔ TÀI SẢN MỞ MÀN (BẮT BUỘC): ${openingBal.wealthTierMeta.label}.`,
    `- Thân phận / Nghề nghiệp khởi đầu (đồng bộ sâu vào văn phong & môi trường): ${identity.label} — ${identity.backstorySummary}`,
    `- Không gian làm việc & sinh hoạt thực tế: ${identity.dailyEnvironment}.`,
    `- TÂM LÝ & KHÍ CHẤT NHÂN VẬT CHÍNH (BẮT BUỘC): ${identity.mindsetProfile}`,
    `- VAI TRÒ CỦA HỆ THỐNG Ở TẦNG TÀI SẢN NÀY: ${identity.systemRoleSummary}`,
    `- CÁCH NGƯỜI XUNG QUANH / NPC ĐỐI XỬ VỚI MAIN: ${identity.socialTreatment}`,
    `- LỆNH CẤM CHỐNG LỆCH TÔNG (HARD CONSTRAINT): ${openingBal.wealthTierMeta.forbiddenTropes}`,
    `- ƯU TIÊN LOREBOOK NGƯỜI CHƠI SỐ 1 (MỌI KHU VỰC): ${TYCOON_CASHBACK_LOREBOOK_NPC_PRIORITY_RULE}`,
    `- QUY TẮC ĐẶT TÊN NPC QUẦN CHÚNG PHỤ: ${TYCOON_CASHBACK_MINOR_NPC_NAMING_RULE}`,
    `- Quy tắc NPC theo khu vực (${region.countryLabel}): ${region.npcNamingRule}`,
    `- Quy tắc phân loại NPC trong MVU relationships: BẮT BUỘC ghi rõ trường "gender": "male" hoặc "female" cho mọi NPC; KHÔNG chấm "beautyScore" (nhan sắc) cho nhân vật nam.`,
    `- Nhánh Hệ Thống đã chọn: ${branch.label} (${resolvedType}).`,
    `- Quy tắc nhánh Hệ Thống: ${modeMeta.systemRuleDetail}`,
    `- Tách bạch tài chính bắt buộc: Quỹ Hệ Thống (CHỈ dùng giải ngân cho nhiệm vụ hợp lệ theo nhánh) ≠ Tiền Mặt Cá Nhân (tiền thưởng/hoàn tiền tiêu tự do) ≠ Tổng Tài Sản (bất động sản, siêu xe, hàng hiệu, cổ phần).`,
    `- Điều kiện hợp lệ nhiệm vụ: ${branch.validSpendRule}`,
    `- Mức độ Cẩu Huyết: ${dramaMeta.label} — ${dramaMeta.desc}`,
    '- Lệnh cấm tuyệt đối: Hệ thống 100% thuần tiền bạc & tài sản, KHÔNG thưởng y thuật/võ thuật/nấu ăn/lái xe thần sầu và KHÔNG bắt chạy bàn/khởi nghiệp khổ sai.',
  ].join('\n');
}
