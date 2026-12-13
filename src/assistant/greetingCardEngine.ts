// src/assistant/greetingCardEngine.ts
// Mộc Ngôn Hương — Personalized Bilingual Gift-Card Greeting Suggestion Engine

import {
  RecipientCategory,
  OccasionCategory,
  CardSuggestionItem,
} from './types';
import { TeaEmotion, GiftDraft } from '../types';
import {
  EN_RECIPIENT_DISPLAY_NAMES,
  EN_OCCASION_DISPLAY_NAMES,
  EN_TEMPLATES,
} from './englishNlp';
import type { SupportedLocale } from '../lib/locale';

export interface CardGenerationInput {
  recipientCategory?: RecipientCategory;
  recipientRaw?: string;
  occasionCategory?: OccasionCategory;
  occasionRaw?: string;
  emotion?: TeaEmotion;
  variantIndex?: number;
}

export const VI_RECIPIENT_DISPLAY_NAMES: Record<RecipientCategory, string> = {
  mother: 'Mẹ',
  father: 'Bố',
  parents: 'Bố Mẹ',
  grandparents: 'Ông Bà',
  teacher: 'Thầy Cô',
  partner: 'Người thương',
  friend: 'Bạn thân',
  business: 'Quý đối tác',
  self: 'Bản thân',
  general: 'Người thân thương',
};

export const VI_OCCASION_DISPLAY_NAMES: Record<OccasionCategory, string> = {
  tet: 'dịp Tết & Năm mới',
  teachers_day: 'ngày Nhà giáo 20/11',
  women_day: 'ngày Phụ nữ',
  birthday: 'dịp sinh nhật',
  vu_lan: 'mùa Vu Lan',
  gratitude: 'lời cảm ơn & tri ân',
  corporate: 'dịp sự kiện doanh nghiệp',
  family_visit: 'dịp thăm gia đình',
  general: '',
};

interface TemplateBundle {
  warm: string[];
  formal: string[];
  short: string[];
  recommendedEmotion: TeaEmotion;
  intentionId: 'peace' | 'love' | 'thanks' | 'memory';
}

const TEMPLATES: Record<RecipientCategory, TemplateBundle> = {
  mother: {
    warm: [
      'Con gửi mẹ chén trà thơm dịu, mong mẹ mỗi ngày luôn bình an, thư thái và thật nhiều sức khỏe bên gia đình mình.',
      'Mẹ ơi, những ngày bận rộn mẹ nhớ nghỉ tay uống ngụm trà ấm nhé. Con mong mẹ luôn khỏe mạnh và an yên.',
    ],
    formal: [
      'Kính chúc Mẹ luôn dồi dào sức khỏe, an khang và an nhiên. Con xin gửi chút hương trà thanh sạch thay cho ngàn lời biết ơn.',
      'Kính gửi Mẹ kính yêu! Nguyện chúc Mẹ thân tâm thường an lạc, một đời an lành bên con cháu.',
    ],
    short: [
      'Gửi Mẹ chén trà sớm, mong Mẹ một đời an vui và thật nhiều sức khỏe.',
      'Một tách trà thơm, ngàn lời yêu thương gửi tới Mẹ kính yêu.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
  father: {
    warm: [
      'Con gửi bố hộp trà thơm mộc mạc, chúc bố những phút giây thư thả bên ấm trà và luôn dồi dào sức khỏe.',
      'Bố ơi, chúc bố luôn mạnh khỏe, vững chãi và an vui. Mong tách trà sớm mang lại cho bố sự tĩnh tại.',
    ],
    formal: [
      'Kính chúc Bố luôn mạnh khỏe, an nhiên và trường thọ. Xin gửi trọn lòng tri ân và kính trọng tới Bố.',
      'Kính tặng Bố món quà mộc mạc từ búp trà La Bằng, chúc Bố vạn sự như ý, sức khỏe dồi dào.',
    ],
    short: [
      'Kính chúc Bố luôn dồi dào sức khỏe, tâm an và mọi sự thuận hòa.',
      'Tách trà ấm gửi Bố, thay cho lời chúc an khang và trường thọ.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
  parents: {
    warm: [
      'Con gửi bố mẹ chén trà ấm, chúc bố mẹ mỗi ngày đều bình an, thư thả và vui vầy cùng con cháu.',
      'Mong tách trà sớm mang đến cho bố mẹ sự thanh thản, chúc bố mẹ một đời khỏe mạnh và an nhiên.',
    ],
    formal: [
      'Kính chúc Cha Mẹ phúc như đông hải, thọ tỷ nam sơn, luôn an khang thịnh vượng và vạn sự bình an.',
      'Kính dâng Cha Mẹ chén trà thơm thanh sạch thay lời tri ân công đức sinh thành dưỡng dục.',
    ],
    short: [
      'Kính chúc Bố Mẹ luôn mạnh khỏe, an nhiên và ngập tràn niềm vui.',
      'Chút hương trà thơm mộc mạc, gửi trọn tấm lòng thơm thảo đến Bố Mẹ.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
  grandparents: {
    warm: [
      'Cháu kính chúc ông bà luôn khỏe mạnh, an vui, mỗi sớm mai đều có ấm trà thơm để thưởng thức thảnh thơi.',
      'Gửi ông bà hương trà bưởi thanh tao, mong ông bà trường thọ và an lạc bên cháu con.',
    ],
    formal: [
      'Kính chúc Ông Bà trường thọ vô biên, phúc lộc song toàn, thân tâm luôn an lạc và thư thái.',
      'Kính dâng Ông Bà búp trà thơm La Bằng, chúc Ông Bà bách niên giai lão, gia đạo bình an.',
    ],
    short: [
      'Kính chúc Ông Bà sống vui, sống khỏe và luôn an lạc mỗi ngày.',
      'Chén trà kính Ông Bà, chúc Ông Bà trường thọ và an khang.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
  teacher: {
    warm: [
      'Em xin gửi tặng Thầy Cô tách trà thơm dịu mát, cảm ơn Thầy Cô đã luôn tận tâm dìu dắt và bao dung chúng em.',
      'Chúc Thầy Cô luôn dồi dào sức khỏe, giữ mãi ngọn lửa nhiệt huyết và có những giây phút an yên bên ấm trà ngon.',
    ],
    formal: [
      'Kính chúc Thầy Cô luôn dồi dào sức khỏe, hạnh phúc và thành công trên con đường trồng người cao quý.',
      'Xin gửi trọn lòng tri ân sâu sắc đến Thầy Cô qua hương trà thanh sạch của đất trời La Bằng.',
    ],
    short: [
      'Tri ân Thầy Cô — người đã tận tâm soi sáng tri thức cho chúng em.',
      'Kính chúc Thầy Cô luôn an vui, dồi dào sức khỏe và hạnh phúc.',
    ],
    recommendedEmotion: 'CAM',
    intentionId: 'thanks',
  },
  partner: {
    warm: [
      'Gửi em một chút dịu dàng, mong những ngày bận rộn em luôn thấy bình yên mỗi khi thưởng thức tách trà này.',
      'Cảm ơn vì đã luôn ở bên anh. Mong mỗi ngày của chúng mình đều êm đềm và ấm áp như hương hoa nhài.',
    ],
    formal: [
      'Chúc người thương luôn an vui, hạnh phúc và vạn sự như ý trên mọi nẻo đường.',
      'Món quà nhỏ gửi người đồng hành trân quý, cảm ơn vì những thấu hiểu và sẻ chia.',
    ],
    short: [
      'Gửi người tôi thương một chút hương thơm dịu dàng mỗi sớm mai.',
      'Bình yên bên ấm trà, yêu thương gửi trọn nơi người.',
    ],
    recommendedEmotion: 'THUONG',
    intentionId: 'love',
  },
  friend: {
    warm: [
      'Gửi bạn chút hương thơm mộc mạc của búp trà quê, mong bạn luôn vững vàng, an nhiên và gặp nhiều may mắn.',
      'Lâu ngày chưa gặp, gửi bạn hộp trà nhâm nhi lúc làm việc nhé. Chúc bạn luôn vui vẻ và thuận buồm xuôi gió!',
    ],
    formal: [
      'Chúc bạn luôn dồi dào năng lượng, vạn sự hanh thông và gặt hái nhiều thành công rực rỡ.',
      'Món quà thanh nhã gửi người bạn trân quý, chúc cho tình bạn của chúng ta luôn bền chặt.',
    ],
    short: [
      'Chúc bạn luôn an vui, công việc thuận lợi và tâm hồn luôn tươi trẻ.',
      'Chút hương trà thơm gửi người bạn đồng hành tri kỷ!',
    ],
    recommendedEmotion: 'NHO',
    intentionId: 'memory',
  },
  business: {
    warm: [
      'Kính gửi Quý đối tác, chúc mối quan hệ hợp tác của chúng ta luôn bền chặt, thịnh vượng và tốt đẹp.',
      'Xin gửi tặng Quý đối tác món quà trà thanh sạch, kính chúc Quý công ty ngày càng phát triển vững mạnh.',
    ],
    formal: [
      'Kính chúc Quý khách hàng / Đối tác sức khỏe dồi dào, vạn sự hanh thông, công việc kinh doanh đại cát đại lợi.',
      'Trân trọng gửi tặng Quý vị thức trà thượng hạng La Bằng thay cho lời tri ân sự tin tưởng và đồng hành.',
    ],
    short: [
      'Kính chúc Quý đối tác phát tài phát lộc, hợp tác thành công mỹ mãn.',
      'Trân trọng cảm ơn sự đồng hành quý báu của Quý khách hàng.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'thanks',
  },
  self: {
    warm: [
      'Dành cho chính mình một khoảng lặng dịu dàng sau những lo toan, chúc bản thân luôn an yên và yêu đời.',
      'Thả trôi muộn phiền theo làn khói trà, thương mình hơn một chút mỗi ngày.',
    ],
    formal: [
      'Tự thưởng cho bản thân chén trà tĩnh tại, giữ tâm hồn an nhiên trước mọi xô bồ.',
      'Chăm sóc thân tâm bằng búp trà sạch truyền thống La Bằng.',
    ],
    short: [
      'Chậm lại một nhịp, lắng nghe chính mình cùng chén trà thơm.',
      'Một tách trà an yên dành tặng bản thân hôm nay.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
  general: {
    warm: [
      'Gửi bạn chút hương trà thơm ngát, mong mỗi ngày trôi qua đều là những ngày an lành, tràn đầy yêu thương.',
      'Chúc người một đời an nhiên, lòng luôn phẳng lặng và bình an trước những biến thiên của cuộc sống.',
    ],
    formal: [
      'Kính chúc Quý vị luôn dồi dào sức khỏe, an khang thịnh vượng và vạn sự như ý.',
      'Xin gửi món quà thanh sạch của đất trời La Bằng thay cho lời chúc tốt đẹp nhất.',
    ],
    short: [
      'Chúc bạn luôn an vui, tĩnh tại và ngập tràn niềm hạnh phúc.',
      'Trao hương, gửi lời thương — chúc một đời an lành.',
    ],
    recommendedEmotion: 'AN',
    intentionId: 'peace',
  },
};

interface ViAddressing {
  self: string;
  target: string;
  respectPrefix: string;
}

const VI_ADDRESSING: Record<RecipientCategory, ViAddressing> = {
  mother: { self: 'Con', target: 'Mẹ', respectPrefix: 'con kính chúc Mẹ' },
  father: { self: 'Con', target: 'Bố', respectPrefix: 'con kính chúc Bố' },
  parents: { self: 'Con', target: 'Bố Mẹ', respectPrefix: 'con kính chúc Bố Mẹ' },
  grandparents: { self: 'Cháu', target: 'Ông Bà', respectPrefix: 'cháu kính chúc Ông Bà' },
  teacher: { self: 'Em', target: 'Thầy Cô', respectPrefix: 'em kính chúc Thầy Cô' },
  partner: { self: 'Mình', target: 'người thương', respectPrefix: 'chúc người thương' },
  friend: { self: 'Mình', target: 'bạn', respectPrefix: 'chúc bạn' },
  business: { self: 'Chúng tôi', target: 'Quý đối tác', respectPrefix: 'kính chúc Quý đối tác' },
  self: { self: 'Mình', target: 'bản thân', respectPrefix: 'chúc bản thân' },
  general: { self: 'Mình', target: 'bạn', respectPrefix: 'kính chúc bạn' },
};

interface EnAddressing {
  hasSpecific: boolean;
  name: string;
  dear: string;
}

const EN_ADDRESSING: Record<RecipientCategory, EnAddressing> = {
  mother: { hasSpecific: true, name: 'Mom', dear: 'Dear Mom' },
  father: { hasSpecific: true, name: 'Dad', dear: 'Dear Dad' },
  parents: { hasSpecific: true, name: 'Mom & Dad', dear: 'Dear Mom & Dad' },
  grandparents: { hasSpecific: true, name: 'Grandma & Grandpa', dear: 'Dear Grandma & Grandpa' },
  teacher: { hasSpecific: true, name: 'Teacher', dear: 'Dear Teacher' },
  partner: { hasSpecific: true, name: 'my love', dear: 'My dearest' },
  friend: { hasSpecific: true, name: 'my dear friend', dear: 'Dear friend' },
  business: { hasSpecific: true, name: 'Valued Partner', dear: 'Dear Partner' },
  self: { hasSpecific: true, name: 'myself', dear: 'Note to self' },
  general: { hasSpecific: false, name: 'you', dear: 'Warmest wishes' },
};

function buildViOccasionTemplates(
  occasion: Exclude<OccasionCategory, 'general'>,
  recipient: RecipientCategory
): TemplateBundle {
  const addr = VI_ADDRESSING[recipient] || VI_ADDRESSING.general;
  const targetCap = addr.target.charAt(0).toUpperCase() + addr.target.slice(1);
  const forSpecific = recipient !== 'general';

  switch (occasion) {
    case 'birthday':
      return {
        warm: [
          `Chúc mừng sinh nhật ${addr.target}! ${addr.self} gửi ${addr.target} chén trà hoa thơm dịu, mong tuổi mới luôn thật nhiều sức khỏe, bình an và rạng rỡ niềm vui.`,
          `Sinh nhật thật ấm áp nhé ${addr.target}! Mong mỗi tách trà La Bằng đều mang đến cho ${addr.target} những sớm mai thư thái và tuổi mới tràn đầy yêu thương.`,
        ],
        formal: [
          `Nhân dịp sinh nhật ${forSpecific ? addr.target : 'ý nghĩa này'}, ${addr.respectPrefix} một tuổi mới dồi dào sức khỏe, thân tâm an lạc và vạn sự hanh thông tốt đẹp.`,
          `Kính mừng sinh nhật ${forSpecific ? targetCap : 'Quý vị'}! Xin gửi chút hương trà thanh sạch đất trời La Bằng thay cho lời chúc an khang và viên mãn.`,
        ],
        short: [
          `Chúc mừng sinh nhật ${addr.target}! Chúc tuổi mới thật khỏe mạnh, an nhiên và ngập tràn niềm vui.`,
          `Chút hương trà thơm mừng sinh nhật ${addr.target} — mong một năm mới thật dịu êm và rạng rỡ.`,
        ],
        recommendedEmotion: recipient === 'partner' ? 'THUONG' : 'AN',
        intentionId: recipient === 'partner' ? 'love' : 'peace',
      };

    case 'gratitude':
      return {
        warm: [
          `${addr.self} gửi tặng ${addr.target} chén trà hoa thơm dịu thay cho lời cảm ơn chân thành nhất vì sự quan tâm, sẻ chia và đồng hành quý báu suốt thời gian qua.`,
          `Cảm ơn ${addr.target} thật nhiều! Mong tách trà ấm thanh tao này thay ${addr.self.toLowerCase()} gửi trọn lòng biết ơn và lời chúc bình an tới ${addr.target}.`,
        ],
        formal: [
          `Trân trọng gửi tặng ${addr.target} thức trà hoa thủ công La Bằng thay cho lời cảm ơn sâu sắc và lòng tri ân chân thành nhất.`,
          `Xin gửi trọn tấm lòng biết ơn tới ${addr.target} qua hương trà thanh sạch — ${addr.respectPrefix} luôn dồi dào sức khỏe và an yên.`,
        ],
        short: [
          `Một tách trà thơm gửi ${addr.target}, thay cho ngàn lời cảm ơn chân thành và trân quý.`,
          `Cảm ơn ${addr.target} thật nhiều — chúc ${addr.target} luôn an vui và khỏe mạnh.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'tet':
      return {
        warm: [
          `Chúc mừng năm mới ${addr.target}! ${addr.self} gửi ấm trà xuân thơm ngát, mong năm mới mang đến thật nhiều sức khỏe, bình an và tiếng cười sum vầy.`,
          `Xuân về, ${addr.self.toLowerCase()} gửi ${addr.target} chút hương trà La Bằng đầu mùa — chúc một năm mới thuận hòa, đủ đầy và thật nhiều niềm vui.`,
        ],
        formal: [
          `Nhân dịp Xuân mới, ${addr.respectPrefix} an khang thịnh vượng, vạn sự như ý, sức khỏe dồi dào và gia đạo luôn bình an.`,
          `Kính chúc ${forSpecific ? targetCap : 'Quý vị'} một năm mới phát tài phát lộc, phúc thọ viên mãn bên ấm trà xuân thanh sạch.`,
        ],
        short: [
          `Chúc mừng năm mới ${addr.target} — an khang, khỏe mạnh và vạn sự bình an!`,
          `Trao hương trà xuân gửi ${addr.target}, chúc năm mới rạng rỡ và viên mãn.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };

    case 'teachers_day':
      return {
        warm: [
          `Nhân ngày Nhà giáo Việt Nam 20/11, em gửi tặng Thầy Cô tách trà thơm dịu mát, cảm ơn Thầy Cô đã luôn tận tâm dìu dắt và truyền cảm hứng cho chúng em.`,
          `Chúc mừng ngày 20/11! Em kính chúc Thầy Cô luôn khỏe mạnh, giữ mãi nhiệt huyết và có thật nhiều phút giây thư thái bên ấm trà ngon.`,
        ],
        formal: [
          `Nhân ngày Nhà giáo 20/11, kính chúc Thầy Cô dồi dào sức khỏe, an vui và tiếp tục vững bước trên hành trình trồng người cao quý.`,
          `Kính dâng Thầy Cô búp trà thanh sạch La Bằng thay cho lòng tri ân sâu sắc nhân ngày 20/11.`,
        ],
        short: [
          `Chúc mừng 20/11! Tri ân Thầy Cô và kính chúc Thầy Cô luôn dồi dào sức khỏe, bình an.`,
          `Chén trà thơm kính dâng Thầy Cô ngày 20/11 — mãi biết ơn sự dìu dắt tận tâm.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'women_day':
      return {
        warm: [
          `Chúc mừng ngày Phụ nữ! ${addr.self} gửi ${addr.target} hương trà hoa dịu ngọt, mong ${addr.target} luôn rạng rỡ, bình an và được yêu thương mỗi ngày.`,
          `Gửi ${addr.target} một tách trà hoa thanh tao nhân ngày đặc biệt — mong những ngày bận rộn luôn hóa dịu êm và thật nhiều niềm vui.`,
        ],
        formal: [
          `Nhân ngày tôn vinh phái đẹp, ${addr.respectPrefix} luôn mạnh khỏe, thanh nhã, hạnh phúc và ngập tràn yêu thương.`,
          `Trân trọng gửi tặng ${addr.target} món quà trà hoa La Bằng thay cho lời chúc bình an và rạng rỡ mỗi ngày.`,
        ],
        short: [
          `Chúc ${addr.target} luôn rạng rỡ, an nhiên và ngập tràn yêu thương trong ngày đặc biệt này!`,
          `Hương trà hoa dịu dàng gửi tặng ${addr.target} — chúc luôn vui khỏe và hạnh phúc.`,
        ],
        recommendedEmotion: 'THUONG',
        intentionId: 'love',
      };

    case 'vu_lan':
      return {
        warm: [
          `Mùa Vu Lan về, ${addr.self.toLowerCase()} gửi ${addr.target} chén trà thơm ấm áp, mong ${addr.target} luôn khỏe mạnh, an yên và mãi bên gia đình mình.`,
          `Vu Lan báo hiếu, ${addr.self.toLowerCase()} chỉ mong ${addr.target} mỗi sớm mai đều thật bình an, thư thái và vui vầy bên con cháu.`,
        ],
        formal: [
          `Nhân mùa Vu Lan báo hiếu, ${addr.respectPrefix} thân tâm thường an lạc, dồi dào sức khỏe và trường thọ bình an.`,
          `Kính dâng ${addr.target} chén trà thanh sạch La Bằng thay cho tấm lòng hiếu thảo và biết ơn sâu sắc mùa Vu Lan.`,
        ],
        short: [
          `Mùa Vu Lan kính chúc ${addr.target} luôn mạnh khỏe, bình an và an lạc mỗi ngày.`,
          `Chén trà ấm mùa Vu Lan, gửi trọn lòng hiếu kính tới ${addr.target}.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };

    case 'corporate':
      return {
        warm: [
          `Kính gửi ${forSpecific ? addr.target : 'Quý đối tác'}, xin trao gửi hộp trà hoa thủ công La Bằng cùng lời chúc hợp tác bền chặt, thuận lợi và thịnh vượng.`,
          `Trân trọng gửi tới ${forSpecific ? addr.target : 'Quý công ty'} chút hương trà thanh nhã, chúc sự kiện thành công rực rỡ và phát triển vững mạnh.`,
        ],
        formal: [
          `Trân trọng gửi tặng ${forSpecific ? addr.target : 'Quý đối tác'} thức trà La Bằng thượng hạng thay cho lời tri ân đồng hành và lời chúc đại cát đại lợi.`,
          `Kính chúc ${forSpecific ? addr.target : 'Quý doanh nghiệp'} vạn sự hanh thông, đối tác gắn kết và gặt hái nhiều thành tựu mới.`,
        ],
        short: [
          `Trân trọng gửi ${forSpecific ? addr.target : 'Quý đối tác'} hộp trà thơm — chúc hợp tác thành công và thịnh vượng.`,
          `Kính chúc ${forSpecific ? addr.target : 'Quý vị'} phát triển bền vững và vạn sự thuận hòa.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'family_visit':
      return {
        warm: [
          `${addr.self} mang chút hương trà hoa La Bằng về thăm ${forSpecific ? addr.target : 'gia đình'}, chúc cả nhà luôn ấm êm, khỏe mạnh và nhiều tiếng cười bên ấm trà ngon.`,
          `Gửi ${forSpecific ? addr.target : 'gia đình'} hộp trà thơm mộc mạc trong ngày ghé thăm — mong mỗi buổi sum họp đều thật nhẹ nhàng và ấm áp.`,
        ],
        formal: [
          `Nhân dịp ghé thăm, kính gửi ${forSpecific ? addr.target : 'gia đình'} chút quà trà thanh sạch, kính chúc cả nhà luôn an khang và thuận hòa.`,
          `Trân trọng gửi tặng ${forSpecific ? addr.target : 'Quý gia đình'} thức trà hoa cổ truyền La Bằng cùng lời chúc sức khỏe và bình an.`,
        ],
        short: [
          `Chút trà thơm gửi ${forSpecific ? addr.target : 'gia đình'} nhân ngày ghé thăm — chúc cả nhà luôn an vui!`,
          `Trao ấm trà thơm, chúc ${forSpecific ? addr.target : 'gia đình'} thật nhiều sức khỏe và ấm êm.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };
  }
}

function buildEnOccasionTemplates(
  occasion: Exclude<OccasionCategory, 'general'>,
  recipient: RecipientCategory
): TemplateBundle {
  const addr = EN_ADDRESSING[recipient] || EN_ADDRESSING.general;
  const commaName = addr.hasSpecific ? `, ${addr.name}` : '';
  const forName = addr.hasSpecific ? ` for ${addr.name}` : '';
  const toName = addr.hasSpecific ? ` to ${addr.name}` : ' to you';
  const dearPrefix = addr.hasSpecific ? `${addr.dear}, ` : '';

  switch (occasion) {
    case 'birthday':
      return {
        warm: [
          `Happy birthday${commaName}! Sharing a fragrant cup of blossom tea—may your new year unfold with peaceful mornings, radiant health, and lasting joy.`,
          `Warmest birthday wishes${commaName}! May every cup of handcrafted floral tea bring calm pause, bright milestones, and gentle happiness all year round.`,
        ],
        formal: [
          `${addr.hasSpecific ? `Wishing ${addr.name}` : 'Wishing you'} a truly joyful birthday and a year ahead filled with enduring wellness, serenity, and meaningful moments.`,
          `On this special birthday, sending artisanal La Bằng blossom tea${toName} with heartfelt wishes for health, harmony, and fulfillment.`,
        ],
        short: [
          `Happy birthday${commaName}! Sharing fragrant blossom tea and wishes for a peaceful, radiant year ahead.`,
          `Warmest birthday wishes${commaName}—may every day ahead feel as calm and bright as a fresh cup of tea.`,
        ],
        recommendedEmotion: recipient === 'partner' ? 'THUONG' : 'AN',
        intentionId: recipient === 'partner' ? 'love' : 'peace',
      };

    case 'gratitude':
      return {
        warm: [
          `${dearPrefix}thank you from the bottom of my heart! Sharing a warm cup of blossom tea in sincere gratitude for your kindness, patience, and support.`,
          `${dearPrefix}words hardly feel enough—please enjoy this handcrafted floral tea as a small token of heartfelt thanks for everything you have done.`,
        ],
        formal: [
          `${dearPrefix}with deepest appreciation, please accept this artisanal La Bằng tea gift as a humble expression of gratitude for your thoughtful support.`,
          `${dearPrefix}heartfelt thanks for your generosity and guidance. Wishing you enduring wellness, serenity, and bright days ahead.`,
        ],
        short: [
          `${dearPrefix}a fragrant cup of tea to say thank you—truly grateful for all your kindness.`,
          `With sincere thanks${addr.hasSpecific ? `, ${addr.name}` : ''}—wishing you calm, joyful days ahead.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'tet':
      return {
        warm: [
          `Happy Lunar New Year${commaName}! Sharing fresh spring blossom tea with wishes for vibrant health, calm mornings, and joyful family gatherings.`,
          `${dearPrefix}may this New Year bloom gently like early-spring tea—bringing peace at heart, prosperity, and warm laughter all year long.`,
        ],
        formal: [
          `${addr.hasSpecific ? `Respectfully wishing ${addr.name}` : 'Respectfully wishing you'} a prosperous Lunar New Year filled with good health, harmony, and abundant blessings.`,
          `Celebrating the New Year with handcrafted La Bằng tea—wishing${addr.hasSpecific ? ` ${addr.name}` : ' you'} enduring wellness and graceful success.`,
        ],
        short: [
          `Happy Lunar New Year${commaName}—wishing you lasting peace, health, and prosperity!`,
          `Fragrant spring tea${forName}, carrying warmest wishes for a bright New Year.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };

    case 'teachers_day':
      return {
        warm: [
          `Happy Teachers' Day! Sending a fragrant cup of blossom tea with heartfelt gratitude for every patient lesson, kind word, and moment of guidance.`,
          `Dear Teacher, wishing you joyful moments over warm floral tea, vibrant health, and lasting inspiration on this Teachers' Day.`,
        ],
        formal: [
          `On Teachers' Day, respectfully wishing you enduring health, fulfillment, and continued inspiration on your noble teaching journey.`,
          `Presenting handcrafted La Bằng tea in deepest appreciation of your wisdom, patience, and dedication this Teachers' Day.`,
        ],
        short: [
          `Happy Teachers' Day! Grateful for your wisdom and guidance—wishing you calm joy.`,
          `A fragrant cup of tea for Teachers' Day—thank you for inspiring every step.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'women_day':
      return {
        warm: [
          `${dearPrefix}sharing sweet night-jasmine tea on this special day—wishing you radiant health, tender moments, and endless joy every single day.`,
          `${dearPrefix}may every busy day soften into calm fragrance—wishing you grace, peace at heart, and warmth on this celebration of you.`,
        ],
        formal: [
          `${addr.hasSpecific ? `Wishing ${addr.name}` : 'Wishing you'} enduring wellness, elegance, and deep happiness—may this artisan floral tea honor all that you give.`,
          `Presenting handcrafted La Bằng blossom tea${toName} with sincere admiration and warmest wishes for serenity and joy.`,
        ],
        short: [
          `Fragrant blossom tea${forName}—wishing you grace, wellness, and joyful days always.`,
          `${dearPrefix}celebrating you today with warm floral tea and heartfelt affection.`,
        ],
        recommendedEmotion: 'THUONG',
        intentionId: 'love',
      };

    case 'vu_lan':
      return {
        warm: [
          `${dearPrefix}this Vu Lan season, sharing a calm cup of blossom tea with deepest love—wishing you vibrant health and peaceful mornings always.`,
          `${dearPrefix}may this warm cup of artisan tea carry quiet filial gratitude and wishes for your lasting comfort and serenity.`,
        ],
        formal: [
          `On this Vu Lan season of filial gratitude, respectfully wishing${addr.hasSpecific ? ` ${addr.name}` : ' you'} enduring health, peace, and joyful longevity.`,
          `Presenting traditional La Bằng tea${toName} in heartfelt reverence and gratitude this Vu Lan season.`,
        ],
        short: [
          `Warm Vu Lan wishes${forName}—may every morning bring peace and radiant health.`,
          `A serene cup of blossom tea sent with deep filial love this Vu Lan.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };

    case 'corporate':
      return {
        warm: [
          `${addr.hasSpecific ? addr.dear : 'Dear Partner'}, presenting handcrafted La Bằng tea with warm wishes for a successful event and enduring partnership.`,
          `Sharing refined Vietnamese blossom tea${forName}—wishing your team continued growth, smooth milestones, and shared prosperity.`,
        ],
        formal: [
          `Respectfully gifting artisanal La Bằng floral tea in sincere appreciation of our collaboration—wishing your organization lasting prosperity.`,
          `With our highest regards, wishing${addr.hasSpecific ? ` ${addr.name}` : ' your team'} seamless success and fruitful partnerships ahead.`,
        ],
        short: [
          `Handcrafted tea with appreciation—wishing you a successful occasion and continued prosperity.`,
          `Thank you for your valued partnership—wishing your team every success ahead.`,
        ],
        recommendedEmotion: 'CAM',
        intentionId: 'thanks',
      };

    case 'family_visit':
      return {
        warm: [
          `Bringing a fragrant box of La Bằng blossom tea for our visit—wishing${addr.hasSpecific ? ` ${addr.name}` : ' your home'} warmth, good health, and joyful moments together.`,
          `So grateful to share a quiet pot of floral tea together—wishing${addr.hasSpecific ? ` ${addr.name}` : ' the whole family'} calm, happy days ahead.`,
        ],
        formal: [
          `With warmest regards on our visit, presenting traditional La Bằng tea with wishes for enduring health and household harmony.`,
          `Thank you for your warm hospitality—wishing${addr.hasSpecific ? ` ${addr.name}` : ' your family'} lasting peace, comfort, and good health.`,
        ],
        short: [
          `Fragrant artisan tea for a warm visit—wishing everyone health and joyful togetherness.`,
          `Sharing blossom tea and heartfelt wishes for a peaceful, happy home.`,
        ],
        recommendedEmotion: 'AN',
        intentionId: 'peace',
      };
  }
}

export function getRecipientDisplayName(
  recipient: RecipientCategory | undefined,
  locale: SupportedLocale = 'vi'
): string {
  const category = recipient || 'general';
  return locale === 'en'
    ? EN_RECIPIENT_DISPLAY_NAMES[category]
    : VI_RECIPIENT_DISPLAY_NAMES[category];
}

export function getOccasionDisplayName(
  occasion: OccasionCategory | undefined,
  locale: SupportedLocale = 'vi'
): string {
  if (!occasion || occasion === 'general') return '';
  return locale === 'en'
    ? EN_OCCASION_DISPLAY_NAMES[occasion]
    : VI_OCCASION_DISPLAY_NAMES[occasion];
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Generate 3 curated styles of greeting card messages (warm, formal, short), strictly <= 280 chars.
 * Always honors both recipient and occasion in the active UI locale with zero cross-language leakage.
 */
export function generateCardSuggestions(
  input: CardGenerationInput,
  locale: SupportedLocale = 'vi'
): {
  suggestions: CardSuggestionItem[];
  recommendedEmotion: TeaEmotion;
  intentionId: 'peace' | 'love' | 'thanks' | 'memory';
} {
  const category = input.recipientCategory || 'general';
  const occasion = input.occasionCategory && input.occasionCategory !== 'general'
    ? input.occasionCategory
    : undefined;
  const variantIndex = Math.max(0, input.variantIndex ?? 0);

  // Always derive recipient display name from canonical enum + active locale (never raw cross-language text)
  const recipientName = getRecipientDisplayName(category, locale);

  const templateSet: TemplateBundle = occasion
    ? locale === 'en'
      ? buildEnOccasionTemplates(occasion, category)
      : buildViOccasionTemplates(occasion, category)
    : (locale === 'en' ? EN_TEMPLATES : TEMPLATES)[category] ||
      (locale === 'en' ? EN_TEMPLATES.general : TEMPLATES.general);

  const emotion = input.emotion || templateSet.recommendedEmotion;
  const intention = templateSet.intentionId;

  const warmText = capitalizeFirst(templateSet.warm[variantIndex % templateSet.warm.length]).slice(0, 280);
  const formalText = capitalizeFirst(templateSet.formal[variantIndex % templateSet.formal.length]).slice(0, 280);
  const shortText = capitalizeFirst(templateSet.short[variantIndex % templateSet.short.length]).slice(0, 280);

  const suffix = `${category}-${occasion || 'general'}-${variantIndex}`;

  const suggestions: CardSuggestionItem[] = [
    {
      id: `warm-${suffix}`,
      style: 'warm',
      styleLabel: locale === 'en' ? 'Warm & Heartfelt' : 'Ấm áp & Gần gũi',
      recipient: recipientName,
      text: warmText,
      charCount: warmText.length,
      emotion,
      intention,
    },
    {
      id: `formal-${suffix}`,
      style: 'formal',
      styleLabel: locale === 'en' ? 'Formal & Gracious' : 'Trang trọng & Kính cẩn',
      recipient: recipientName,
      text: formalText,
      charCount: formalText.length,
      emotion,
      intention,
    },
    {
      id: `short-${suffix}`,
      style: 'short',
      styleLabel: locale === 'en' ? 'Brief & Sweet' : 'Ngắn gọn & Súc tích',
      recipient: recipientName,
      text: shortText,
      charCount: shortText.length,
      emotion,
      intention,
    },
  ];

  return {
    suggestions,
    recommendedEmotion: emotion,
    intentionId: intention,
  };
}

/**
 * Convert a card suggestion into a GiftDraft ready for GiftJourneyPage
 */
export function createDraftFromCardSuggestion(
  suggestion: CardSuggestionItem,
  emotion: TeaEmotion,
  productId = 'hop-qua-tam-y'
): GiftDraft {
  const intentionMap: Record<TeaEmotion, string> = {
    AN: 'peace',
    THUONG: 'love',
    CAM: 'thanks',
    NHO: 'memory',
  };

  return {
    intention: suggestion.intention || intentionMap[emotion] || 'peace',
    emotion: suggestion.emotion || emotion,
    productId,
    recipient: suggestion.recipient,
    message: suggestion.text,
    cardStyle: 'botanical',
  };
}
