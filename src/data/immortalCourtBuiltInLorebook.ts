import type { WorldGenreId, WorldLorebookEntry } from '../types/ark';
import {
  getTuTienBuiltInLorebookEntries,
  TU_TIEN_BUILTIN_ID_PREFIX,
} from './tuTienBuiltInLorebook';

export const IMMORTAL_COURT_GENRE_ID = 'immortal_court' as WorldGenreId;

export const IMMORTAL_COURT_BUILTIN_PREFIX = 'ark_immortal_court_builtin_';

export type ImmortalCourtDynastyTierId =
  | 'vuong_trieu'
  | 'hoang_trieu'
  | 'tien_trieu'
  | 'de_trieu';

export interface ImmortalCourtDynastyTierOption {
  id: ImmortalCourtDynastyTierId;
  label: 'Vương Triều' | 'Hoàng Triều' | 'Tiên Triều' | 'Đế Triều';
  defaultDynastyName: string;
  capitalName: string;
  guardianRealm: string;
  dragonVeinGrade: string;
  summary: string;
  toneHint: string;
}

export const IMMORTAL_COURT_DYNASTY_TIERS: ImmortalCourtDynastyTierOption[] = [
  {
    id: 'vuong_trieu',
    label: 'Vương Triều',
    defaultDynastyName: 'Đại Dận Vương Triều',
    capitalName: 'Vương Đô Thanh Dương',
    guardianRealm: 'Kim Đan – Nguyên Anh tọa trấn',
    dragonVeinGrade: 'Phàm Giai Thượng Phẩm · Sơ Thành Long Mạch',
    summary:
      'Quốc độ sơ giai thống nhất một phương cương vực; triều đình còn phải cân bằng thế lực với các tông môn bản địa, nuôi mộng tụ khí vận tấn thăng Hoàng Triều.',
    toneHint:
      'Kinh thành cổ kính, biên ải nhiều biến động, quyền mưu cận chiến giữa vương tộc, thế gia và tiên môn.',
  },
  {
    id: 'hoang_trieu',
    label: 'Hoàng Triều',
    defaultDynastyName: 'Đại Thương Hoàng Triều',
    capitalName: 'Thần Đô Lạc Kinh',
    guardianRealm: 'Hóa Thần – Luyện Hư trấn quốc',
    dragonVeinGrade: 'Địa Giai Kim Long Mạch · Cửu Đỉnh Tụ Linh',
    summary:
      'Thế lực bá chủ một đại châu, Bách Quan – Nội Các – Trấn Ma Ti – Thiên Giám Đài quy củ nghiêm mật, đủ sức sắc phong hộ quốc tông môn và mở khoa cử tu sĩ.',
    toneHint:
      'Chính kịch quyền mưu sâu sắc, triều đường uy nghiêm, khí vận hoàng đạo đè ép yêu ma ngoại đạo.',
  },
  {
    id: 'tien_trieu',
    label: 'Tiên Triều',
    defaultDynastyName: 'Thái Huyền Tiên Triều',
    capitalName: 'Cửu Tiêu Tiên Kinh',
    guardianRealm: 'Hợp Thể – Đại Thừa, có Chân Tiên ẩn thế',
    dragonVeinGrade: 'Thiên Giai Cửu Trảo Long Mạch · Tiên Linh Quán Đỉnh',
    summary:
      'Vận triều thượng đẳng vượt lên trên đa số tông môn cổ xưa; thành trì lơ lửng giữa mây, quân đoàn tu sĩ điều khiển linh chu, một đạo thánh chỉ khuấy động chư châu.',
    toneHint:
      'Hùng vĩ tiên khí hòa quyện quyền mưu đỉnh cao, tranh đoạt đạo thống, tiên mạch và ghế đại thần Nội Các.',
  },
  {
    id: 'de_trieu',
    label: 'Đế Triều',
    defaultDynastyName: 'Vô Thượng Đế Triều',
    capitalName: 'Thiên Đế Thần Thành',
    guardianRealm: 'Độ Kiếp – Tiên Vương / Đại Đế tọa trấn',
    dragonVeinGrade: 'Tiên Giai Tổ Long Mạch · Hộ Quốc Vạn Cổ Đại Trận',
    summary:
      'Đỉnh cao vận triều hiệu lệnh chư thiên vạn vực, bách tông triều bái, đế vị gắn liền đại đạo thiên địa; mỗi biến động nơi hoàng cung đều kéo theo phong vân vạn giới.',
    toneHint:
      'Khí phách đế vương trấn áp chư thiên, âm mưu liên vực giữa hoàng tộc, cổ thế gia và cự đầu đạo thống.',
  },
];

export interface ImmortalCourtOriginOption {
  id: string;
  label: string;
  defaultTitle: string;
  summary: string;
  openingHook: string;
}

export const IMMORTAL_COURT_ORIGINS: ImmortalCourtOriginOption[] = [
  {
    id: 'disfavored_prince',
    label: 'Hoàng tử thất sủng',
    defaultTitle: 'Lục Hoàng Tử (Bị giáng biên trấn / lãnh cung)',
    summary:
      'Mang huyết mạch hoàng thất nhưng mẫu tộc suy vi, bị huynh trưởng chèn ép và tông thất ghẻ lạnh, buộc phải mượn tu vi và mưu lược xoay chuyển thế cục.',
    openingHook:
      'Vừa nhận thánh chỉ điều chuyển hoặc bị cắt giảm linh thạch bổng lộc trước kỳ Triều Hội lớn.',
  },
  {
    id: 'imperial_scholar',
    label: 'Trạng nguyên / Hàn sĩ nhập triều',
    defaultTitle: 'Hàn Lâm Tu Soạn · Tân Khoa Trạng Nguyên',
    summary:
      'Xuất thân thanh bần, nhờ đỗ đạt khoa cử văn võ tu sĩ mà bước chân vào triều đường, không chỗ dựa thế gia nhưng giữ thanh danh và ngòi bút sắc bén.',
    openingHook:
      'Mới nhậm chức tại Hàn Lâm Viện hoặc Lục Bộ, ngay lập tức bị cuốn vào bản tấu chương ẩn chứa sát cơ.',
  },
  {
    id: 'duke_heir',
    label: 'Thế tử Vương phủ',
    defaultTitle: 'Trấn Bắc Vương Thế Tử (Chờ tập tước)',
    summary:
      'Sinh ra trong phủ dị tính vương nắm binh quyền biên ải, mặt ngoài vinh hoa phú quý nhưng luôn nằm dưới ánh mắt nghi kỵ của hoàng quyền và Nội Các.',
    openingHook:
      'Vừa phụng chiếu hồi kinh làm con tin danh nghĩa, bước chân vào vòng xoáy tranh đấu giữa các phe phái kinh đô.',
  },
  {
    id: 'general_scion',
    label: 'Tướng môn hổ tử',
    defaultTitle: 'Thiên Phu Trưởng · Tướng Môn Hậu Duệ',
    summary:
      'Dòng dõi võ tướng trấn giữ quan ải nhiều đời, am hiểu trận pháp quân đoàn tu sĩ, đang đứng trước bước ngoặt giữa trung quân và bảo toàn gia tộc.',
    openingHook:
      'Trở về kinh thành báo tiệp sau trận dẹp yêu loạn biên cảnh, phát hiện triều đình có kẻ đang định đoạt binh phù.',
  },
  {
    id: 'sect_envoy',
    label: 'Đệ tử Tông môn nhập thế',
    defaultTitle: 'Khách Khanh Hành Tẩu · Đặc Sứ Tiên Môn',
    summary:
      'Đệ tử tinh anh của đại tông môn xuống núi nhập triều rèn luyện hồng trần đạo tâm, vừa phải hoàn thành mật vụ tông phái vừa nhìn thấu quyền mưu triều chính.',
    openingHook:
      'Đem sắc phong và ngọc giản cầu kiến Quốc Sư hoặc Thiên Giám Đài, nhận ra sau lớp lễ nghi là cuộc mặc cả linh mạch ngầm.',
  },
  {
    id: 'shadow_guard',
    label: 'Ám vệ Trấn Ma Ti / Nội đình',
    defaultTitle: 'Huyền Y Bách Hộ · Trấn Ma Ti',
    summary:
      'Nắm giữ thanh đao vô hình của triều đình, chuyên điều tra ma tu ẩn náu, tham quan thông đồng yêu tộc và các bí án huyết tế trong kinh thành.',
    openingHook:
      'Đêm mưa nhận mật lệnh phá một vụ án linh mạch thất thoát liên quan trực tiếp tới quyền thần trong triều.',
  },
  {
    id: 'rogue_cultivator',
    label: 'Tán tu ứng chiếu cầu quan',
    defaultTitle: 'Chính Cửu Phẩm · Tu Sĩ Cung Phụng',
    summary:
      'Tán tu lăn lộn hồng trần không tông môn chống lưng, nay chọn đầu quân cho triều đình để mượn bổng lộc linh thạch, tàng kinh các và nhân đạo khí vận trợ tu.',
    openingHook:
      'Vừa vượt qua kỳ sát hạch chiêu hiền của Thiên Giám Đài, cầm lệnh bài đồng bước vào chốn quan trường sâu như biển.',
  },
];

export const IMMORTAL_COURT_SPIRIT_ROOTS: string[] = [
  'Thiên Linh Căn (Đơn Linh Căn · Kim)',
  'Thiên Linh Căn (Đơn Linh Căn · Hỏa)',
  'Thiên Linh Căn (Đơn Linh Căn · Thủy)',
  'Thiên Linh Căn (Đơn Linh Căn · Mộc)',
  'Thiên Linh Căn (Đơn Linh Căn · Thổ)',
  'Biến Dị Lôi Linh Căn',
  'Biến Dị Băng Linh Căn',
  'Biến Dị Phong Linh Căn',
  'Biến Dị Kiếm Linh Căn',
  'Biến Dị Quang / Ám Linh Căn',
  'Song Linh Căn (Chân Linh Căn · Thượng Phẩm)',
  'Tam Linh Căn (Chân Linh Căn · Trung Phẩm)',
  'Ngũ Hành Tạp Linh Căn (Ẩn Tàng Huyền Cơ)',
  'Hỗn Độn Linh Căn (Vạn Cổ Hiếm Gặp)',
];

export const IMMORTAL_COURT_DAO_BODIES: string[] = [
  'Phàm Thai Sơ Tỉnh (Chưa thức tỉnh dị thể)',
  'Chân Long Đạo Cốt (Cộng hưởng Long Mạch & Khí Vận)',
  'Hoàng Đạo Long Mạch Thể (Nhân đạo khí vận gia trì)',
  'Tiên Thiên Đạo Thể (Thân hòa thiên địa đại đạo)',
  'Hoang Cổ Thánh Thể (Khí huyết thông thiên, phá cấm chế)',
  'Hỗn Độn Thể (Bao dung vạn pháp, nghịch thiên khó đo lường)',
  'Trọng Đồng (Nhìn thấu hư vọng, khí vận và phá sơ hở công pháp)',
  'Chí Tôn Cốt (Bẩm sinh thần thông trấn áp đồng giai)',
  'Kiếm Tâm Thông Minh Thể (Đạo tâm trong sáng, ngộ kiếm cực nhanh)',
  'Lôi Linh Chi Thể (Thiên kiếp thân hòa, khắc chế tà ma)',
  'Cửu Âm Tuyệt Mạch (Hung hiểm cực độ, nghịch chuyển thành chí bảo)',
];

export interface ImmortalCourtRealmOption {
  label: string;
  lifespan: string;
  note: string;
}

export const IMMORTAL_COURT_STARTING_REALMS: ImmortalCourtRealmOption[] = [
  {
    label: 'Phàm Nhân (Sơ Dẫn Linh Khí)',
    lifespan: '18 / 90 năm',
    note: 'Chưa chính thức nhập đạo, lấy trí tuệ quyền mưu và cơ duyên mở đường tu tiên.',
  },
  {
    label: 'Luyện Khí Tầng 3 (Sơ Kỳ)',
    lifespan: '19 / 120 năm',
    note: 'Mới bước vào ngưỡng cửa tu sĩ, đủ nhận quan hàm hạ phẩm hoặc học đồ Thiên Giám Đài.',
  },
  {
    label: 'Luyện Khí Tầng 7 (Hậu Kỳ)',
    lifespan: '21 / 130 năm',
    note: 'Tu vi vững vàng ở tầng cơ sở, có thể đảm nhiệm chức sự tại Trấn Ma Ti hoặc Lục Bộ.',
  },
  {
    label: 'Luyện Khí Đỉnh Phong (Tầng 12)',
    lifespan: '22 / 150 năm',
    note: 'Sắp bước qua ải Trúc Cơ, chỉ chờ Trúc Cơ Đan hoặc khí vận triều đình trợ lực.',
  },
  {
    label: 'Trúc Cơ Sơ Kỳ',
    lifespan: '24 / 220 năm',
    note: 'Chính thức thoát phàm, đủ tư cách giữ chức trung cấp, chỉ huy đội tu sĩ hoặc lĩnh tước vị.',
  },
  {
    label: 'Trúc Cơ Hậu Kỳ',
    lifespan: '28 / 250 năm',
    note: 'Cao thủ trụ cột của một nha môn hoặc châu phủ, tiếng nói có trọng lượng trước triều đình.',
  },
  {
    label: 'Kim Đan Sơ Kỳ',
    lifespan: '36 / 500 năm',
    note: 'Nhất phương chân nhân, có thể phong hầu bái tướng, chưởng ấn một ti hoặc trấn giữ trọng châu.',
  },
  {
    label: 'Nguyên Anh Sơ Kỳ',
    lifespan: '58 / 1.000 năm',
    note: 'Cự đầu triều đường hoặc Quốc Sư hậu bị, đủ sức đối thoại ngang hàng với chưởng môn đại phái.',
  },
  {
    label: 'Hóa Thần Sơ Kỳ',
    lifespan: '120 / 2.500 năm',
    note: 'Trụ cột trấn quốc của Hoàng Triều / Tiên Triều, động một niệm có thể khuấy đảo phong vân một vực.',
  },
];

export interface ImmortalCourtQuickConfig {
  dynastyTierId: ImmortalCourtDynastyTierId;
  dynastyName: string;
  originPresetId: string;
  customOrigin: string;
  officialTitle: string;
  spiritRootPreset: string;
  customSpiritRoot: string;
  daoBodyPreset: string;
  customDaoBody: string;
  startingRealm: string;
}

export const DEFAULT_IMMORTAL_COURT_QUICK_CONFIG: ImmortalCourtQuickConfig = {
  dynastyTierId: 'hoang_trieu',
  dynastyName: 'Đại Thương Hoàng Triều',
  originPresetId: 'disfavored_prince',
  customOrigin: '',
  officialTitle: 'Lục Hoàng Tử (Thất sủng, chờ cơ hội lập công)',
  spiritRootPreset: 'Song Linh Căn (Chân Linh Căn · Thượng Phẩm)',
  customSpiritRoot: '',
  daoBodyPreset: 'Chân Long Đạo Cốt (Cộng hưởng Long Mạch & Khí Vận)',
  customDaoBody: '',
  startingRealm: 'Luyện Khí Tầng 7 (Hậu Kỳ)',
};

export function resolveImmortalCourtDynastyTier(
  tierId?: ImmortalCourtDynastyTierId | string,
): ImmortalCourtDynastyTierOption {
  return (
    IMMORTAL_COURT_DYNASTY_TIERS.find((item) => item.id === tierId) ||
    IMMORTAL_COURT_DYNASTY_TIERS[1]
  );
}

export function resolveImmortalCourtOrigin(
  cfg: ImmortalCourtQuickConfig,
): { label: string; defaultTitle: string; openingHook: string } {
  const custom = cfg.customOrigin.trim();
  const preset =
    IMMORTAL_COURT_ORIGINS.find((o) => o.id === cfg.originPresetId) ||
    IMMORTAL_COURT_ORIGINS[0];
  if (custom) {
    return {
      label: custom,
      defaultTitle: cfg.officialTitle.trim() || custom,
      openingHook: `Mang thân phận ${custom} bước vào vòng xoáy quyền mưu và tu đạo tại kinh thành.`,
    };
  }
  return {
    label: preset.label,
    defaultTitle: cfg.officialTitle.trim() || preset.defaultTitle,
    openingHook: preset.openingHook,
  };
}

export function resolveImmortalCourtSpiritRoot(
  cfg: ImmortalCourtQuickConfig,
): string {
  return (
    cfg.customSpiritRoot.trim() ||
    cfg.spiritRootPreset.trim() ||
    IMMORTAL_COURT_SPIRIT_ROOTS[10]
  );
}

export function resolveImmortalCourtDaoBody(
  cfg: ImmortalCourtQuickConfig,
): string {
  return (
    cfg.customDaoBody.trim() ||
    cfg.daoBodyPreset.trim() ||
    IMMORTAL_COURT_DAO_BODIES[0]
  );
}

export function resolveImmortalCourtRealmMeta(
  realmLabel?: string,
): ImmortalCourtRealmOption {
  const clean = (realmLabel || '').trim();
  const matched = IMMORTAL_COURT_STARTING_REALMS.find(
    (item) => item.label === clean,
  );
  if (matched) return matched;
  return {
    label: clean || 'Luyện Khí Tầng 7 (Hậu Kỳ)',
    lifespan: '21 / 150 năm',
    note: 'Cảnh giới khởi điểm theo thiết lập riêng của người chơi.',
  };
}

export function buildImmortalCourtWorldName(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  const dynasty = cfg.dynastyName.trim() || tier.defaultDynastyName;
  const hasTierInName = /vương\s*triều|hoàng\s*triều|tiên\s*triều|đế\s*triều|thánh\s*triều/i.test(
    dynasty,
  );
  return hasTierInName
    ? `${dynasty} — Triều Đình Tu Tiên`
    : `${dynasty} (${tier.label}) — Triều Đình Tu Tiên`;
}

export function buildImmortalCourtWorldSetting(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  const dynasty = cfg.dynastyName.trim() || tier.defaultDynastyName;
  return `${dynasty} thuộc cấp bậc ${tier.label}, đóng đô tại ${tier.capitalName} (${tier.guardianRealm}). Toàn quốc vận hành theo chế độ Vận Triều Tu Tiên: lấy Long Mạch (${tier.dragonVeinGrade}) và Nhân Đạo Khí Vận làm gốc, Hộ Quốc Đại Trận che chở kinh thành. Trong triều thiết lập đầy đủ Bách Quan, Nội Các, Quốc Sư, Trấn Ma Ti, Thiên Giám Đài và các Quân Đoàn Tu Sĩ; ngoài triều là chư đại Tông Môn, Cổ Thế Gia và ngoại địch biên cảnh luôn giằng co lợi ích về linh mạch, đan dược và đạo thống.`;
}

export function buildImmortalCourtWorldRules(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  return [
    `1. Cấp bậc quốc độ hiện tại là ${tier.label} (thang tiến hóa: Vương Triều → Hoàng Triều → Tiên Triều → Đế Triều / Thánh Triều). Mọi chính sách, chiến thắng, tụ long mạch hoặc biến cố triều chính đều phản ánh trực tiếp vào Khí Vận Quốc Gia, Long Mạch và độ ổn định Hộ Quốc Đại Trận.`,
    '2. Cảnh giới tu tiên tuân thủ nghiêm ngặt Cửu Đại Cảnh Giới (Phàm Nhân → Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần → Luyện Hư → Hợp Thể → Đại Thừa → Độ Kiếp → Tiên Giới) kèm Thọ Nguyên, Linh Căn và Đạo Cốt / Thể Chất thực tế.',
    '3. Quan vị triều đình gắn với bổng lộc linh thạch và khí vận gia trì, nhưng cũng đi kèm quy củ lễ pháp, giám sát của Trấn Ma Ti / Thiên Giám Đài và mâu thuẫn phe phái trong Bách Quan, Nội Các, Tông Môn & Thế Gia.',
    '4. ƯU TIÊN TUYỆT ĐỐI LOREBOOK NGƯỜI CHƠI NẠP VÀO: Nếu người chơi có tải thêm Lorebook riêng (nhân vật, triều đại, tông môn, mỹ nhân, công pháp...), phải bám sát 100% danh sách và thiết lập đó. Tuyệt đối KHÔNG spam tên NPC rập khuôn hay bịa đặt nhân vật phá vỡ Lorebook đã nạp.',
    '5. KHÔNG KHÍ HOÀNG THẤT TU TIÊN (KHÁC CUNG ĐẤU PHÀM NHÂN): Hoàng tộc tu tiên coi trọng đại đạo, cảnh giới, tư chất, khí vận Long Mạch, tài nguyên tu luyện (linh thạch, đan dược, bí cảnh), quân công và liên minh Tông môn; KHÔNG sa đà vào đấu đá cung đấu vặt vãnh, hạ độc hay hãm hại tầm thường. Cạnh tranh ngầm về danh ngạch bí cảnh/tài nguyên vẫn phải giữ thể diện hoàng tộc và trật tự tiền triều.',
    '6. Giữ văn phong cổ phong quyền mưu chín chắn, có chiều sâu nhân quả và lợi ích chính trị – tu đạo; tránh kịch bản đấu đá nông cạn hoặc đột phá cảnh giới vô lý.',
    '7. LIÊN LẠC & THÔNG BÁO CHUẨN CỔ PHONG: Tuyệt đối KHÔNG dùng thuật ngữ hay khung hiện đại (WeChat, SMS, điện thoại, Weibo, SYSTEM, Tin nhắn). Khi có cảnh truyền tin cá nhân/bằng hữu/tông môn thì dùng Ngọc Giản Truyền Tin hoặc Truyền Âm Phù; thư mật hoàng thất/đại thần dùng Mật Hàm / Thư Tín niêm ấn; sắc lệnh, công bố chính thức hoặc tin trọng đại triều đường dùng Thánh Chỉ / Tấu Chương / Thiên Cơ Bảng; ghi chép riêng dùng Mật Lục.',
  ].join('\n');
}

export function buildImmortalCourtAtmosphere(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  return `Cổ phong uy nghiêm, tiên khí hòa lẫn long khí triều đường — ${tier.toneHint}`;
}

export function buildImmortalCourtMcRole(
  cfg: ImmortalCourtQuickConfig,
): string {
  const origin = resolveImmortalCourtOrigin(cfg);
  return origin.defaultTitle;
}

export function buildImmortalCourtMcDescription(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  const origin = resolveImmortalCourtOrigin(cfg);
  const spiritRoot = resolveImmortalCourtSpiritRoot(cfg);
  const daoBody = resolveImmortalCourtDaoBody(cfg);
  const realm = resolveImmortalCourtRealmMeta(cfg.startingRealm);
  return [
    `Quốc độ: ${cfg.dynastyName.trim() || tier.defaultDynastyName} (${tier.label})`,
    `Xuất thân: ${origin.label}`,
    `Quan hàm: ${origin.defaultTitle}`,
    `Cảnh giới: ${realm.label}`,
    `Linh căn: ${spiritRoot}`,
    `Đạo cốt: ${daoBody}`,
    `Thọ nguyên: ${realm.lifespan}`,
  ].join(' · ');
}

export function buildImmortalCourtMcBackstory(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  const dynasty = cfg.dynastyName.trim() || tier.defaultDynastyName;
  const origin = resolveImmortalCourtOrigin(cfg);
  const spiritRoot = resolveImmortalCourtSpiritRoot(cfg);
  const daoBody = resolveImmortalCourtDaoBody(cfg);
  const realm = resolveImmortalCourtRealmMeta(cfg.startingRealm);
  return [
    `Quốc độ: ${dynasty} (${tier.label})`,
    `Xuất thân: ${origin.label}`,
    `Quan hàm: ${origin.defaultTitle}`,
    `Cảnh giới: ${realm.label}`,
    `Linh căn: ${spiritRoot}`,
    `Đạo cốt: ${daoBody}`,
    `Thọ nguyên: ${realm.lifespan}`,
    `Tình cảnh mở màn: ${origin.openingHook}`,
  ].join('\n');
}

export function buildImmortalCourtOpeningScenario(
  cfg: ImmortalCourtQuickConfig,
): string {
  const tier = resolveImmortalCourtDynastyTier(cfg.dynastyTierId);
  const dynasty = cfg.dynastyName.trim() || tier.defaultDynastyName;
  const origin = resolveImmortalCourtOrigin(cfg);
  const spiritRoot = resolveImmortalCourtSpiritRoot(cfg);
  const daoBody = resolveImmortalCourtDaoBody(cfg);
  const realm = resolveImmortalCourtRealmMeta(cfg.startingRealm);
  const isRoyalOrigin =
    cfg.originPresetId === 'disfavored_prince' ||
    cfg.originPresetId === 'duke_heir' ||
    /hoàng\s*tử|thái\s*tử|thế\s*tử|công\s*chúa|quận\s*chúa|hoàng\s*thất|hoàng\s*tộc|vương\s*phủ/i.test(
      `${origin.label} ${origin.defaultTitle}`,
    );

  const royalToneLine = isRoyalOrigin
    ? ' Trong hoàng tộc tu tiên trọng đại đạo, cảnh giới, tư chất và khí vận Long Mạch, các bậc tôn trưởng hậu cung cùng chư vị hoàng huynh, công chúa và thân vương đều giữ thể diện hoàng tộc và trật tự tiền triều — cạnh tranh ngầm chủ yếu xoay quanh tài nguyên tu luyện, danh ngạch bí cảnh, quân công và liên minh Tông môn chứ không sa đà vào cung đấu vặt vãnh tầm thường.'
    : '';

  return `Giờ Mão sáng sớm tại ${tier.capitalName}, kinh đô của ${dynasty} (${tier.label}). Tiếng chuông triều hội ngân dài xuyên qua màn sương linh khí, phía trên hoàng thành mơ hồ hiện ra hư ảnh Long Mạch và ánh kim của Hộ Quốc Đại Trận. Mang xuất thân ${origin.label}, hiện giữ thân phận ${origin.defaultTitle} với tu vi ${realm.label} (${spiritRoot} · ${daoBody}), bạn vừa đón nhận biến cố đầu tiên: ${origin.openingHook}${royalToneLine} Trước mắt là triều đường sóng ngầm cuộn chảy giữa Bách Quan, Nội Các, Trấn Ma Ti, Thiên Giám Đài và các đại Tông Môn đang dò xét động tĩnh của bạn.`;
}

export function isDefaultImmortalCourtOpeningText(
  text: string,
  prevCfg: ImmortalCourtQuickConfig,
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (trimmed === buildImmortalCourtOpeningScenario(prevCfg).trim()) {
    return true;
  }
  return (
    trimmed.includes('Tiếng chuông triều hội ngân dài xuyên qua màn sương linh khí') &&
    trimmed.includes('Hộ Quốc Đại Trận')
  );
}

const DUPLICATE_TU_TIEN_BUILTIN_IDS: ReadonlySet<string> = new Set([
  `${TU_TIEN_BUILTIN_ID_PREFIX}0`, // Trùng Cửu Đại Cảnh Giới Phàm Giới (đã có trong mục Triều Đình Tu Tiên)
  `${TU_TIEN_BUILTIN_ID_PREFIX}2`, // Trùng Linh Căn & Đặc Thù Thể Chất (đã có trong mục Triều Đình Tu Tiên)
]);

function normalizeLoreTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function getMergedTuTienEntriesForImmortalCourt(
  courtEntries: ReadonlyArray<RawImmortalCourtLoreEntry>,
  now: number,
): WorldLorebookEntry[] {
  const courtTitles = new Set(
    courtEntries.map((item) => normalizeLoreTitle(item.name)),
  );
  const seenTitles = new Set<string>(courtTitles);

  return getTuTienBuiltInLorebookEntries()
    .filter((entry) => {
      if (DUPLICATE_TU_TIEN_BUILTIN_IDS.has(entry.id)) return false;
      const normTitle = normalizeLoreTitle(entry.name);
      if (seenTitles.has(normTitle)) return false;
      seenTitles.add(normTitle);
      return true;
    })
    .map((entry) => {
      const suffix = entry.id.startsWith(TU_TIEN_BUILTIN_ID_PREFIX)
        ? entry.id.slice(TU_TIEN_BUILTIN_ID_PREFIX.length)
        : entry.id;
      return {
        ...entry,
        id: `${IMMORTAL_COURT_BUILTIN_PREFIX}tutien_${suffix}`,
        // Giữ nguyên cờ bật/tắt & chế độ Luôn kích hoạt / Theo từ khóa từ bộ Tu Tiên gốc
        enabled: entry.enabled,
        constant: entry.constant,
        // Xếp ngay sau 8 mục lõi Triều Đình Tu Tiên theo đúng thứ tự gốc
        order: Math.max(1, Math.min(80, (entry.order ?? 50) - 20)),
        updatedAt: now,
      };
    });
}

const DEFAULT_COURT_RAW_ENTRIES = buildRawImmortalCourtEntries();
const DEFAULT_COURT_RAW_COUNT = DEFAULT_COURT_RAW_ENTRIES.length;
const DEFAULT_MERGED_TUTIEN_COUNT = getMergedTuTienEntriesForImmortalCourt(
  DEFAULT_COURT_RAW_ENTRIES,
  0,
).length;

export const IMMORTAL_COURT_BUILTIN_LOREBOOK_META = {
  title: 'Từ Điển Vận Triều & Triều Đình Tu Tiên (Đã gộp Tu Tiên / Huyền Huyễn)',
  courtEntryCount: DEFAULT_COURT_RAW_COUNT,
  mergedTuTienEntryCount: DEFAULT_MERGED_TUTIEN_COUNT,
  entryCount: DEFAULT_COURT_RAW_COUNT + DEFAULT_MERGED_TUTIEN_COUNT,
  summary:
    `Gồm ${DEFAULT_COURT_RAW_COUNT} mục lõi Triều Đình Tu Tiên (Vương/Hoàng/Tiên/Đế Triều, Khí Vận, Long Mạch, Hộ Quốc Đại Trận, Triều Chế, Hoàng Thất Tu Tiên, Linh Căn – Đạo Cốt, Quyền Mưu) kết hợp ${DEFAULT_MERGED_TUTIEN_COUNT} mục Lorebook Tu Tiên / Huyền Huyễn (Tiên Giới, Dị Hỏa, Đan Dược, Pháp Bảo, Tu Chân Bách Nghệ, Bí Cảnh, Yêu Thú, Thiên Kiếp, Tông Môn, Thiên Cơ Bảng...).`,
};

interface RawImmortalCourtLoreEntry {
  slug: string;
  name: string;
  keywords: string[];
  constant: boolean;
  order: number;
  content: string;
}

function buildRawImmortalCourtEntries(
  cfg?: ImmortalCourtQuickConfig,
): RawImmortalCourtLoreEntry[] {
  const activeCfg = cfg || DEFAULT_IMMORTAL_COURT_QUICK_CONFIG;
  const tier = resolveImmortalCourtDynastyTier(activeCfg.dynastyTierId);
  const dynasty = activeCfg.dynastyName.trim() || tier.defaultDynastyName;
  const origin = resolveImmortalCourtOrigin(activeCfg);
  const spiritRoot = resolveImmortalCourtSpiritRoot(activeCfg);
  const daoBody = resolveImmortalCourtDaoBody(activeCfg);
  const realm = resolveImmortalCourtRealmMeta(activeCfg.startingRealm);

  return [
    {
      slug: 'dynasty_hierarchy',
      name: '[Triều Đình Tu Tiên] Phân Cấp Quốc Độ: Vương Triều → Hoàng Triều → Tiên Triều → Đế Triều',
      keywords: [
        'vương triều',
        'hoàng triều',
        'tiên triều',
        'đế triều',
        'thánh triều',
        'tấn thăng',
        'quốc độ',
        'vận triều',
      ],
      constant: true,
      order: 100,
      content: [
        '### PHÂN CẤP QUỐC ĐỘ VẬN TRIỀU TU TIÊN',
        `Bối cảnh khởi điểm hiện tại: **${dynasty}** · Cấp bậc **${tier.label}** (${tier.capitalName} · ${tier.guardianRealm}).`,
        '1. **Vương Triều (Nhất Giai Quốc Độ)**: Thống nhất một phương cương thổ (vài chục quận thành), có cường giả Kim Đan – Nguyên Anh tọa trấn, sở hữu Phàm Giai / sơ thành Long Mạch. Quan hệ với đại tông môn còn ngang hàng hoặc phải nhượng bộ.',
        '2. **Hoàng Triều (Nhị Giai Quốc Độ)**: Làm chủ cả một đại châu hoặc nhiều vùng linh mạch lớn, có Hóa Thần – Luyện Hư trấn quốc, Địa Giai Kim Long Mạch và Cửu Đỉnh / Hộ Quốc Đại Trận hoàn chỉnh. Có quyền sắc phong Hộ Quốc Tông Môn, thu thuế linh thạch và mở khoa cử tu sĩ.',
        '3. **Tiên Triều (Tam Giai Quốc Độ)**: Khí vận ngưng tụ thành Tiên Đạo Kim Long, có Hợp Thể – Đại Thừa thậm chí Chân Tiên ẩn thế tọa trấn, Thiên Giai Long Mạch quán thông tiên thành phù không. Đa số tông môn cổ xưa đều phải thần phục hoặc kết minh bình đẳng.',
        '4. **Đế Triều / Thánh Triều (Đỉnh Giai Quốc Độ)**: Hiệu lệnh chư vực vạn tông, cường giả Độ Kiếp – Tiên Vương / Đại Đế tọa trấn Tổ Long Mạch, Hộ Quốc Đại Trận đủ sức ngăn cản đại kiếp thiên địa. Một đạo đế chỉ có thể lập pháp tắc cho cả một phương giới vực.',
        '- **Điều kiện tấn thăng quốc độ**: Phải hội tụ đủ 4 trụ cột — (1) Mở rộng cương thổ & dân tâm quy phụ, (2) Nuôi dưỡng hoặc dung hợp Long Mạch bậc cao hơn, (3) Có cường giả trấn quốc & trụ cột Bách Quan đủ cảnh giới, (4) Cử hành Đại Lễ Tế Thiên dựng đài phong thiện và vượt qua thiên địa khảo nghiệm (hoặc sự ngăn cản của đối địch).',
      ].join('\n'),
    },
    {
      slug: 'national_luck_dragon_vein',
      name: '[Triều Đình Tu Tiên] Khí Vận Quốc Gia, Long Mạch & Hộ Quốc Đại Trận',
      keywords: [
        'khí vận',
        'long mạch',
        'hộ quốc đại trận',
        'nhân đạo',
        'long khí',
        'tế thiên',
        'quốc vận',
      ],
      constant: true,
      order: 98,
      content: [
        '### CƠ CHẾ KHÍ VẬN QUỐC GIA · LONG MẠCH · HỘ QUỐC ĐẠI TRẬN',
        '- **Nhân Đạo Khí Vận**: Sinh ra từ dân tâm an ổn, quốc khố sung túc, chính lệnh minh bạch, biên cương vững mạnh và bách quan liêm chính. Khí vận càng dày, tốc độ tu luyện của hoàng thất và quan viên có sắc phong càng được gia trì, giảm tỷ lệ tâm ma khi độ kiếp.',
        '- **Long Mạch (Tứ Giai: Phàm → Địa → Thiên → Tiên / Tổ Long Mạch)**: Huyết mạch địa lý tụ linh khí cho toàn triều đại. Long Mạch hưng thịnh giúp linh điền bội thu, xuất hiện thiên tài địa bảo và nâng uy lực Hộ Quốc Đại Trận; Long Mạch bị tổn thương hoặc bị ma tu hút trộm sẽ khiến thiên tai nổi lên, quốc vận suy sụp.',
        '- **Hộ Quốc Đại Trận**: Lấy Hoàng Thành và Cửu Đỉnh / Trấn Quốc Ngọc Tỷ làm trận nhãn, liên kết mạch địa linh toàn quốc. Khi bật toàn lực có thể cản cường giả vượt cấp công thành, áp chế tà ma ngoại đạo và khóa không gian chống ám sát.',
        '- **Phản phệ Khí Vận**: Nếu hôn quân vô đạo, thuế má bóc lột, tham quan hoành hành, bại trận mất đất hay tàn sát vô cớ, Nhân Đạo Khí Vận sẽ đứt gãy, Long Khí hóa sát khí phản phệ chính người chấp chưởng.',
      ].join('\n'),
    },
    {
      slug: 'imperial_bureaucracy',
      name: '[Triều Đình Tu Tiên] Triều Chế: Bách Quan, Nội Các, Quốc Sư, Trấn Ma Ti, Thiên Giám Đài & Quân Đoàn Tu Sĩ',
      keywords: [
        'bách quan',
        'nội các',
        'quốc sư',
        'trấn ma ti',
        'thiên giám đài',
        'khâm thiên giám',
        'quân đoàn',
        'quan hàm',
        'lục bộ',
        'tước vị',
      ],
      constant: true,
      order: 95,
      content: [
        '### CƠ CẤU TRIỀU CHẾ & PHÂN QUYỀN TU TIÊN',
        '- **Bách Quan & Lục Bộ (Lại – Hộ – Lễ – Binh – Hình – Công)**: Điều hành tuyển chọn quan viên tu sĩ, quản lý linh thạch quốc khố, nghi lễ tế thiên, điều động quân vụ, xét xử hình án tu sĩ và luyện chế pháp khí công trình quốc gia.',
        '- **Nội Các**: Tập hợp Thủ Phụ và các Đại Học Sĩ (thường là lão thần mưu lược sâu xa hoặc đại tu sĩ), nắm quyền phác thảo thánh chỉ, cân bằng quyền lực giữa hoàng quyền, tông thất và các thế gia.',
        '- **Quốc Sư Phủ**: Vị trí đặc thù đứng trên bách quan thông thường, thường do đại năng tu đạo hoặc kỳ nhân thông hiểu khí vận đảm nhiệm; phụ trách bảo hộ hoàng tộc, cố vấn đại kế tu chân và ngoại giao với chư đại tông môn.',
        '- **Trấn Ma Ti**: Cơ quan chấp pháp – tình báo thiết huyết trực thuộc hoàng quyền, chuyên truy sát ma tu, điều tra yêu họa, giám sát quan lại cấu kết ngoại đạo và phá giải bí án huyết tế.',
        '- **Thiên Giám Đài (Khâm Thiên Giám)**: Nơi các trận pháp sư, thiên cơ sư và linh mạch sư ngày đêm quan sát tinh tượng, đo lường Khí Vận Quốc Gia, bảo dưỡng Long Mạch và Hộ Quốc Đại Trận, đồng thời tổ chức khảo hạch Linh Căn toàn quốc.',
        '- **Quân Đoàn Tu Sĩ**: Các quân đoàn tinh nhuệ (Huyền Giáp Quân, Hộ Quốc Tiên Quân, Thần Cơ Chiến Chu Doanh...) dùng hợp kích chiến trận tụ quân sát khí, cho phép trăm ngàn tu sĩ Luyện Khí – Trúc Cơ hợp lực đối kháng cường giả Kim Đan – Nguyên Anh trở lên.',
        '- **Quan Vị Sắc Phong**: Quan viên chính phẩm nhận quan ấn kết nối quốc vận — vừa có bổng lộc linh thạch/đan dược định kỳ, vừa nhận khí vận hộ thể; nhưng nếu thất chức hoặc mưu phản sẽ bị tước ấn phản phệ.',
      ].join('\n'),
    },
    {
      slug: 'court_vs_sects',
      name: '[Triều Đình Tu Tiên] Quan Hệ Triều Đình, Tông Môn & Thế Gia',
      keywords: [
        'tông môn',
        'thế gia',
        'tiên môn',
        'cống nạp',
        'linh mạch',
        'phường thị',
        'hộ quốc tông môn',
      ],
      constant: false,
      order: 90,
      content: [
        '### CỤC DIỆN TRIỀU ĐÌNH · TÔNG MÔN · THẾ GIA',
        '- **Triều Đình vs Tông Môn**: Tông môn nắm truyền thừa công pháp cổ xưa và nhiều cao thủ ẩn thế, nhưng cần phàm nhân giới của triều đình để tuyển đệ tử có linh căn, khai thác linh khoáng và vận hành phường thị. Triều đình muốn thu phục tông môn bằng sắc phong "Hộ Quốc Tông Môn", chia sẻ khí vận và đánh thuế linh mạch, tạo nên thế vừa hợp tác vừa kìm kẹp.',
        '- **Thế Gia Môn Phiệt**: Các gia tộc tu tiên – huân quý nhiều đời nắm rễ sâu trong Lục Bộ, quân đội và thương hội. Họ liên hôn với hoàng thất hoặc gửi con cháu vào tông môn lớn, luôn đặt lợi ích gia tộc lên trên hết.',
        '- **Ranh giới ngầm**: Cao thủ tông môn không tùy tiện tàn sát phàm nhân hay công kích hoàng thành vì sợ bị Nhân Đạo Khí Vận phản phệ và Hộ Quốc Đại Trận khóa chặt; ngược lại, triều đình cũng không vô cớ diệt tông khi chưa đủ thực lực trấn áp dư đảng.',
      ].join('\n'),
    },
    {
      slug: 'cultivation_realms',
      name: '[Triều Đình Tu Tiên] Cửu Đại Cảnh Giới Tu Tiên & Thọ Nguyên',
      keywords: [
        'cảnh giới',
        'luyện khí',
        'trúc cơ',
        'kim đan',
        'nguyên anh',
        'hóa thần',
        'luyện hư',
        'hợp thể',
        'đại thừa',
        'độ kiếp',
        'thọ nguyên',
      ],
      constant: true,
      order: 88,
      content: [
        '### CỬU ĐẠI CẢNH GIỚI PHÀM GIỚI & THỌ NGUYÊN (CHUẨN TU TIÊN)',
        '1. **Phàm Nhân**: Thọ 60–100 năm. Chưa dẫn khí nhập thể hoặc mới cảm ứng linh khí.',
        '2. **Luyện Khí (Tầng 1–13 / Sơ – Trung – Hậu – Đỉnh Phong)**: Thọ 100–150 năm. Tầng lớp tu sĩ cơ sở, tiểu quan, học đồ, binh sĩ quân đoàn.',
        '3. **Trúc Cơ (Sơ – Trung – Hậu – Viên Mãn)**: Thọ 200–250 năm. Đúc đạo cơ, ngự khí phi hành; giữ chức trung cấp triều đình, thống lĩnh vệ quân hoặc nội môn tinh anh.',
        '4. **Kim Đan (Sơ – Trung – Hậu – Viên Mãn)**: Thọ 500 năm. Ngưng tụ Kim Đan (Nhất–Cửu phẩm); phong hầu bái tướng, chưởng ấn nha môn trọng yếu hoặc trưởng lão đại phái.',
        '5. **Nguyên Anh**: Thọ 1.000 năm. Phá đan thành anh, thần thức bao phủ trăm dặm; trụ cột Vương Triều, trọng thần Nội Các hoặc chưởng môn đại tông.',
        '6. **Hóa Thần**: Thọ 2.000–3.000 năm. Nguyên thần hòa thiên địa pháp tắc; cường giả trấn quốc cấp Hoàng Triều, Quốc Sư.',
        '7. **Luyện Hư**: Thọ 5.000 năm. Điều khiển không gian chi lực, tọa trấn đại châu hoặc thánh địa cổ xưa.',
        '8. **Hợp Thể**: Thọ 10.000 năm. Thân thần hợp nhất, đại năng trụ cột của Tiên Triều.',
        '9. **Đại Thừa → Độ Kiếp Phi Thăng**: Thọ 20.000–50.000+ năm. Cực đỉnh phàm giới, vượt Cửu Trọng Thiên Kiếp phi thăng Tiên Giới (Bán Tiên → Chân Tiên → Huyền Tiên → Kim Tiên → Thái Ất → Đại La → Tiên Vương → Tiên Đế).',
      ].join('\n'),
    },
    {
      slug: 'spirit_roots_dao_bodies',
      name: '[Triều Đình Tu Tiên] Hệ Thống Linh Căn & Đạo Cốt / Thể Chất',
      keywords: [
        'linh căn',
        'đạo cốt',
        'thể chất',
        'ngũ hành',
        'dị linh căn',
        'hỗn độn',
        'thánh thể',
        'chân long',
        'trọng đồng',
        'chí tôn cốt',
        'công pháp',
        'thần thông',
      ],
      constant: true,
      order: 86,
      content: [
        '### HỆ THỐNG LINH CĂN, ĐẠO CỐT / THỂ CHẤT & PHẨM CẤP CÔNG PHÁP',
        '- **Phân bậc Linh Căn**:',
        '  • *Ngũ Linh Căn / Tạp Linh Căn*: Ngũ hành đủ cả nhưng phân tán, hấp thu linh khí chậm, cần đan dược, khí vận hoặc cơ duyên nghịch thiên mới tiến xa.',
        '  • *Tứ / Tam / Song Linh Căn (Chân Linh Căn)*: Phẩm chất ổn định đến thượng phẩm, trụ cột tuyển chọn của triều đình và tông môn.',
        '  • *Đơn Linh Căn (Thiên Linh Căn — Kim/Mộc/Thủy/Hỏa/Thổ)*: Thuần nhất cực cao, tu luyện nhanh gấp nhiều lần, kết đan thuận lợi, dễ được hoàng thất hoặc đại tông tranh giành.',
        '  • *Biến Dị Linh Căn (Lôi, Băng, Phong, Kiếm, Quang, Ám)*: Dị biến từ ngũ hành, chiến lực vượt cấp nổi bật, đặc biệt thích hợp Trấn Ma Ti hoặc chiến trận.',
        '  • *Hỗn Độn Linh Căn*: Vạn cổ hiếm gặp, dung nạp vạn hệ công pháp, cần tài nguyên khổng lồ nhưng hậu kình vô song.',
        '- **Đạo Cốt & Đặc Thù Thể Chất tiêu biểu**:',
        '  • *Chân Long Đạo Cốt / Hoàng Đạo Long Mạch Thể*: Cộng hưởng tự nhiên với Long Mạch và Nhân Đạo Khí Vận, cực hợp con đường Vận Triều.',
        '  • *Tiên Thiên Đạo Thể / Hỗn Độn Thể / Hoang Cổ Thánh Thể*: Thể chất đỉnh cấp thiên địa, ngộ tính và khí huyết vượt xa đồng giai, dễ bị cổ thế lực dòm ngó nếu lộ quá sớm.',
        '  • *Trọng Đồng / Chí Tôn Cốt / Kiếm Tâm Thông Minh Thể / Lôi Linh Chi Thể / Cửu Âm Tuyệt Mạch*: Mỗi thể chất có ưu thế và ẩn họa riêng, cần tu luyện đúng pháp môn mới khai phóng hết tiềm năng.',
        '- **Phẩm cấp Công pháp & Thần thông**: Phàm cấp → Hoàng cấp → Huyền cấp → Địa cấp → Thiên cấp → Tiên cấp → Vô Thượng Tiên Kinh / Đế Kinh.',
      ].join('\n'),
    },
    {
      slug: 'mc_starting_profile',
      name: '[Triều Đình Tu Tiên] Hồ Sơ Khởi Điểm Nhân Vật Chính & Đồng Bộ MVU',
      keywords: [
        'nhân vật chính',
        'xuất thân',
        'quan hàm',
        'mở màn',
        'hồ sơ',
      ],
      constant: true,
      order: 84,
      content: [
        '### HỒ SƠ KHỞI ĐIỂM ĐÃ CHỌN (BẮT BUỘC ĐỒNG BỘ VÀO MVU)',
        `- Quốc độ / Triều đại: ${dynasty} (${tier.label})`,
        `- Xuất thân: ${origin.label}`,
        `- Quan hàm / Tước vị khởi đầu: ${origin.defaultTitle}`,
        `- Cảnh giới hiện tại: ${realm.label} (Thọ nguyên: ${realm.lifespan})`,
        `- Linh Căn: ${spiritRoot}`,
        `- Đạo Cốt / Thể Chất: ${daoBody}`,
        '- Khi cập nhật thẻ `<mvu_state>` cuối lượt, giữ nhất quán các thông số trên và chỉ thay đổi khi có diễn biến đột phá, thăng quan, nhận thưởng khí vận hoặc biến cố thực sự trong truyện.',
      ].join('\n'),
    },
    {
      slug: 'royal_family_cultivation_ethos',
      name: '[Triều Đình Tu Tiên] Không Khí Hoàng Thất Tu Tiên (Khác Cung Đấu Phàm Nhân)',
      keywords: [
        'hoàng thất',
        'hoàng tộc',
        'hậu cung',
        'hoàng hậu',
        'quý phi',
        'thái phi',
        'công chúa',
        'hoàng tử',
        'thái tử',
        'phụ hoàng',
        'đế quân',
        'thân vương',
        'hoàng thúc',
        'tông thất',
      ],
      constant: true,
      order: 83,
      content: [
        '### KHÔNG KHÍ HOÀNG THẤT TU TIÊN (KHÁC BIỆT HOÀN TOÀN VỚI CUNG ĐẤU PHÀM NHÂN)',
        '- **Tuyệt đối không cung đấu vặt vãnh**: Trong Vương Triều / Hoàng Triều / Tiên Triều / Đế Triều tu tiên, các thành viên hoàng thất đều là tu sĩ có đạo tâm và thọ nguyên dài lâu — **KHÔNG** sa đà vào hạ độc trà rượu, ghen tuông tầm thường, gài bẫy hậu viện hay đấu đá vặt vãnh kiểu cung đình phàm nhân.',
        '- **Giá trị cốt lõi của Hoàng tộc Tu Tiên**: Mọi đánh giá và phân bổ địa vị đều xoay quanh **đại đạo, cảnh giới tu vi, tư chất (Linh Căn / Đạo Cốt), khí vận Long Mạch, tài nguyên tu luyện (linh thạch, đan dược, danh ngạch bí cảnh), quân công biên ải và liên minh Tông Môn**.',
        '- **Cạnh tranh giữ thể diện & trật tự tiền triều**: Giữa các hoàng tử, công chúa và chi mạch phi tần vẫn có cạnh tranh ngầm về danh ngạch bí cảnh, linh đan thượng phẩm, quyền điều hành quân vụ/quốc khố hay sự hậu thuẫn của thế gia – tông môn, nhưng luôn giữ lễ pháp, thể diện hoàng tộc và đặt đại cục quốc vận lên hàng đầu.',
        '- **Cấu trúc tôn ti Hoàng thất chuẩn**:',
        '  • *Phụ Hoàng / Đế Quân*: Cường giả đỉnh cấp trấn giữ Long Mạch và Hộ Quốc Đại Trận, ít xuất hiện; nhìn nhận con cái bằng thực lực, tu vi và khí vận thực tế.',
        '  • *Hoàng Hậu*: Mẫu nghi đoan trang, chưởng quản lục cung cùng kho linh đan – bổng lộc hoàng thất; hành sự công minh, trọng đại cục.',
        '  • *Quý Phi / Thái Phi*: Bậc phi tần có tu vi cao và hậu thuẫn sâu rộng từ Cổ Thế Gia hoặc đại Tông Môn.',
        '  • *Thái Tử & Chư Hoàng Tử*: Mỗi người theo đuổi một lộ tuyến riêng biệt — tu luyện đạo thống, nắm quân đoàn biên cương, quản lý quốc khố linh thạch hoặc ngoại giao tông môn.',
        '  • *Chư Công Chúa*: Có người là thiên tài Kiếm Đạo / Đan Đạo một lòng cầu đạo, có người ôn hòa khéo léo làm cầu nối liên minh giữa hoàng thất với Tiên Môn.',
        '  • *Thân Vương / Hoàng Thúc*: Lão bối tông thất trấn giữ biên ải hoặc hiệp trợ vận hành Hộ Quốc Đại Trận, trọng trung nghĩa và quốc vận.',
      ].join('\n'),
    },
    {
      slug: 'political_drama_and_user_lorebook_priority',
      name: '[Triều Đình Tu Tiên] Quy Tắc Quyền Mưu Chính Kịch & Ưu Tiên Lorebook Người Chơi',
      keywords: [
        'quyền mưu',
        'chính kịch',
        'lorebook',
        'nhân vật',
        'phe phái',
        'âm mưu',
      ],
      constant: true,
      order: 82,
      content: [
        '### QUY TẮC QUYỀN MƯU TU TIÊN & ƯU TIÊN LOREBOOK NGƯỜI CHƠI',
        '1. **Ưu tiên tuyệt đối Lorebook người chơi nạp vào**: Mọi mục Lorebook do người chơi tự nhập (nhân vật, hoàng đế, hoàng hậu, phi tần, quyền thần, tông môn, thế lực, lịch sử, bí bảo...) có độ ưu tiên CAO NHẤT. Phải gọi đúng tên, tính cách, quan hệ và vị trí của họ.',
        '2. **Cấm spam tên NPC rập khuôn**: Không tự nhét các cái tên khuôn mẫu công nghiệp hay nhân vật lệch tông. Khi cần tạo thêm quan viên/tu sĩ phụ chưa có trong Lorebook người chơi, đặt tên cổ phong tinh tế, tự nhiên và gắn với chức vụ rõ ràng.',
        '3. **Quyền mưu có chiều sâu & nhân quả**: Mọi phe phái (Hoàng quyền, Nội Các, Quốc Sư, Trấn Ma Ti, Thế Gia, Tông Môn) đều hành động theo lợi ích dài hạn, thể diện và thực lực thật sự. Không biến quan thần hay hoàng tử thành kẻ phản diện nông cạn chỉ biết gây sự vô cớ.',
        '4. **Cân bằng Tu Tiên & Triều Chính**: Quyền lực triều đường mang lại linh thạch, đan dược, công pháp và khí vận; ngược lại, tu vi bản thân là gốc rễ để giữ vững quyền vị khi biến loạn xảy ra.',
      ].join('\n'),
    },
    {
      slug: 'ancient_imperial_correspondence_and_edicts',
      name: '[Triều Đình Tu Tiên] Quy Tắc Liên Lạc, Mật Hàm & Thông Báo Cổ Phong',
      keywords: [
        'ngọc giản',
        'truyền âm phù',
        'mật hàm',
        'thư tín',
        'thánh chỉ',
        'tấu chương',
        'thiên cơ bảng',
        'mật lục',
        'truyền tin',
        'thông báo',
      ],
      constant: true,
      order: 81,
      content: [
        '### QUY TẮC LIÊN LẠC, THƯ TÍN & THÔNG BÁO CHUẨN CỔ PHONG (CẤM NHÃN HIỆN ĐẠI)',
        '- **Tuyệt đối tránh từ ngữ/khung hiện đại**: Trong chế độ Triều Đình Tu Tiên, KHÔNG viết các cụm hay giao diện hiện đại như *WeChat, QQ, SMS, điện thoại, tin nhắn app, Weibo, Hot Search, SYSTEM, Thông báo hệ thống*.',
        '- **Liên lạc cá nhân, bằng hữu, sư môn, đồng liêu**: Sử dụng **Ngọc Giản Truyền Tin** (truyền văn tự/thần thức có thể lưu trữ, khắc ấn linh lực) hoặc **Truyền Âm Phù** (phù lục đốt hoặc kích hoạt bằng linh khí để truyền lời cấp tốc vượt ngàn dặm).',
        '- **Liên lạc Hoàng thất, Vương phủ, đại thần Nội Các, Trấn Ma Ti**: Sử dụng **Mật Hàm / Thư Tín** đóng sáp ấn hoàng tộc, ấn quan nha môn hoặc phong cấm linh phù chống mở trộm; ghi chép mật sự gọi là **Mật Lục**.',
        '- **Thông báo chính thức, sắc lệnh & tin trọng đại thiên hạ**: Sử dụng **Thánh Chỉ** (chiếu thư hoàng đế sắc phong, điều động, ban thưởng), **Tấu Chương** (sớ tấu bách quan dâng lên Kim Loan Điện) hoặc **Thiên Cơ Bảng** (yết bảng Thiên Giám Đài / Thiên Cơ Các công bố biến động khí vận, danh sách thiên kiêu, chiến báo biên cương).',
      ].join('\n'),
    },
  ];
}

export function getImmortalCourtBuiltInLorebookEntries(
  cfg?: ImmortalCourtQuickConfig,
): WorldLorebookEntry[] {
  const now = Date.now();
  const rawCourtEntries = buildRawImmortalCourtEntries(cfg);
  const courtEntries: WorldLorebookEntry[] = rawCourtEntries.map((item) => ({
    id: `${IMMORTAL_COURT_BUILTIN_PREFIX}${item.slug}`,
    name: item.name,
    keywords: item.keywords,
    content: item.content,
    enabled: true,
    constant: item.constant,
    order: item.order,
    updatedAt: now,
  }));
  const mergedTuTienEntries = getMergedTuTienEntriesForImmortalCourt(
    rawCourtEntries,
    now,
  );
  return [...courtEntries, ...mergedTuTienEntries];
}

export function stripImmortalCourtBuiltInLorebook(
  entries: WorldLorebookEntry[],
): WorldLorebookEntry[] {
  return entries.filter(
    (entry) => !entry.id.startsWith(IMMORTAL_COURT_BUILTIN_PREFIX),
  );
}

export function mergeWithImmortalCourtBuiltInLorebook(
  existing: WorldLorebookEntry[],
  cfg?: ImmortalCourtQuickConfig,
): WorldLorebookEntry[] {
  const userEntries = stripImmortalCourtBuiltInLorebook(existing);
  const builtIn = getImmortalCourtBuiltInLorebookEntries(cfg);
  return [...builtIn, ...userEntries];
}
