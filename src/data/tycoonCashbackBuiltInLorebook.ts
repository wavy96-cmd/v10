import type {
  DramaLevel,
  TycoonCashbackCity,
  TycoonCashbackCurrencyCode,
  TycoonCashbackDramaMode,
  TycoonCashbackIdentityId,
  TycoonCashbackModeId,
  TycoonCashbackPresetCity,
  TycoonCashbackProfile,
  WorldLorebookEntry,
} from '../types/ark';
import { getRealWorldSimBuiltInLorebookEntries } from './realWorldSimBuiltInLorebook';
import { getShowbizBuiltInLorebookEntries } from './showbizBuiltInLorebook';
import { getTycoonBuiltInLorebookEntries } from './tycoonBuiltInLorebook';
import { getWebnovelBuiltInLorebookEntries } from './webnovelBuiltInLorebook';

declare module '../types/ark' {
  interface TycoonCashbackProfile {
    openingBalanceCustom?: string;
  }
}

export const TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX = 'builtin_tycoon_cashback_';

const INHERITED_SHOWBIZ_ENTRY_IDS: ReadonlyArray<{
  id: string;
  constant: boolean;
  order: number;
}> = [
  { id: 'showbiz_builtin_0', constant: true, order: 92 },
  { id: 'showbiz_builtin_3', constant: true, order: 91 },
  { id: 'showbiz_builtin_5', constant: true, order: 90 },
  { id: 'showbiz_builtin_1', constant: false, order: 86 },
  { id: 'showbiz_builtin_2', constant: false, order: 85 },
  { id: 'showbiz_builtin_4', constant: false, order: 84 },
  { id: 'showbiz_builtin_6', constant: false, order: 83 },
  { id: 'showbiz_builtin_7', constant: false, order: 82 },
  { id: 'showbiz_builtin_8', constant: false, order: 81 },
  { id: 'showbiz_builtin_13', constant: false, order: 80 },
  { id: 'showbiz_builtin_16', constant: false, order: 79 },
  { id: 'showbiz_builtin_19', constant: false, order: 78 },
];

export interface TycoonCashbackCityOption {
  name: TycoonCashbackPresetCity;
  universityHint: string;
  luxuryLandmarks: string;
}

export const TYCOON_CASHBACK_CITY_OPTIONS: TycoonCashbackCityOption[] = [
  {
    name: 'Thượng Hải',
    universityHint: 'Đại học trọng điểm khu Ngũ Giác Trường / Từ Gia Hối (Thượng Hải)',
    luxuryLandmarks:
      'Thang Thần Nhất Phẩm, Ngoại Bến (The Bund), IFC Lục Gia Chủy, Tân Thiên Địa, Hằng Long Plaza (Plaza 66), đường Hoài Hải',
  },
  {
    name: 'Hàng Châu',
    universityHint: 'Đại học trọng điểm khu Tây Hồ / Tử Kim Cảng (Hàng Châu)',
    luxuryLandmarks:
      'Biệt thự ven Tây Hồ, Tiền Giang Tân Thành, Hàng Châu Tower, MIXC Vạn Tượng Thành, phố Nam Sơn',
  },
  {
    name: 'Thâm Quyến',
    universityHint: 'Đại học trọng điểm khu Nam Sơn / Phúc Điền (Thâm Quyến)',
    luxuryLandmarks:
      'Thâm Quyến Bay No.1, Vạn Tượng Thiên Địa (MixC World), Khu phố tài chính Phúc Điền, Bến du thuyền Xà Khẩu',
  },
  {
    name: 'Bắc Kinh',
    universityHint: 'Đại học trọng điểm khu Hải Điến (Bắc Kinh)',
    luxuryLandmarks:
      'Bắc Kinh SKP, Tam Lý Đồn, Công Thể, CBD Quốc Mậu, biệt thự khu Triều Dương / Thuận Nghĩa',
  },
  {
    name: 'Thành Đô',
    universityHint: 'Đại học trọng điểm khu Vũ Hầu / Cao Tân (Thành Đô)',
    luxuryLandmarks:
      'Thái Cổ Lý (Taikoo Li), IFS Thành Đô, Thành Đô SKP, khu biệt thự Lộc Hồ, phố đêm Cửu Nhãn Kiều',
  },
];

export const TYCOON_CASHBACK_GLOBAL_CITY_CHIPS: ReadonlyArray<{
  city: string;
  countryHint: string;
  currencyCode: TycoonCashbackCurrencyCode;
}> = [
  { city: 'TP.HCM', countryHint: 'Việt Nam', currencyCode: 'VND' },
  { city: 'Hà Nội', countryHint: 'Việt Nam', currencyCode: 'VND' },
  { city: 'Tokyo', countryHint: 'Nhật Bản', currencyCode: 'JPY' },
  { city: 'Seoul', countryHint: 'Hàn Quốc', currencyCode: 'KRW' },
  { city: 'New York', countryHint: 'Mỹ', currencyCode: 'USD' },
  { city: 'Los Angeles', countryHint: 'Mỹ', currencyCode: 'USD' },
  { city: 'London', countryHint: 'Anh', currencyCode: 'GBP' },
  { city: 'Paris', countryHint: 'Pháp', currencyCode: 'EUR' },
  { city: 'Singapore', countryHint: 'Singapore', currencyCode: 'SGD' },
  { city: 'Dubai', countryHint: 'UAE', currencyCode: 'AED' },
];

export interface TycoonCashbackCurrencyOption {
  code: TycoonCashbackCurrencyCode;
  symbol: string;
  label: string;
  unitDisplay: string;
  defaultOpeningBalance: number;
  lowBalanceText: string;
  familyTransferHint: string;
}

export const TYCOON_CASHBACK_CURRENCY_OPTIONS: TycoonCashbackCurrencyOption[] = [
  {
    code: 'CNY',
    symbol: '¥',
    label: 'CNY (Nhân dân tệ)',
    unitDisplay: 'Nhân dân tệ (tệ / vạn tệ / triệu tệ / ức tệ)',
    defaultOpeningBalance: 138,
    lowBalanceText: '138 tệ',
    familyTransferHint: '500–2.000 tệ',
  },
  {
    code: 'VND',
    symbol: '₫',
    label: 'VND (Đồng Việt Nam)',
    unitDisplay: 'VND (nghìn đồng / triệu đồng / tỷ đồng)',
    defaultOpeningBalance: 480000,
    lowBalanceText: '480.000đ',
    familyTransferHint: '2–5 triệu đồng',
  },
  {
    code: 'USD',
    symbol: '$',
    label: 'USD (Đô la Mỹ)',
    unitDisplay: 'USD (đô la / nghìn USD / triệu USD)',
    defaultOpeningBalance: 19,
    lowBalanceText: '$19',
    familyTransferHint: '$100–$300',
  },
  {
    code: 'JPY',
    symbol: '¥',
    label: 'JPY (Yên Nhật)',
    unitDisplay: 'Yên Nhật (yên / vạn yên / triệu yên)',
    defaultOpeningBalance: 2900,
    lowBalanceText: '2.900 yên (¥2,900)',
    familyTransferHint: '10.000–30.000 yên',
  },
  {
    code: 'KRW',
    symbol: '₩',
    label: 'KRW (Won Hàn Quốc)',
    unitDisplay: 'Won Hàn Quốc (won / vạn won / triệu won / ức won)',
    defaultOpeningBalance: 26000,
    lowBalanceText: '26.000 won (₩26,000)',
    familyTransferHint: '100.000–300.000 won',
  },
  {
    code: 'EUR',
    symbol: '€',
    label: 'EUR (Euro)',
    unitDisplay: 'Euro (€ / nghìn EUR / triệu EUR)',
    defaultOpeningBalance: 18,
    lowBalanceText: '€18',
    familyTransferHint: '€100–€300',
  },
  {
    code: 'GBP',
    symbol: '£',
    label: 'GBP (Bảng Anh)',
    unitDisplay: 'Bảng Anh (£ / nghìn GBP / triệu GBP)',
    defaultOpeningBalance: 15,
    lowBalanceText: '£15',
    familyTransferHint: '£80–£250',
  },
  {
    code: 'SGD',
    symbol: 'S$',
    label: 'SGD (Đô la Singapore)',
    unitDisplay: 'Đô la Singapore (S$ / nghìn S$ / triệu S$)',
    defaultOpeningBalance: 26,
    lowBalanceText: 'S$26',
    familyTransferHint: 'S$150–S$400',
  },
  {
    code: 'AED',
    symbol: 'AED',
    label: 'AED (Dirham UAE)',
    unitDisplay: 'Dirham UAE (AED / nghìn AED / triệu AED)',
    defaultOpeningBalance: 70,
    lowBalanceText: '70 AED',
    familyTransferHint: '300–1.000 AED',
  },
];

export interface ResolvedTycoonCashbackOpeningBalance {
  amount: number;
  formatted: string;
  defaultAmount: number;
  defaultFormatted: string;
  isCustom: boolean;
  rawInput: string;
  currency: TycoonCashbackCurrencyOption;
}

export function parseTycoonCashbackOpeningBalanceInput(
  raw?: string | number | null,
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) / 100 : null;
  }
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const numPart = trimmed.replace(/[^\d.,]/g, '');
  if (!numPart) return null;

  let normalized = numPart;
  const dotCount = (numPart.match(/\./g) || []).length;
  const commaCount = (numPart.match(/,/g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    const lastSep = Math.max(numPart.lastIndexOf('.'), numPart.lastIndexOf(','));
    const afterLast = numPart.slice(lastSep + 1);
    if (afterLast.length > 0 && afterLast.length <= 2) {
      normalized =
        numPart.slice(0, lastSep).replace(/[.,]/g, '') + '.' + afterLast;
    } else {
      normalized = numPart.replace(/[.,]/g, '');
    }
  } else if (dotCount > 1 || commaCount > 1) {
    normalized = numPart.replace(/[.,]/g, '');
  } else if (dotCount === 1 || commaCount === 1) {
    const sepIdx = numPart.search(/[.,]/);
    const afterSep = numPart.slice(sepIdx + 1);
    if (afterSep.length === 3 || afterSep.length === 0) {
      normalized = numPart.replace(/[.,]/g, '');
    } else {
      normalized = numPart.replace(',', '.');
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function formatTycoonCashbackAmount(
  amount: number,
  currency: TycoonCashbackCurrencyOption,
): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const viFmt = safe.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  const enFmt = safe.toLocaleString('en-US', { maximumFractionDigits: 2 });

  switch (currency.code) {
    case 'CNY':
      return `${viFmt} tệ`;
    case 'VND':
      return `${viFmt}đ`;
    case 'USD':
      return `$${enFmt}`;
    case 'JPY':
      return `${viFmt} yên (¥${enFmt})`;
    case 'KRW':
      return `${viFmt} won (₩${enFmt})`;
    case 'EUR':
      return `€${enFmt}`;
    case 'GBP':
      return `£${enFmt}`;
    case 'SGD':
      return `S$${enFmt}`;
    case 'AED':
      return `${enFmt} AED`;
    default:
      return `${currency.symbol}${enFmt}`;
  }
}

export function resolveTycoonCashbackOpeningBalance(
  profile?: Partial<TycoonCashbackProfile> | null,
): ResolvedTycoonCashbackOpeningBalance {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const rawInput = (p.openingBalanceCustom || '').trim();
  const parsed = parseTycoonCashbackOpeningBalanceInput(rawInput);

  if (parsed !== null) {
    return {
      amount: parsed,
      formatted: formatTycoonCashbackAmount(parsed, region.currency),
      defaultAmount: region.currency.defaultOpeningBalance,
      defaultFormatted: region.currency.lowBalanceText,
      isCustom: true,
      rawInput,
      currency: region.currency,
    };
  }

  return {
    amount: region.currency.defaultOpeningBalance,
    formatted: region.currency.lowBalanceText,
    defaultAmount: region.currency.defaultOpeningBalance,
    defaultFormatted: region.currency.lowBalanceText,
    isCustom: false,
    rawInput: '',
    currency: region.currency,
  };
}

export interface TycoonCashbackRegionProfile {
  city: string;
  countryLabel: string;
  regionKey: 'china' | 'vietnam' | 'japan' | 'korea' | 'usa' | 'uk' | 'europe' | 'singapore' | 'uae' | 'global';
  isChina: boolean;
  currency: TycoonCashbackCurrencyOption;
  primaryMessenger: string;
  socialApps: string;
  bankingApps: string;
  luxuryLandmarks: string;
  universityHint: string;
  npcNamingRule: string;
  defaultMcName: string;
}

export interface TycoonCashbackIdentityOption {
  id: TycoonCashbackIdentityId;
  label: string;
  shortLabel: string;
  badge: string;
  defaultAge: string;
  desc: string;
}

export const TYCOON_CASHBACK_IDENTITY_OPTIONS: TycoonCashbackIdentityOption[] = [
  {
    id: 'student',
    label: 'Sinh viên đại học',
    shortLabel: 'Sinh viên đại học',
    badge: 'Mặc định',
    defaultAge: '20',
    desc: 'Cúp tiết nằm ký túc xá, kẹt tiền sinh hoạt cuối tháng dù gia đình ở quê khá giả nhưng quản lý chặt.',
  },
  {
    id: 'office_worker',
    label: 'Nhân viên văn phòng / Làm thuê',
    shortLabel: 'Nhân viên văn phòng',
    badge: 'Đời thực',
    defaultAge: '25',
    desc: 'Lương ba cọc ba đồng, ở phòng trọ chật chội, tăng ca tối mặt còn bị sếp và đồng nghiệp coi thường.',
  },
  {
    id: 'freelancer_unemployed',
    label: 'Tự do / Thất nghiệp / Khởi nghiệp hụt',
    shortLabel: 'Tự do / Khởi nghiệp hụt',
    badge: 'Lật kèo',
    defaultAge: '26',
    desc: 'Tài khoản chạm đáy sau cú vấp, vừa chia tay hoặc bị người thân, bạn bè nghi ngờ tương lai mù mịt.',
  },
  {
    id: 'intl_student_expat',
    label: 'Du học sinh / Người nước ngoài',
    shortLabel: 'Du học sinh / Xa quê',
    badge: 'Quốc tế',
    defaultAge: '22',
    desc: 'Sống xa nhà giữa đô thị quốc tế đắt đỏ, áp lực tiền thuê nhà và chi phí sinh hoạt đè nặng mỗi tháng.',
  },
  {
    id: 'custom',
    label: 'Tùy chỉnh tự do',
    shortLabel: 'Tùy chỉnh',
    badge: 'Tự nhập',
    defaultAge: '24',
    desc: 'Tự do điền bất kỳ thân phận/nghề nghiệp nào (shipper, thực tập sinh, nhạc sĩ indie, tuyển thủ esports, thiếu gia phá sản...).',
  },
];

export interface TycoonCashbackModeOption {
  id: TycoonCashbackModeId;
  label: string;
  badge: string;
  desc: string;
  systemRuleDetail: string;
}

export const TYCOON_CASHBACK_MODE_OPTIONS: TycoonCashbackModeOption[] = [
  {
    id: 'self_spending',
    label: 'Tiêu Cho Bản Thân (Hoàn Tiền x2–x10)',
    badge: 'Mặc định',
    desc: 'Chỉ tính khoản chi trực tiếp cho trải nghiệm, tài sản và nâng cấp của chính bản thân (không tính chi cho người khác); hoàn tiền x2–x10 vào Tiền Mặt Cá Nhân.',
    systemRuleDetail:
      'Chế độ [Tiêu Cho Bản Thân (Hoàn Tiền x2–x10)]: Quỹ Hệ Thống chỉ giải ngân cho nhiệm vụ tiêu tiền phục vụ trực tiếp chính Ký chủ. CHỈ tính các khoản chi trực tiếp cho trải nghiệm, ăn uống, mua đồ hiệu, siêu xe, bất động sản hoặc nâng cấp chất lượng sống của chính bản thân Ký chủ để tính tiến độ nhiệm vụ & hoàn tiền nhân x2–x10 vào Tiền Mặt Cá Nhân; TUYỆT ĐỐI KHÔNG tính tiền mua quà, bao nuôi hay trả hộ cho người khác.',
  },
  {
    id: 'drama_disbursement',
    label: 'Quỹ Giải Ngân Cẩu Huyết',
    badge: 'Vả mặt mạnh',
    desc: 'Càng bị hiểu lầm là kẻ nghèo rớt mùng tơi, bị trà xanh/đồng nghiệp/phú nhị đại khinh thường hoặc giấu thân phận trước người thân, hệ thống càng ting ting tiền mặt & tài sản cứng.',
    systemRuleDetail:
      'Chế độ [Quỹ Giải Ngân Cẩu Huyết]: Hệ thống tự động đo lường chỉ số hiểu lầm và cẩu huyết xung quanh Ký chủ. Càng bị coi thường là người nghèo rớt mùng tơi, bị trà xanh/bạn gái cũ/sếp hống hách/phú nhị đại khinh miệt, hoặc khéo léo giấu nhẹm thân phận tỷ phú trước gia đình và người quen thì quỹ giải ngân càng lập tức ting ting thưởng nóng tiền mặt khổng lồ, siêu xe, penthouse hoặc cổ phần doanh nghiệp cứng.',
  },
  {
    id: 'daily_black_card',
    label: 'Thẻ Đen Vô Hạn Theo Ngày',
    badge: 'Tiêu hết nhận quà',
    desc: 'Mỗi ngày cấp hạn mức tiêu xài khổng lồ tự reset lúc 0h, tiêu hết mới mở khóa thưởng bất động sản/cổ phần.',
    systemRuleDetail:
      'Chế độ [Thẻ Đen Vô Hạn Theo Ngày]: Đúng 00:00 mỗi ngày, hệ thống nạp hạn mức tiêu xài khổng lồ vào Thẻ Đen (không cộng dồn sang ngày hôm sau nếu tiêu không hết, chỉ dùng cho tiêu xài hưởng thụ/tặng quà/đập tiền đúng quy định). Hoàn thành 100% hạn mức trong ngày lập tức mở khóa gói thưởng tài sản cứng vĩnh viễn: bất động sản hạng sang, siêu xe giới hạn hoặc cổ phần chi phối các tập đoàn/tòa nhà trung tâm.',
  },
];

const LEGACY_CASHBACK_X2_X10_OPTION: TycoonCashbackModeOption = {
  id: 'cashback_x2_x10',
  label: 'Hoàn Tiền Tiêu Xài (x2–x10 lần)',
  badge: 'Hoàn tiền',
  desc: 'Tiêu tiền hưởng thụ, tặng quà mỹ nhân đạt chuẩn nhan sắc hoặc vả mặt đều được hoàn tiền nhân bội trực tiếp vào thẻ.',
  systemRuleDetail:
    'Chế độ [Hoàn Tiền Tiêu Xài (x2–x10 lần)]: Mọi khoản chi tiêu hưởng thụ cá nhân (ăn chơi, mua đồ hiệu, thuê/mua siêu xe, bao bàn VIP), tặng quà cho mỹ nhân đạt chuẩn nhan sắc (từ 85 điểm trở lên) hoặc chi tiền vả mặt đối thủ đều kích hoạt hoàn tiền nhân hệ số từ x2 đến x10 lần chảy thẳng vào tài khoản cá nhân; hệ số nhân tăng theo độ chịu chơi, độ chấn động của đám đông và nhan sắc mục tiêu.',
};

export interface TycoonCashbackDramaOption {
  id: TycoonCashbackDramaMode;
  label: string;
  dramaLevel: DramaLevel;
  desc: string;
}

export const TYCOON_CASHBACK_DRAMA_OPTIONS: TycoonCashbackDramaOption[] = [
  {
    id: 'balanced_fun',
    label: 'Cân bằng giải trí',
    dramaLevel: 'balanced',
    desc: 'Đan xen nhịp tận hưởng cuộc sống đại gia thoải mái, giao lưu mỹ nhân và các màn vả mặt vừa vặn sảng khoái.',
  },
  {
    id: 'heavy_dogblood',
    label: 'Cẩu huyết đậm đặc (Trà xanh, bạn gái cũ, phú nhị đại, tiệc thượng lưu)',
    dramaLevel: 'intense',
    desc: 'Tăng dày tần suất hiểu lầm nghèo – giàu, trà xanh quay xe, bạn gái cũ hối hận, phú nhị đại gáy sớm ăn vả và tiệc thượng lưu kịch tính.',
  },
];

export const DEFAULT_TYCOON_CASHBACK_PROFILE: TycoonCashbackProfile = {
  city: 'Thượng Hải',
  isCustomCity: false,
  currencyCode: 'CNY',
  currencyCustomOverride: false,
  identityId: 'student',
  customIdentity: '',
  systemMode: 'self_spending',
  dramaMode: 'balanced_fun',
};

export function isPresetTycoonCashbackCity(city?: string | null): boolean {
  const clean = String(city || '').trim();
  return TYCOON_CASHBACK_CITY_OPTIONS.some((c) => c.name === clean);
}

export function getTycoonCashbackCurrencyMeta(
  code?: TycoonCashbackCurrencyCode | null,
): TycoonCashbackCurrencyOption {
  return (
    TYCOON_CASHBACK_CURRENCY_OPTIONS.find((item) => item.code === code) ||
    TYCOON_CASHBACK_CURRENCY_OPTIONS[0]
  );
}

export function detectTycoonCashbackRegion(
  rawCity?: string | null,
  currencyOverride?: TycoonCashbackCurrencyCode | null,
): TycoonCashbackRegionProfile {
  const city = String(rawCity || '').trim() || DEFAULT_TYCOON_CASHBACK_PROFILE.city;
  const lower = city.toLowerCase();
  const presetChina = TYCOON_CASHBACK_CITY_OPTIONS.find((c) => c.name === city);

  const pickCurrency = (
    autoCode: TycoonCashbackCurrencyCode,
  ): TycoonCashbackCurrencyOption =>
    getTycoonCashbackCurrencyMeta(currencyOverride || autoCode);

  if (
    presetChina ||
    /(thượng\s*hải|shanghai|hàng\s*châu|hangzhou|thâm\s*quyến|shenzhen|bắc\s*kinh|beijing|thành\s*đô|chengdu|quảng\s*châu|guangzhou|trùng\s*khánh|chongqing|nam\s*kinh|nanjing|tô\s*châu|suzhou|vũ\s*hán|wuhan|tây\s*an|xi'?an|hồng\s*kông|hong\s*kong|trung\s*quốc|china)/i.test(
      lower,
    )
  ) {
    return {
      city,
      countryLabel: 'Trung Quốc',
      regionKey: 'china',
      isChina: true,
      currency: pickCurrency('CNY'),
      primaryMessenger: 'WeChat',
      socialApps: 'WeChat, Douyin, Xiaohongshu (Tiểu Hồng Thư), Weibo',
      bankingApps: 'WeChat Pay, Alipay, ICBC / China Merchants Bank Private Banking',
      luxuryLandmarks:
        presetChina?.luxuryLandmarks ||
        `các khu penthouse trung tâm, trung tâm thương mại xa xỉ, showroom siêu xe và private club VIP tại ${city}`,
      universityHint:
        presetChina?.universityHint || `Đại học trọng điểm tại ${city}`,
      npcNamingRule:
        'NPC bản địa Trung Quốc bắt buộc có Họ + Tên đầy đủ 2–3 chữ tự nhiên (VD: Tô Vãn Tình, Lâm Thanh Tuyết, Hạ Mộng Dao, Chu Hạo Nhiên, Vương Tử Hiên).',
      defaultMcName: 'Trần Mặc',
    };
  }

  if (
    /(tp\.?\s*hcm|hcm|sài\s*gòn|sai\s*gon|hồ\s*chí\s*minh|ho\s*chi\s*minh|hà\s*nội|ha\s*noi|hanoi|đà\s*nẵng|da\s*nang|hải\s*phòng|hai\s*phong|cần\s*thơ|can\s*tho|nha\s*trang|huế|đà\s*lạt|vũng\s*tàu|phú\s*quốc|việt\s*nam|viet\s*nam|vietnam)/i.test(
      lower,
    )
  ) {
    const isHcm = /(tp\.?\s*hcm|hcm|sài\s*gòn|sai\s*gon|hồ\s*chí\s*minh|ho\s*chi\s*minh)/i.test(
      lower,
    );
    const isHanoi = /(hà\s*nội|ha\s*noi|hanoi)/i.test(lower);
    const landmarks = isHcm
      ? 'Landmark 81, biệt thự Thảo Điền, phố Đồng Khởi Quận 1, khu đô thị Sala Thủ Thiêm, Saigon Centre / Union Square, skybar & lounge VIP trung tâm'
      : isHanoi
        ? 'Tràng Tiền Plaza, biệt thự Hồ Tây, Ciputra, khách sạn Metropole, khu tài chính Keangnam / Lotte Center, lounge & showroom siêu xe trung tâm'
        : `các khu biệt thự ven sông/biển hạng sang, trung tâm thương mại xa xỉ, showroom siêu xe và sky lounge VIP tại ${city}`;
    const uni = isHcm
      ? 'Đại học top đầu tại TP.HCM (khu Làng Đại Học / Quận 1–Quận 3)'
      : isHanoi
        ? 'Đại học trọng điểm tại Hà Nội (khu Cầu Giấy / Bách–Kinh–Xây)'
        : `Đại học hàng đầu tại ${city}`;
    return {
      city,
      countryLabel: 'Việt Nam',
      regionKey: 'vietnam',
      isChina: false,
      currency: pickCurrency('VND'),
      primaryMessenger: 'Zalo',
      socialApps: 'Zalo, Facebook, TikTok, Threads, Instagram',
      bankingApps: 'Vietcombank, Techcombank Private, MB Bank, MoMo',
      luxuryLandmarks: landmarks,
      universityHint: uni,
      npcNamingRule:
        'NPC bản địa Việt Nam dùng Họ + Tên tiếng Việt tự nhiên đời thật (VD: Nguyễn Minh Anh, Trần Khánh Linh, Lê Gia Huy, Phạm Quốc Bảo, Vũ Ngọc Hà), kết hợp doanh nhân/khách VIP quốc tế khi lên tầng thượng lưu.',
      defaultMcName: 'Nguyễn Minh Quân',
    };
  }

  if (
    /(tokyo|osaka|kyoto|yokohama|nagoya|fukuoka|sapporo|shibuya|shinjuku|nhật\s*bản|nhat\s*ban|japan)/i.test(
      lower,
    )
  ) {
    return {
      city,
      countryLabel: 'Nhật Bản',
      regionKey: 'japan',
      isChina: false,
      currency: pickCurrency('JPY'),
      primaryMessenger: 'LINE',
      socialApps: 'LINE, X (Twitter), Instagram, TikTok, YouTube',
      bankingApps: 'MUFG, SMBC, Mizuho Private Banking, PayPay',
      luxuryLandmarks:
        'Ginza, Roppongi Hills, khu nhà giàu Minato-ku, Omotesando, Aoyama, khách sạn Aman / Mandarin Oriental và các nhà hàng Omakase Michelin 3 sao',
      universityHint: `Đại học danh tiếng tại ${city} (khu trung tâm học thuật Nhật Bản)`,
      npcNamingRule:
        'NPC bản địa Nhật Bản dùng Họ + Tên tiếng Nhật tự nhiên (VD: Sato Haruka, Takahashi Ren, Aoyama Reina, Watanabe Kaito) cùng cộng đồng quốc tế / Việt kiều nếu phù hợp thân phận.',
      defaultMcName: 'Trần Minh Khôi',
    };
  }

  if (
    /(seoul|busan|incheon|gangnam|daegu|jeju|hàn\s*quốc|han\s*quoc|korea)/i.test(
      lower,
    )
  ) {
    return {
      city,
      countryLabel: 'Hàn Quốc',
      regionKey: 'korea',
      isChina: false,
      currency: pickCurrency('KRW'),
      primaryMessenger: 'KakaoTalk',
      socialApps: 'KakaoTalk, Instagram, Naver, YouTube, TikTok',
      bankingApps: 'KB Kookmin, Shinhan Private, Toss, KakaoPay',
      luxuryLandmarks:
        'Gangnam, phố hàng hiệu Cheongdam-dong, khu biệt thự Hannam-dong, Signiel Lotte World Tower, Apgujeong Rodeo và các private club VIP',
      universityHint: `Đại học danh tiếng tại ${city} (khu Sinchon / Gangnam)`,
      npcNamingRule:
        'NPC bản địa Hàn Quốc dùng Họ + Tên tiếng Hàn tự nhiên (VD: Kim Seo-yeon, Park Ji-hoon, Han Yu-jin, Choi Min-jae), kết hợp giới idol/chaebol/người mẫu Hàn Quốc.',
      defaultMcName: 'Lý Minh Tuấn',
    };
  }

  if (
    /(new\s*york|nyc|manhattan|los\s*angeles|\bla\b|san\s*francisco|miami|chicago|las\s*vegas|seattle|boston|houston|dallas|austin|washington|california|texas|mỹ|hoa\s*kỳ|usa|\bus\b|america)/i.test(
      lower,
    )
  ) {
    const isLa = /(los\s*angeles|\bla\b|beverly|hollywood|california)/i.test(lower);
    return {
      city,
      countryLabel: 'Mỹ',
      regionKey: 'usa',
      isChina: false,
      currency: pickCurrency('USD'),
      primaryMessenger: 'iMessage',
      socialApps: 'iMessage, Instagram, X, TikTok, LinkedIn',
      bankingApps: 'J.P. Morgan Private Bank, Chase, Bank of America, Amex Centurion, Apple Pay',
      luxuryLandmarks: isLa
        ? 'Beverly Hills, Rodeo Drive, Bel Air, Malibu, Sunset Strip, showroom siêu xe và private members club hạng sang'
        : 'Manhattan, Fifth Avenue, SoHo, Billionaires’ Row, Hudson Yards, nhà hàng Michelin và private club thượng lưu',
      universityHint: `Đại học tại ${city}`,
      npcNamingRule:
        'NPC bản địa Mỹ & quốc tế dùng tên tiếng Anh/đa sắc tộc tự nhiên (VD: Chloe Vance, Ethan Brooks, Victoria Sterling, Marcus Chen, Elena Morales).',
      defaultMcName: 'Alex Trần',
    };
  }

  if (
    /(london|manchester|edinburgh|birmingham|oxford|cambridge|liverpool|nước\s*anh|\banh\b|\buk\b|britain|england)/i.test(
      lower,
    )
  ) {
    return {
      city,
      countryLabel: 'Anh',
      regionKey: 'uk',
      isChina: false,
      currency: pickCurrency('GBP'),
      primaryMessenger: 'WhatsApp',
      socialApps: 'WhatsApp, Instagram, X, TikTok',
      bankingApps: 'Coutts Private Bank, Barclays, HSBC UK, Monzo, Apple Pay',
      luxuryLandmarks:
        'Mayfair, Knightsbridge, Harrods, New Bond Street, Kensington, Canary Wharf và các private members club lâu đời tại London',
      universityHint: `Đại học tại ${city}`,
      npcNamingRule:
        'NPC bản địa Anh & châu Âu dùng tên tự nhiên chuẩn Anh/quốc tế (VD: Eleanor Whitmore, Oliver Kensington, Sophia Grant, Liam Sterling).',
      defaultMcName: 'Daniel Trần',
    };
  }

  if (
    /(paris|lyon|nice|monaco|milan|rome|venice|berlin|munich|frankfurt|madrid|barcelona|amsterdam|vienna|zurich|geneva|prague|pháp|đức|ý|tây\s*ban\s*nha|hà\s*lan|thụy\s*sĩ|châu\s*âu|france|germany|italy|spain|europe)/i.test(
      lower,
    )
  ) {
    const isParis = /(paris|pháp|france)/i.test(lower);
    return {
      city,
      countryLabel: isParis ? 'Pháp' : 'Châu Âu',
      regionKey: 'europe',
      isChina: false,
      currency: pickCurrency('EUR'),
      primaryMessenger: 'WhatsApp',
      socialApps: 'WhatsApp, Instagram, TikTok, X',
      bankingApps: 'BNP Paribas Wealth, UBS / Deutsche Bank Private, Revolut Metal, Apple Pay',
      luxuryLandmarks: isParis
        ? 'Avenue Montaigne, Champs-Élysées, Place Vendôme, quận 8 & quận 16 Paris, khách sạn Ritz / Plaza Athénée và các nhà mốt haute couture'
        : `khu phố thời trang xa xỉ, quảng trường lịch sử, khách sạn 5 sao palace, showroom siêu xe và private club VIP tại ${city}`,
      universityHint: `Đại học tại ${city}`,
      npcNamingRule:
        'NPC bản địa Châu Âu & quốc tế dùng tên tự nhiên phù hợp quốc gia sở tại (VD: Camille Laurent, Lucas Morel, Clara Rossi, Maximilian Weber).',
      defaultMcName: 'Lâm Gia Bảo',
    };
  }

  if (/(singapore|sgp|marina\s*bay)/i.test(lower)) {
    return {
      city,
      countryLabel: 'Singapore',
      regionKey: 'singapore',
      isChina: false,
      currency: pickCurrency('SGD'),
      primaryMessenger: 'WhatsApp',
      socialApps: 'WhatsApp, Telegram, Instagram, TikTok, Xiaohongshu',
      bankingApps: 'DBS Private Bank, OCBC, UOB, PayNow',
      luxuryLandmarks:
        'Marina Bay Sands, Orchard Road, biệt thự đảo Sentosa Cove, Raffles Hotel, Dempsey Hill và câu lạc bộ du thuyền VIP',
      universityHint: `Đại học hàng đầu tại ${city} (NUS / NTU / SMU)`,
      npcNamingRule:
        'NPC bản địa Singapore & Đông Nam Á dùng tên đa văn hóa Hoa–Anh–Á tự nhiên (VD: Rachel Tan, Marcus Lim, Evelyn Lim, Ryan Koh).',
      defaultMcName: 'Trần Minh Khang',
    };
  }

  if (/(dubai|abu\s*dhabi|uae|qatar|doha|tiểu\s*vương\s*quốc)/i.test(lower)) {
    return {
      city,
      countryLabel: 'UAE',
      regionKey: 'uae',
      isChina: false,
      currency: pickCurrency('AED'),
      primaryMessenger: 'WhatsApp',
      socialApps: 'WhatsApp, Instagram, Snapchat, TikTok',
      bankingApps: 'Emirates NBD Private, First Abu Dhabi Bank (FAB), Apple Pay',
      luxuryLandmarks:
        'Burj Khalifa, Dubai Mall Fashion Avenue, đảo cọ Palm Jumeirah, DIFC, bến siêu du thuyền Dubai Marina và khách sạn Burj Al Arab',
      universityHint: `Đại học quốc tế tại ${city}`,
      npcNamingRule:
        'NPC quốc tế & Trung Đông tại Dubai dùng tên tự nhiên đa quốc tịch (VD: Layla Al-Mansoor, Tariq Al-Fayed, Natalia Romanova, Sofia Bennett).',
      defaultMcName: 'Trần Gia Huy',
    };
  }

  return {
    city,
    countryLabel: 'Quốc tế',
    regionKey: 'global',
    isChina: false,
    currency: pickCurrency('USD'),
    primaryMessenger: 'WhatsApp / Instagram',
    socialApps: 'Instagram, TikTok, WhatsApp, X',
    bankingApps: 'Private Banking Quốc Tế, thẻ tín dụng Visa/Mastercard Infinite, Apple Pay',
    luxuryLandmarks: `khu tài chính trung tâm, trung tâm thương mại hàng hiệu xa xỉ, penthouse view đẹp, showroom siêu xe và private club VIP tại ${city}`,
    universityHint: `Đại học lớn tại ${city}`,
    npcNamingRule: `NPC bản địa và giới thượng lưu tại ${city} dùng họ tên tự nhiên chuẩn văn hóa địa phương/quốc tế (không gượng ép tên Trung Quốc nếu bối cảnh ở ngoài Trung Quốc).`,
    defaultMcName: 'Trần Mặc',
  };
}

export function getTycoonCashbackIdentityMeta(
  identityId?: TycoonCashbackIdentityId | null,
): TycoonCashbackIdentityOption {
  return (
    TYCOON_CASHBACK_IDENTITY_OPTIONS.find((item) => item.id === identityId) ||
    TYCOON_CASHBACK_IDENTITY_OPTIONS[0]
  );
}

export interface ResolvedTycoonCashbackIdentity {
  id: TycoonCashbackIdentityId;
  label: string;
  customText: string;
  defaultAge: string;
  roleTitle: string;
  dailyEnvironment: string;
  backstorySummary: string;
  dramaHook: string;
  atmosphereContrast: string;
}

export function resolveTycoonCashbackIdentity(
  profile?: Partial<TycoonCashbackProfile> | null,
): ResolvedTycoonCashbackIdentity {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const openingBal = resolveTycoonCashbackOpeningBalance(p);
  const bal = openingBal.formatted;
  const isHighCustomBal =
    openingBal.isCustom && openingBal.amount > openingBal.defaultAmount * 5;
  const id = p.identityId || 'student';
  const customClean = (p.customIdentity || '').trim();

  if (id === 'office_worker') {
    return {
      id,
      label: 'Nhân viên văn phòng / Làm thuê',
      customText: '',
      defaultAge: '25',
      roleTitle: `Nhân viên văn phòng tại ${region.city} · Chủ nhân Hệ Thống Thần Hào Thuần Tiền`,
      dailyEnvironment: `văn phòng làm thuê chật chội, căn phòng trọ nhỏ, giờ cao điểm chen chúc, họp hành tăng ca cùng đồng nghiệp/sếp hay soi mói`,
      backstorySummary: `Nhân viên văn phòng 25 tuổi đang làm thuê tại ${region.city} năm 2026. Lương tháng ba cọc ba đồng, ở phòng trọ giản dị, thường xuyên bị sếp chèn ép tăng ca không công và đồng nghiệp thực dụng coi thường. ${isHighCustomBal ? `Số dư cá nhân mở màn hiện có ${bal}` : `Cuối tháng tiền thuê nhà vừa trừ xong thì tài khoản chạm đáy còn đúng ${bal}`}.`,
      dramaHook: `sếp hống hách, đồng nghiệp nịnh bợ, người yêu cũ chê lương bèo, trà xanh đánh giá qua vẻ ngoài nhân viên quèn và màn giấu thân phận đại gia trước gia đình/đồng nghiệp`,
      atmosphereContrast: `nhân viên văn phòng lương ba cọc ba đồng bị coi thường và độ chịu chơi của Thần Hào thuần tiền`,
    };
  }

  if (id === 'freelancer_unemployed') {
    return {
      id,
      label: 'Tự do / Thất nghiệp / Khởi nghiệp hụt',
      customText: '',
      defaultAge: '26',
      roleTitle: `Người làm tự do / Khởi nghiệp hụt tại ${region.city} · Chủ nhân Hệ Thống Thần Hào Thuần Tiền`,
      dailyEnvironment: `căn hộ thuê nhỏ bừa bộn, quán cà phê bình dân ngồi chạy việc tự do, áp lực hóa đơn và những ánh nhìn hoài nghi từ người thân, bạn cũ`,
      backstorySummary: `Người trẻ 26 tuổi vừa trải qua cú vấp khởi nghiệp hụt / mất việc tại ${region.city} năm 2026. ${isHighCustomBal ? `Tài khoản cá nhân mở màn hiện có ${bal}` : `Tài khoản cạn sạch chỉ còn ${bal}`}, mới bị người yêu cũ phũ phàng quay lưng vì "không có tương lai", còn họ hàng và bạn bè cũ thì nửa thương hại nửa mỉa mai.`,
      dramaHook: `người yêu cũ hối hận quay xe, bạn bè cũ khinh thường kẻ thất bại, họ hàng bàn tán và những cú quẹt thẻ đen lật ngược thế cờ cực gắt`,
      atmosphereContrast: `kẻ vừa vấp ngã và màn lật kèo tiêu tiền chấn động của Thần Hào thuần tiền`,
    };
  }

  if (id === 'intl_student_expat') {
    return {
      id,
      label: 'Du học sinh / Người nước ngoài',
      customText: '',
      defaultAge: '22',
      roleTitle: `Du học sinh / Người sống xa quê tại ${region.city} · Chủ nhân Hệ Thống Thần Hào Thuần Tiền`,
      dailyEnvironment: `căn hộ share-house / ký túc xá quốc tế tại ${region.city}, áp lực tiền thuê nhà đắt đỏ, siêu thị giảm giá cuối ngày và cộng đồng du học sinh/expat`,
      backstorySummary: `Du học sinh / người sống xa quê 22 tuổi tại đô thị quốc tế đắt đỏ ${region.city} năm 2026. Một mình tự xoay xở giữa thành phố xa hoa, luôn phải tính từng đồng chi phí sinh hoạt và bị đám con nhà giàu cùng cộng đồng coi thường vì ăn mặc giản dị; hiện trong tài khoản ${isHighCustomBal ? `đang có ${bal}` : `chỉ còn đúng ${bal}`}.`,
      dramaHook: `hội con nhà giàu du học chảnh chọe, nhân viên cửa hàng xa xỉ phân biệt đối xử, trà xanh sính ngoại và tuyến gọi về nhà giấu thân phận tỷ phú trước gia đình ở quê`,
      atmosphereContrast: `du học sinh/người xa quê giản dị giữa đô thị đắt đỏ và độ chịu chơi chấn động giới thượng lưu quốc tế`,
    };
  }

  if (id === 'custom') {
    const label = customClean || 'Thân phận tự do (tự chọn)';
    return {
      id,
      label,
      customText: customClean,
      defaultAge: '24',
      roleTitle: `${customClean || 'Nhân vật chính tự do'} (${region.city}) · Chủ nhân Hệ Thống Thần Hào Thuần Tiền`,
      dailyEnvironment: `đời sống thường nhật gắn với thân phận "${label}" tại ${region.city}, chật vật xoay xở chi phí trước khi bất ngờ đổi đời`,
      backstorySummary: `Đang sống tại ${region.city} năm 2026 với thân phận "${label}". Bị người xung quanh xem nhẹ và tài khoản cá nhân mở màn ${isHighCustomBal ? `hiện có ${bal}` : `chỉ còn đúng ${bal}`} trước khi Hệ Thống Thần Hào Thuần Tiền bất ngờ kích hoạt.`,
      dramaHook: `những kẻ từng xem thường thân phận "${label}", trà xanh thực dụng, phú nhị đại hống hách và tuyến tương phản giấu thân phận đại gia trước người thân`,
      atmosphereContrast: `thân phận "${label}" đời thường giản dị và khí chất tiêu tiền không chớp mắt của Thần Hào thuần tiền`,
    };
  }

  // Default: 'student'
  return {
    id: 'student',
    label: 'Sinh viên đại học',
    customText: '',
    defaultAge: '20',
    roleTitle: `Sinh viên năm 2 đại học trọng điểm (${region.city}) · Chủ nhân Hệ Thống Thần Hào Thuần Tiền`,
    dailyEnvironment: `ký túc xá đại học, căng-tin, hội sinh viên, phố ẩm thực sinh viên tại ${region.city}`,
    backstorySummary: `Sinh viên năm 2 tại ${region.universityHint}, năm 2026. Chán ngấy việc học hành, hay trốn tiết nằm ký túc xá với số dư mở màn trong ví ${isHighCustomBal ? `là ${bal}` : `còn đúng ${bal}`}. Gia đình ở quê thực chất thuộc diện khá giả nhưng bố mẹ quản lý chặt, luôn đinh ninh con mình ở ${region.city} chăm chỉ đèn sách nên chỉ gửi sinh hoạt phí vừa đủ ăn học.`,
    dramaHook: `bị nhân viên bán hàng mặt lạnh, trà xanh thực dụng, bạn gái cũ hám tiền hoặc phú nhị đại hiểu lầm là sinh viên nghèo rớt mùng tơi, cùng tuyến hài hước giấu thân phận trước bố mẹ ở quê`,
    atmosphereContrast: `sinh viên thích trốn tiết giản dị và độ chịu chơi của Thần Hào thuần tiền`,
  };
}

export function normalizeTycoonCashbackProfile(
  raw?: Partial<TycoonCashbackProfile> | null,
): TycoonCashbackProfile {
  const validModes = new Set<TycoonCashbackModeId>([
    ...TYCOON_CASHBACK_MODE_OPTIONS.map((m) => m.id),
    'cashback_x2_x10',
  ]);
  const validDrama = new Set<TycoonCashbackDramaMode>(
    TYCOON_CASHBACK_DRAMA_OPTIONS.map((d) => d.id),
  );
  const validCurrencies = new Set<TycoonCashbackCurrencyCode>(
    TYCOON_CASHBACK_CURRENCY_OPTIONS.map((c) => c.code),
  );
  const validIdentities = new Set<TycoonCashbackIdentityId>(
    TYCOON_CASHBACK_IDENTITY_OPTIONS.map((i) => i.id),
  );

  const rawCity = String(raw?.city || '').trim();
  const city = rawCity || DEFAULT_TYCOON_CASHBACK_PROFILE.city;
  const isPreset = isPresetTycoonCashbackCity(city);
  const isCustomCity =
    typeof raw?.isCustomCity === 'boolean' ? raw.isCustomCity : !isPreset;

  const autoRegion = detectTycoonCashbackRegion(city);
  const currencyCustomOverride = Boolean(raw?.currencyCustomOverride);
  const currencyCode: TycoonCashbackCurrencyCode =
    raw?.currencyCode && validCurrencies.has(raw.currencyCode)
      ? currencyCustomOverride
        ? raw.currencyCode
        : autoRegion.currency.code
      : autoRegion.currency.code;

  const identityId: TycoonCashbackIdentityId =
    raw?.identityId && validIdentities.has(raw.identityId)
      ? raw.identityId
      : DEFAULT_TYCOON_CASHBACK_PROFILE.identityId || 'student';

  const customIdentity =
    typeof raw?.customIdentity === 'string' ? raw.customIdentity : '';

  const openingBalanceCustom =
    typeof raw?.openingBalanceCustom === 'string'
      ? raw.openingBalanceCustom.trim()
      : '';

  const systemMode =
    raw?.systemMode && validModes.has(raw.systemMode)
      ? raw.systemMode
      : DEFAULT_TYCOON_CASHBACK_PROFILE.systemMode;
  const dramaMode =
    raw?.dramaMode && validDrama.has(raw.dramaMode)
      ? raw.dramaMode
      : DEFAULT_TYCOON_CASHBACK_PROFILE.dramaMode;

  return {
    city,
    isCustomCity,
    currencyCode,
    currencyCustomOverride,
    ...(openingBalanceCustom ? { openingBalanceCustom } : {}),
    identityId,
    customIdentity,
    systemMode,
    dramaMode,
  };
}

export function getTycoonCashbackCityMeta(
  city?: TycoonCashbackCity | null,
): { name: string; universityHint: string; luxuryLandmarks: string } {
  const region = detectTycoonCashbackRegion(city);
  return {
    name: region.city,
    universityHint: region.universityHint,
    luxuryLandmarks: region.luxuryLandmarks,
  };
}

export function getTycoonCashbackModeMeta(
  modeId?: TycoonCashbackModeId | null,
): TycoonCashbackModeOption {
  if (modeId === 'cashback_x2_x10') {
    return LEGACY_CASHBACK_X2_X10_OPTION;
  }
  return (
    TYCOON_CASHBACK_MODE_OPTIONS.find((item) => item.id === modeId) ||
    TYCOON_CASHBACK_MODE_OPTIONS[0]
  );
}

export function getTycoonCashbackDramaMeta(
  dramaMode?: TycoonCashbackDramaMode | null,
): TycoonCashbackDramaOption {
  return (
    TYCOON_CASHBACK_DRAMA_OPTIONS.find((item) => item.id === dramaMode) ||
    TYCOON_CASHBACK_DRAMA_OPTIONS[0]
  );
}

export function resolveTycoonCashbackDramaLevel(
  dramaMode?: TycoonCashbackDramaMode | null,
): DramaLevel {
  return getTycoonCashbackDramaMeta(dramaMode).dramaLevel;
}

export function buildTycoonCashbackDefaultAge(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  return resolveTycoonCashbackIdentity(profile).defaultAge;
}

export function buildTycoonCashbackMcRole(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  return resolveTycoonCashbackIdentity(profile).roleTitle;
}

export function buildTycoonCashbackMcDescription(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  return resolveTycoonCashbackIdentity(profile).backstorySummary;
}

export function buildTycoonCashbackMcBackstory(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  return resolveTycoonCashbackIdentity(profile).backstorySummary;
}

export function buildTycoonCashbackAtmosphere(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  const identity = resolveTycoonCashbackIdentity(profile);
  return `Đô thị hiện đại sảng khoái, nhịp kể cuốn hút, tương phản hài hước giữa ${identity.atmosphereContrast}.`;
}

export function buildTycoonCashbackOpeningScenario(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const identity = resolveTycoonCashbackIdentity(p);
  const openingBal = resolveTycoonCashbackOpeningBalance(p);
  const bal = openingBal.formatted;
  const isHighCustomBal =
    openingBal.isCustom && openingBal.amount > openingBal.defaultAmount * 5;
  const app = region.primaryMessenger;

  if (identity.id === 'office_worker') {
    return `Sáng thứ Ba tại một căn phòng trọ nhỏ ở ${region.city} năm 2026. Bạn vừa tắt báo thức sau đêm tăng ca mệt nhoài, mở ${app} và app ngân hàng thấy số dư ${isHighCustomBal ? `hiện có ${bal}` : `còn đúng ${bal}`} trong khi tin nhắn nhóm công ty đã réo sếp thúc KPI kèm lời cà khịa mỉa mai từ đồng nghiệp. Đúng lúc đó, tiếng thông báo điện tử lạnh lùng vang lên trong đầu: 【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】 kèm thông báo biến động số dư đầu tiên vừa ting ting vào điện thoại.`;
  }

  if (identity.id === 'freelancer_unemployed') {
    return `Sáng thứ Ba tại căn phòng thuê nhỏ ở ${region.city} năm 2026. Ngồi trước màn hình đầy hóa đơn quá hạn sau cú vấp sự nghiệp, bạn mở ${app} thấy tài khoản ${isHighCustomBal ? `đang có ${bal}` : `chạm đáy còn đúng ${bal}`}, phía trên là tin nhắn lạnh nhạt chia tay của người cũ cùng lời nhắc nợ tiền nhà từ chủ trọ. Đúng lúc đó, tiếng thông báo điện tử lạnh lùng vang lên trong đầu: 【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】 kèm thông báo biến động số dư đầu tiên vừa ting ting vào điện thoại.`;
  }

  if (identity.id === 'intl_student_expat') {
    return `Sáng thứ Ba tại căn hộ thuê nhỏ ở đô thị quốc tế ${region.city} năm 2026. Giữa thành phố xa hoa đắt đỏ nơi tiền thuê nhà sắp đến hạn, bạn mở ${app} và ví điện tử thấy số dư ${isHighCustomBal ? `hiện có ${bal}` : `chỉ còn đúng ${bal}`}, trong khi gia đình ở quê nhà vừa nhắn hỏi thăm "bên đó sống ổn không, đừng cố quá kẻo thiếu ăn nhé con". Đúng lúc đó, tiếng thông báo điện tử lạnh lùng vang lên trong đầu: 【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】 kèm thông báo biến động số dư đầu tiên vừa ting ting vào điện thoại.`;
  }

  if (identity.id === 'custom') {
    const customRole = identity.customText || 'nhân vật chính';
    return `Sáng thứ Ba tại ${region.city} năm 2026. Đang xoay xở với thân phận ${customRole}, bạn mở ${app} kiểm tra tài khoản thấy số dư ${isHighCustomBal ? `hiện có ${bal}` : `chỉ còn đúng ${bal}`} giữa bao ánh mắt nghi ngờ và xem nhẹ từ người xung quanh. Đúng lúc đó, tiếng thông báo điện tử lạnh lùng vang lên trong đầu: 【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】 kèm thông báo biến động số dư đầu tiên vừa ting ting vào điện thoại.`;
  }

  // Default: 'student'
  return `Sáng thứ Ba tại phòng ký túc xá đại học ở ${region.city} năm 2026. Bạn vừa cúp tiết chuyên ngành, mở ${app} thấy số dư ${isHighCustomBal ? `hiện có ${bal}` : `còn đúng ${bal}`} trong khi mẹ ở quê vừa nhắn tin dặn dò "nhớ ăn uống đầy đủ để ôn thi cuối kỳ nhé con". Đúng lúc đó, tiếng thông báo điện tử lạnh lùng vang lên trong đầu: 【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】 kèm thông báo biến động số dư đầu tiên vừa ting ting vào điện thoại.`;
}

export function buildTycoonCashbackGoldenFingerRule(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  const p = normalizeTycoonCashbackProfile(profile);
  const modeMeta = getTycoonCashbackModeMeta(p.systemMode);
  return `BÀN TAY VÀNG THUẦN TIỀN 100% — ${modeMeta.label}: ${modeMeta.desc} Hệ thống 100% thuần tiền bạc, tiêu xài, siêu xe, bất động sản và cổ phần. TUYỆT ĐỐI CẤM thưởng kỹ năng y thuật, võ thuật, nấu ăn, lái xe thần sầu hay bắt làm nhiệm vụ khởi nghiệp/chạy bàn khổ sai.`;
}

export function buildTycoonCashbackWorldSetting(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const identity = resolveTycoonCashbackIdentity(p);
  const regionHeader =
    region.regionKey === 'global'
      ? `Thế giới hiện đại năm 2026, lấy tâm điểm là đô thị ${region.city}`
      : `${region.countryLabel} hiện đại năm 2026, lấy tâm điểm là ${region.city} phồn hoa`;
  return `${regionHeader} — giao thoa giữa nhịp sống thường nhật (${identity.dailyEnvironment}; mạng xã hội ${region.socialApps}; thanh toán qua ${region.bankingApps}) và thế giới thượng lưu xa hoa (${region.luxuryLandmarks}, showroom siêu xe, private club VIP và các buổi tiệc thượng lưu). Đơn vị tiền tệ địa phương chính: ${region.currency.label}.`;
}

export function buildTycoonCashbackWorldRules(
  profile?: Partial<TycoonCashbackProfile> | null,
): string {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const identity = resolveTycoonCashbackIdentity(p);
  const modeMeta = getTycoonCashbackModeMeta(p.systemMode);
  const dramaMeta = getTycoonCashbackDramaMeta(p.dramaMode);
  return [
    `1. Hệ thống 100% thuần tiền bạc (${modeMeta.label}): chỉ thưởng tiền mặt, hạn mức thẻ đen, hoàn tiền, siêu xe, bất động sản và cổ phần (hiển thị theo đơn vị ${region.currency.code} / ${region.currency.label}). TUYỆT ĐỐI CẤM thưởng y thuật, võ thuật, nấu ăn, lái xe thần sầu hay ép làm nhiệm vụ khởi nghiệp/chạy bàn khổ sai.`,
    `2. Nguồn tiền hoàn toàn hợp pháp qua quỹ đầu tư/ủy thác quốc tế đã đóng thuế đầy đủ (${region.bankingApps}), không bao giờ bị ngân hàng khóa thẻ hay điều tra phiền phức.`,
    `3. Nhịp cẩu huyết (${dramaMeta.label}): ${dramaMeta.desc} Trọng tâm tương phản xoay quanh thân phận "${identity.label}" tại ${region.city} (${identity.dramaHook}).`,
    `4. Quy tắc NPC & Nhan sắc: ${region.npcNamingRule} Mỹ nhân và NPC trọng tâm hiển thị rõ điểm Nhan sắc (0–100) cùng Hảo cảm / Độ kinh ngạc.`,
  ].join('\n');
}

function buildInheritedUiCardRulesEntry(
  now: number,
  region: TycoonCashbackRegionProfile,
): WorldLorebookEntry {
  const webnovelEntries = getWebnovelBuiltInLorebookEntries(undefined, now);
  const realWorldEntries = getRealWorldSimBuiltInLorebookEntries();

  const rawWebnovelUi =
    webnovelEntries.find((e) => e.id === 'webnovel_builtin_5')?.content || '';
  const cutoffIdx = rawWebnovelUi.indexOf('7. `:::dashboard`');
  const inheritedFateUiBlock = (
    cutoffIdx > 0 ? rawWebnovelUi.slice(0, cutoffIdx) : rawWebnovelUi
  )
    .replace(
      '[MỤC 5 · 8 THẺ GIAO DIỆN <fate_ui> CHUẨN v1.4 & GÓI VĂN PHONG ĐẠI SƯ]',
      '[KẾ THỪA THẺ GIAO DIỆN CHAT, NGÂN HÀNG & MXH (<fate_ui>) — TỪ VĂN HỌC MẠNG & THẾ GIỚI THỰC]',
    )
    .replace(
      /\(Mật Ong, bạn viết, gia đình\)/g,
      `(Gia đình, đồng nghiệp/bạn bè, hotgirl mạng, quản lý VIP qua ${region.primaryMessenger})`,
    )
    .replace(
      /\[Liên hệ\|Biên tập viên Mật Ong\]/g,
      '[Liên hệ|Gia đình / Đồng nghiệp / Bạn bè / Hotgirl]',
    )
    .replace(
      /\{Nhận\|Mật Ong\|Nội dung tin nhắn đối phương\}/g,
      '{Nhận|Tên người gửi|Nội dung tin nhắn đối phương}',
    )
    .replace(
      /\[Ứng dụng\|Trợ Lý Tác Gia Khởi Điểm\]/g,
      `[Ứng dụng|${region.primaryMessenger} / Hệ Thống Thần Hào]`,
    )
    .replace(
      /\[Tiêu đề\|Thông báo duyệt chương \/ Lịch đề cử\]/g,
      '[Tiêu đề|Biến động số dư / Hoàn tiền thành công]',
    )
    .replace(
      /\[Thể loại\|Chuyển khoản nhuận bút\]/g,
      '[Thể loại|Giải ngân Quỹ Ủy Thác / Hoàn tiền Thần Hào]',
    )
    .replace(
      /\[Tóm tắt\|Quyết toán nhuận bút tháng trước\]/g,
      '[Tóm tắt|Hoàn tiền tiêu xài x5 từ Hệ Thống (Hợp pháp)]',
    )
    .replace(
      /\[Tiêu đề\|Hợp Đồng Ủy Thác Bản Quyền Tác Phẩm\]/g,
      '[Tiêu đề|Hợp Đồng Chuyển Nhượng Cổ Phần / Sổ Đỏ Penthouse]',
    )
    .replace(
      /\[Bên A\|Duyệt Văn \/ Nền tảng\]/g,
      '[Bên A|Tập đoàn / Chủ sở hữu / Sàn giao dịch]',
    )
    .replace(/\[Bên B\|[^\]]+\]/g, '[Bên B|{{user}} (Đại cổ đông / Chủ sở hữu)]')
    .replace(
      /\{Điều\|1\|Nội dung điều khoản chia 50:50 \/ Toàn cần\.\.\.\}/g,
      '{Điều|1|Chuyển giao 100% quyền sở hữu hợp pháp, đã khấu trừ thuế đầy đủ...}',
    )
    .replace(
      /\[Chuyên mục\|Khu Bình Luận Sách \/ Long Không\]/g,
      `[Chuyên mục|Cộng đồng mạng / Diễn đàn ${region.city}]`,
    )
    .replace(
      /\[Xác thực\|Tác giả ký hợp đồng \/ Blogger văn học mạng\]/g,
      `[Xác thực|Tài khoản ${region.socialApps}]`,
    )
    .trim();

  const rawRealWorldCore =
    realWorldEntries.find((e) => e.id === 'builtin_realworldsim_0')?.content || '';
  const uiCardLineMatch = rawRealWorldCore.match(
    /3\.\s*Khung UI Card Tự Động:[\s\S]*$/i,
  );
  const inheritedRealWorldCardRule = uiCardLineMatch
    ? uiCardLineMatch[0].trim()
    : '3. Khung UI Card Tự Động:\n   - Bọc gọn tin nhắn điện thoại / nhóm chat vào `:::chat`, tin tức / Hot Search / mạng xã hội vào `:::news`, bảng tài sản · cổ phần vào `:::dashboard`, và thông báo Hệ Thống Thần Hào vào `:::system`.';

  return {
    id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}ui_cards`,
    name: `[Kế Thừa Văn Học Mạng & Thế Giới Thực] Bộ Quy Tắc Thẻ Chat (${region.primaryMessenger}), Ting Ting Ngân Hàng, MXH & Hệ Thống`,
    keywords: [
      'wechat',
      'zalo',
      'line',
      'kakaotalk',
      'whatsapp',
      'imessage',
      'nhắn tin',
      'tin nhắn',
      'mẹ',
      'ngân hàng',
      'số dư',
      'ting ting',
      'weibo',
      'douyin',
      'tiktok',
      'facebook',
      'instagram',
      'diễn đàn',
      'hợp đồng',
      'thông báo',
      'hệ thống',
    ],
    content: [
      inheritedFateUiBlock,
      '',
      '7. `:::system` — Thẻ thông báo Hệ Thống Thần Hào Thuần Tiền (kích hoạt hoàn tiền, hạn mức Thẻ Đen, giải ngân cẩu huyết, mở khóa siêu xe/bất động sản/cổ phần).',
      '',
      inheritedRealWorldCardRule,
    ].join('\n'),
    enabled: true,
    constant: true,
    order: 93,
    updatedAt: now,
  };
}

function buildInheritedTycoonEntries(now: number): WorldLorebookEntry[] {
  const tycoonEntries = getTycoonBuiltInLorebookEntries({ mode: 'realistic' });
  const byId = new Map(tycoonEntries.map((e) => [e.id, e]));
  const result: WorldLorebookEntry[] = [];

  const ecoMap = byId.get('builtin_tycoon_1');
  if (ecoMap) {
    result.push({
      ...ecoMap,
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}tycoon_1`,
      name: `[Kế Thừa Thương Trường] ${ecoMap.name}`,
      keywords: [...ecoMap.keywords],
      enabled: true,
      constant: false,
      order: 77,
      updatedAt: now,
    });
  }

  const equityAndMa = byId.get('builtin_tycoon_2');
  if (equityAndMa) {
    const cleanedEquityContent = equityAndMa.content
      .replace(/^1\.\s*Lộ trình Startup[^\n]*\n?/m, '')
      .replace(
        '[Luật Chơi Tài Chính, Startup & Đấu Đá Doanh Nghiệp]',
        '[Kế Thừa Thương Trường · Quy Tắc Cổ Phần, HĐQT & Thâu Tóm M&A (Thuần Tiền 100% — Không Khởi Nghiệp Khổ Sai)]',
      )
      .replace(/^2\.\s*/m, '1. ')
      .replace(/^3\.\s*/m, '2. ')
      .concat(
        '\n3. Khóa Thuần Tiền 100%: {{user}} tuyệt đối KHÔNG phải đi làm thuê, chạy bàn hay cày khởi nghiệp từ gara; mọi cổ phần công ty, ghế HĐQT hay thương vụ M&A đều dùng trực tiếp tiền mặt/cổ phần thưởng từ Hệ Thống Thần Hào để mua đứt, nắm quyền chi phối và hưởng cổ tức.',
      );

    result.push({
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}tycoon_2`,
      name: '[Kế Thừa Thương Trường] Quy Tắc Cổ Phần Công Ty, HĐQT & Thâu Tóm M&A (Thuần Tiền)',
      keywords: [
        'cổ phần',
        'cổ tức',
        'hội đồng quản trị',
        'cổ đông',
        'thâu tóm',
        'm&a',
        'mua lại',
        'chứng khoán',
        'công ty',
      ],
      content: cleanedEquityContent,
      enabled: true,
      constant: false,
      order: 76,
      updatedAt: now,
    });
  }

  const heiressAndHotspots = byId.get('builtin_tycoon_8');
  if (heiressAndHotspots) {
    result.push({
      ...heiressAndHotspots,
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}tycoon_8`,
      name: `[Kế Thừa Thương Trường] ${heiressAndHotspots.name}`,
      keywords: [...heiressAndHotspots.keywords],
      enabled: true,
      constant: false,
      order: 75,
      updatedAt: now,
    });
  }

  const luxuryAndSupercars = byId.get('builtin_tycoon_9');
  if (luxuryAndSupercars) {
    result.push({
      ...luxuryAndSupercars,
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}tycoon_9`,
      name: `[Kế Thừa Thương Trường] ${luxuryAndSupercars.name}`,
      keywords: [...luxuryAndSupercars.keywords],
      enabled: true,
      constant: false,
      order: 74,
      updatedAt: now,
    });
  }

  return result;
}

export function getTycoonCashbackBuiltInLorebookEntries(
  profile?: Partial<TycoonCashbackProfile> | null,
): WorldLorebookEntry[] {
  const p = normalizeTycoonCashbackProfile(profile);
  const region = detectTycoonCashbackRegion(
    p.city,
    p.currencyCustomOverride ? p.currencyCode : undefined,
  );
  const identity = resolveTycoonCashbackIdentity(p);
  const openingBal = resolveTycoonCashbackOpeningBalance(p);
  const modeMeta = getTycoonCashbackModeMeta(p.systemMode);
  const dramaMeta = getTycoonCashbackDramaMeta(p.dramaMode);
  const now = Date.now();

  // 1. 4 Core Thần Hào Cẩu Huyết entries (fully synced with City + Currency + Identity)
  const coreEntries: WorldLorebookEntry[] = [
    {
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}1`,
      name: 'Quy Tắc Hệ Thống Thuần Tiền 100% & Nguồn Tiền Hợp Pháp',
      keywords: [
        'hệ thống',
        'hoàn tiền',
        'thẻ đen',
        'số dư',
        'ting ting',
        'tiêu tiền',
        'tài sản',
        'siêu xe',
        'cổ phần',
        'bất động sản',
      ],
      content: [
        '[QUY TẮC TỐI THƯỢNG — HỆ THỐNG THẦN HÀO THUẦN TIỀN 100%]',
        `- ${modeMeta.systemRuleDetail}`,
        `- Nguồn tiền 100% hợp pháp & sạch tuyệt đối: Mọi khoản tiền thưởng, siêu xe, sổ đỏ bất động sản và cổ phần đều đi qua Quỹ Đầu Tư Ủy Thác Hải Ngoại đã hoàn tất kê khai & miễn tra thuế hợp pháp. Tài khoản ngân hàng (${region.bankingApps}) tự động nâng cấp VIP Private Banking cao nhất, KHÔNG BAO GIỜ bị khóa thẻ, đóng băng dòng tiền hay dính điều tra nguồn gốc.`,
        '- ĐIỀU CẤM TUYỆT ĐỐI (HARD BAN): Hệ thống chỉ xoay quanh TIỀN BẠC, TIÊU XÀI, SIÊU XE, BẤT ĐỘNG SẢN VÀ CỔ PHẦN. TUYỆT ĐỐI CẤM thưởng kỹ năng y thuật, võ thuật, nội công, nấu ăn, lái xe thần sầu, ca hát/hội họa cấp thần, giám bảo hay bắt Ký chủ làm nhiệm vụ khởi nghiệp, chạy bàn, giao hàng khổ sai. Nhân vật chính chỉ cần tận hưởng cuộc sống tiêu tiền sảng khoái.',
        `- Khi hệ thống thông báo biến động số dư hoặc giải ngân, dùng khung gọn gàng dạng \`:::system\` / \`:::bank\` kèm đơn vị tiền tệ địa phương ${region.currency.label} (${region.currency.code} / ${region.currency.symbol}) rõ ràng, trực quan.`,
      ].join('\n'),
      enabled: true,
      constant: true,
      order: 100,
      updatedAt: now,
    },
    {
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}2`,
      name: `Đời Sống Đô Thị & Hệ Sinh Thái 2026 (${region.city} · ${identity.label})`,
      keywords: [
        'ký túc xá',
        'văn phòng',
        'phòng trọ',
        'đại học',
        'wechat',
        'zalo',
        'line',
        'kakaotalk',
        'whatsapp',
        'tiktok',
        'douyin',
        'bar',
        'nhà hàng',
        region.city.toLowerCase(),
      ],
      content: [
        `[BỐI CẢNH ĐÔ THỊ & ĐỜI SỐNG 2026 — ${region.city.toUpperCase()} (${region.countryLabel.toUpperCase()})]`,
        `- Thân phận khởi đầu của Ký chủ: ${identity.label} — ${identity.backstorySummary}`,
        `- Không gian đời thường ban đầu: ${identity.dailyEnvironment}.`,
        `- Hệ sinh thái số & thanh toán địa phương 2026: Nhắn tin/mạng xã hội qua ${region.socialApps}; giao dịch/nhận ting ting qua ${region.bankingApps}.`,
        `- Tọa độ ăn chơi thượng lưu tại ${region.city}: ${region.luxuryLandmarks}, các showroom Ferrari/Lamborghini/Porsche/Rolls-Royce, khách sạn 5 sao, nhà hàng Omakase/Michelin, lounge & bar VIP mở rượu Ace of Spades / Dom Pérignon.`,
        `- Đơn vị tiền tệ chuẩn của truyện: ${region.currency.unitDisplay} (số dư cá nhân mở màn: ${openingBal.formatted}).`,
      ].join('\n'),
      enabled: true,
      constant: true,
      order: 98,
      updatedAt: now,
    },
    {
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}3`,
      name: 'Logic Kịch Bản Cẩu Huyết & Drama Giấu Thân Phận',
      keywords: [
        'trà xanh',
        'bạn gái cũ',
        'phú nhị đại',
        'hiểu lầm',
        'vả mặt',
        'quẹt thẻ',
        'bố mẹ',
        'sếp',
        'đồng nghiệp',
        'tiệc',
        'cẩu huyết',
      ],
      content: [
        `[LOGIC KỊCH BẢN CẨU HUYẾT — MỨC ĐỘ: ${dramaMeta.label.toUpperCase()}]`,
        `- Định hướng nhịp truyện: ${dramaMeta.desc}`,
        `- Công thức sảng khoái chuẩn Thần Hào Đô Thị (khớp thân phận "${identity.label}"): Nhân vật chính xuất phát ăn mặc giản dị nên thường bị coi thường (${identity.dramaHook}) — để rồi cả hội trường/nhóm người chết lặng, sốc nặng khi Ký chủ thản nhiên quẹt Thẻ Đen không giới hạn, mua đứt nguyên lô hàng xa xỉ, bước lên siêu xe triệu đô hoặc lộ giấy chứng nhận cổ đông/chủ sở hữu.`,
        `- Tuyến hài hước giấu thân phận với người thân/gia đình: Người nhà ở quê hoặc người quen cũ vẫn nghĩ Ký chủ đang chật vật với thân phận "${identity.label}" tại ${region.city} nên thỉnh thoảng gọi ${region.primaryMessenger} hỏi thăm hoặc đòi chuyển thêm ${region.currency.familyTransferHint} đỡ đần — tạo độ tương phản dở khóc dở cười khi Ký chủ đang ngồi trong penthouse hoặc siêu xe giữa ${region.city}.`,
      ].join('\n'),
      enabled: true,
      constant: true,
      order: 96,
      updatedAt: now,
    },
    {
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}4`,
      name: `Quy Tắc Tạo NPC (${region.countryLabel}) & Chỉ Số Nhan Sắc / Hảo Cảm`,
      keywords: [
        'npc',
        'mỹ nhân',
        'hoa khôi',
        'nhan sắc',
        'hảo cảm',
        'kinh ngạc',
        'đồng nghiệp',
        'nữ chính',
        'tiểu thư',
      ],
      content: [
        `[QUY TẮC TẠO NPC CHUẨN — THẦN HÀO ĐÔ THỊ (${region.city.toUpperCase()})]`,
        `- ${region.npcNamingRule}`,
        '- Hồ sơ mỹ nhân & NPC nổi bật: Khi một nhân vật nữ quan trọng hoặc đối tượng tương tác hệ thống xuất hiện, ghi rõ [Nhan sắc: XX/100] (mỹ nhân đạt chuẩn kích hoạt hoàn tiền đặc biệt từ 85+ trở lên; cực phẩm hoa khôi/người mẫu/thiên kim từ 90–96+), kèm [Hảo cảm: XX/100] và trạng thái [Kinh ngạc / Sốc] thay đổi thực tế theo độ chịu chi và phong thái điềm tĩnh của Ký chủ.',
        `- Cá tính đa dạng, sát bối cảnh "${identity.label}" tại ${region.city}: Có bạn bè/đồng nghiệp hào sảng, nữ quản lý cửa hàng xa xỉ tinh ý, hotgirl/người mẫu/idol khéo léo, trà xanh đánh giá qua vẻ ngoài và phú nhị đại / kẻ hống hách dễ tự vả mặt.`,
      ].join('\n'),
      enabled: true,
      constant: true,
      order: 94,
      updatedAt: now,
    },
  ];

  // 2. Inherited UI Card Rules
  const uiCardEntry = buildInheritedUiCardRulesEntry(now, region);

  // 3. Inherited Social Media, Celebrities & Info Fog
  const webnovelById = new Map(
    getWebnovelBuiltInLorebookEntries(undefined, now).map((e) => [e.id, e]),
  );
  const cnSocialEntry = webnovelById.get('webnovel_builtin_9');
  const inheritedWebnovelCnSocial: WorldLorebookEntry[] = cnSocialEntry
    ? [
        {
          ...cnSocialEntry,
          id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}webnovel_cn_social`,
          name: '[Kế Thừa Văn Học Mạng] Hệ Sinh Thái MXH Trung Quốc, C-Biz, Người Mẫu, Blogger & Giới Thiên Kim Tiểu Thư Đời Thật',
          keywords: [...cnSocialEntry.keywords],
          enabled: true,
          // Keep constant only when playing in China; outside China trigger by keyword so global cities stay authentic
          constant: region.isChina,
          order: 92,
          updatedAt: now,
        },
      ]
    : [];

  const realWorldById = new Map(
    getRealWorldSimBuiltInLorebookEntries().map((e) => [e.id, e]),
  );
  const infoFogEntry = realWorldById.get('builtin_realworldsim_3');
  const inheritedRealWorldSocial: WorldLorebookEntry[] = infoFogEntry
    ? [
        {
          ...infoFogEntry,
          id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}rws_social_news`,
          name: '[Kế Thừa Thế Giới Thực] Sương Mù Thông Tin, Tin Tức & Dư Luận Mạng Xã Hội',
          keywords: [...infoFogEntry.keywords],
          enabled: true,
          constant: false,
          order: 73,
          updatedAt: now,
        },
      ]
    : [];

  // 4. Inherited Showbiz & Global Hotgirl / Celebrity / Luxury Ecosystem
  const showbizById = new Map(
    getShowbizBuiltInLorebookEntries().map((e) => [e.id, e]),
  );
  const inheritedShowbizEntries: WorldLorebookEntry[] = [];
  for (const spec of INHERITED_SHOWBIZ_ENTRY_IDS) {
    const src = showbizById.get(spec.id);
    if (!src) continue;
    inheritedShowbizEntries.push({
      ...src,
      id: `${TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX}${spec.id}`,
      name: `[Kế Thừa Showbiz] ${src.name}`,
      keywords: [...src.keywords],
      enabled: true,
      constant: spec.constant,
      order: spec.order,
      updatedAt: now,
    });
  }

  // 5. Inherited Economy, Equity, Real Estate, Supercars & Luxury Life
  const inheritedTycoonEntries = buildInheritedTycoonEntries(now);

  return [
    ...coreEntries,
    uiCardEntry,
    ...inheritedWebnovelCnSocial,
    ...inheritedShowbizEntries,
    ...inheritedTycoonEntries,
    ...inheritedRealWorldSocial,
  ];
}

export const TYCOON_CASHBACK_BUILTIN_LOREBOOK_META = {
  entryCount: getTycoonCashbackBuiltInLorebookEntries(
    DEFAULT_TYCOON_CASHBACK_PROFILE,
  ).length,
};

export function stripTycoonCashbackBuiltInLorebook(
  entries: WorldLorebookEntry[] = [],
): WorldLorebookEntry[] {
  return (entries || []).filter(
    (entry) =>
      !String(entry?.id || '').startsWith(TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX),
  );
}

export function mergeWithTycoonCashbackBuiltInLorebook(
  existing: WorldLorebookEntry[] = [],
  profile?: Partial<TycoonCashbackProfile> | null,
): WorldLorebookEntry[] {
  const list = Array.isArray(existing) ? existing : [];
  const existingBuiltInMap = new Map<string, WorldLorebookEntry>();
  for (const item of list) {
    if (
      item &&
      String(item.id || '').startsWith(TYCOON_CASHBACK_BUILTIN_ENTRY_PREFIX)
    ) {
      existingBuiltInMap.set(item.id, item);
    }
  }
  const builtIn = getTycoonCashbackBuiltInLorebookEntries(profile).map(
    (entry) => {
      const prev = existingBuiltInMap.get(entry.id);
      return prev ? { ...entry, enabled: prev.enabled !== false } : entry;
    },
  );
  const userCustom = stripTycoonCashbackBuiltInLorebook(list);
  return [...builtIn, ...userCustom];
}

export function isDefaultTycoonCashbackOpeningText(
  text: string,
  prevProfile?: Partial<TycoonCashbackProfile> | null,
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (
    prevProfile &&
    buildTycoonCashbackOpeningScenario(prevProfile).trim() === trimmed
  ) {
    return true;
  }
  if (
    TYCOON_CASHBACK_CITY_OPTIONS.some(
      (c) => buildTycoonCashbackOpeningScenario({ city: c.name }) === trimmed,
    )
  ) {
    return true;
  }
  return (
    trimmed.startsWith('Sáng thứ Ba tại') &&
    trimmed.includes('【Hệ Thống Thần Hào Cẩu Huyết đã kích hoạt!】')
  );
}
