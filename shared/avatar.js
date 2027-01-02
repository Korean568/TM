// 캐릭터 목록 (게임 화면에서는 Character. 코드의 SKINS와 look.skin은 이 목록과 번호를 뜻하고, 이미 저장된 값이 있어서 이름을 그대로 둠). 캐릭터를 더 만들려면 이 목록에 한 줄 추가하면 됩니다. 0번이 처음 들어온 사람이 입는 기본 캐릭터입니다.
// head: 피부, shirt: 상의, pants: 하의, shoes: 신발, long: 긴소매, hat / face / art: 모자, 표정, 가슴 그림 (public/js/character.js에서 그림)
// sleeve: 소매 색이 상의와 다를 때, ko: 한국어 이름 (한국어로 볼 때 나옴. 다른 언어는 구글 번역), title: 화면에 나오는 이름이 name과 다를 때 (사람 이름이라 번역하지 않음. John은 William의 형), cry: 빠른 돌진을 할 때 녹음한 목소리(public/sound/kid-dash.mp3)가 나옴, price: 코인 가격 (없으면 무료). 산 캐릭터는 name으로 기억하니 name은 바꾸지 말 것
// cuff: 소매 끝 색, months: 살 수 있는 달 (산 사람은 언제나 입음), rare: 운영자만 무료이고 봇은 입지 않음, only: 팔지 않고 정해진 계정만 입음, hood: 목 뒤로 넘긴 후드 색, hand: 손 색이 피부와 다를 때, claws: 가시 손가락, fists: 칼 대신 주먹을 씀 (세기와 거리는 칼과 같음), weapon: 칼 대신 드는 물건 (props.js, 세기와 거리는 칼과 같음), coat: 긴 가운 자락, sword: 등에 멘 칼집, tall: 늘어난 다리 길이 (보이는 것만 크고 맞는 범위는 같음), bones: 뼈만 있는 몸, kill: 전용 킬 모션 (kill.js의 KILLS)
// sky: 이 모습인 사람이 방에 있으면 모두의 하늘이 이 그림으로 바뀜 (public/img)
// grin: 화난 표정 대신 웃음
// stripes: 소매 아래쪽 줄 3개, patches: 헌병 완장과 태극기, far: 킬 모션에서 시체가 날아가는 거리, coin: 걸을 때 동전을 던짐, lefty: 왼 주먹을 씀, fistsOnly: 칼·톤파·가위도 모두 주먹으로 씀
// mine: 자기 사진을 올리는 캐릭터 (You), perk: 이 캐릭터만 좋은 점 (속도, 스태미나, 분신 뒤 투명 시간, 상대를 맞히는 범위가 몇 배인지)
const PSYCOP = { name: 'Psycop', title: 'William Psycop', ko: '윌리엄 사이콥', head: '#ecbf7d', shirt: '#70462a', sleeve: '#70462a', cuff: '#15161a', pants: '#1d1e24', shoes: '#0c0d10', long: true, hat: 'psycop', face: 'none', art: 'jacket' };
export const SKINS = [
  PSYCOP,
  { name: 'Gentleman', ko: '신사', price: 300, head: '#ffd9b8', shirt: '#252a38', pants: '#1b1f2b', shoes: '#0c0d12', long: true, hat: 'fedora', face: 'suspect', art: 'suit', kill: 'cane' },
  { name: 'Hoodie', ko: '후드티', price: 100, head: '#e0a878', shirt: '#6741d9', pants: '#343a46', shoes: '#f1f3f5', long: true, hat: 'brown', hood: '#5a38c4', face: 'flat', art: 'hoodie', kill: 'bat' },
  { name: 'Chef', ko: '요리사', price: 100, head: '#ffd9b8', shirt: '#f1f3f5', pants: '#495057', shoes: '#212529', long: true, hat: 'chef', face: 'grin', art: 'chef', kill: 'pan' },
  { name: 'Farmer', ko: '농부', price: 100, head: '#a5694a', shirt: '#c92a2a', pants: '#1c5d99', shoes: '#5c4033', long: true, hat: 'straw', face: 'smile', art: 'overalls', kill: 'fork' },
  { name: 'Winter', ko: '겨울', price: 200, months: [12, 1, 2], head: '#e0a878', shirt: '#1098ad', pants: '#5c4033', shoes: '#3b2a1d', long: true, hat: 'beanie', face: 'smile', art: 'sweater', kill: 'ice' },
  { ...PSYCOP, name: 'Cruel', title: 'John Psycop', ko: '존 사이콥', price: 1000, rare: true, hand: '#15161a', claws: true, kill: 'claws' },
  { name: 'Kid', ko: '키드', cry: true, rare: true, only: true, head: '#f1b793', shirt: '#8c8c90', pants: '#222226', shoes: '#141417', long: true, hat: 'sidecap', face: 'laugh', art: 'none', fists: true, kill: 'fists' },
  { name: 'Scientist', ko: '과학자', rare: true, only: true, head: '#f1c9a5', shirt: '#f4f6f8', pants: '#3d4450', shoes: '#22262e', long: true, coat: true, hat: 'scientist', face: 'scientist', art: 'labcoat', weapon: 'beaker', kill: 'potion' },
  { name: 'Ninja', ko: '닌자', rare: true, only: true, head: '#eac4a3', shirt: '#3a3a42', pants: '#222226', shoes: '#141417', long: true, hand: '#26262e', hat: 'ninja', face: 'ninja', art: 'ninja', sword: true, kill: 'choke' },
  { name: 'Tall', ko: '키다리', rare: true, only: true, tall: 1.1, head: '#f4efe6', shirt: '#4aa3df', pants: '#2b3a67', shoes: '#1d2747', long: true, hat: 'tall', face: 'smirk', art: 'tee', fists: true, kill: 'heart' },
  { name: 'Skeleton', ko: '스켈레톤', rare: true, only: true, bones: true, head: '#ece8da', shirt: '#ece8da', pants: '#ece8da', shoes: '#ece8da', hat: 'none', face: 'skull', art: 'none', weapon: 'bone', kill: 'skull' },
  { name: 'MP', title: 'MP', ko: '군사경찰', rare: true, only: true, head: '#e8b98f', shirt: '#1a2b27', pants: '#1a2b27', shoes: '#0e0e10', long: true, stripes: '#f2f2f2', patches: true, hat: 'mp', face: 'shades', art: 'mpdress', weapon: 'katana', kill: 'behead' },
  { name: 'ROK Batter', title: 'ROK Batter', ko: '한국 타자', price: 300, head: '#f1c9a5', shirt: '#f4f6fa', sleeve: '#16264f', cuff: '#c8242f', pants: '#f4f6fa', shoes: '#16264f', long: true, hat: 'ballcap', face: 'smile', art: 'korea', weapon: 'metalbat', far: 18, kill: 'homerun' },
  { name: 'Gamester', ko: '게임스터', price: 100, rare: true, head: '#ffd9b8', shirt: '#252a38', pants: '#1b1f2b', shoes: '#0c0d12', long: true, hat: 'fedorablack', face: 'smirk', art: 'suitblack', fists: true, coin: true, kill: 'coin' },
  { name: 'You', ko: '나', price: 1000, rare: true, mine: true, head: '#f1c9a5', shirt: '#8d97a5', pants: '#4a5160', shoes: '#2b2f3a', long: true, hat: 'none', face: 'smile', art: 'you', fists: true, fistsOnly: true, perk: { speed: 1.15, stamina: 1.6, clone: 1.5, reach: 1.35 }, kill: 'combo' },
];
// 캐릭터가 갈아입는 스킨. look.fit = 1부터 센 번호 (없으면 원래 옷). 적은 것만 원래 캐릭터와 다르고, 지갑에는 "캐릭터/스킨"으로 기억함. 뒤에만 추가할 것
// tail: 꼬리 색, pixels: 몸 둘레에 떠 있는 조각 (You가 역할 옷을 입어도 남음)
// fitKo: 스킨의 한국어 이름 (없으면 번역하지 않는 이름), glow: 가슴 그림이 스스로 빛남, 색 앞의 *도 빛나는 색, hoodIn: 후드 안쪽 색, bone: 뼈 무기의 색
const FITS = {
  Cruel: [{ fit: 'Werewolf', fitKo: '늑대인간', price: 300, head: '#8b93a3', hand: '#6d7585', shirt: '#4a3a2e', sleeve: '#8b93a3', cuff: '#6d7585', pants: '#2e3850', shoes: '#5b6372', hat: 'wolf', face: 'ninja', art: 'torn', tail: '#7c8494', kill: 'howl' }],
  Scientist: [{ fit: 'Plague Doctor', fitKo: '역병 의사', price: 200, head: '#1d1b22', hand: '#4a2f1f', shirt: '#211f28', pants: '#17161c', shoes: '#0e0d11', cuff: '#4a2f1f', hat: 'plague', face: 'none', art: 'plague', kill: 'balloon' }],
  Tall: [{ fit: 'Alien', fitKo: '외계인', price: 200, head: '#8fd66f', shirt: '#c6d0de', cuff: '*#6dff95', pants: '#aab6c8', shoes: '#66728a', hat: 'alien', face: 'alien', art: 'alien', kill: 'ufo' }],
  MP: [{ fit: 'Royal Guard', fitKo: '왕실 근위병', price: 200, head: '#f1c9a5', hand: '#f4f6fa', shirt: '#c3202b', cuff: '#16264f', stripes: '#f0c040', patches: false, pants: '#15171f', shoes: '#0a0a0d', hat: 'bearskin', face: 'flat', art: 'guard', kill: 'cannon' }],
  Gamester: [{ fit: 'Jester', fitKo: '어릿광대', price: 150, head: '#fbf3ea', hand: '#fbfbfd', shirt: '#7a2fc4', sleeve: '#f2b92c', cuff: '#7a2fc4', pants: '#1f9d6b', shoes: '#d6336c', hat: 'jester', face: 'jester', art: 'jester', kill: 'mallet' }],
  You: [{ fit: 'Glitch', fitKo: '글리치', price: 200, head: '#14161f', shirt: '#14161f', pants: '#0e1017', shoes: '#22e6ff', cuff: '*#ff3dbb', hat: 'none', face: 'glitch', art: 'glitch', glow: true, pixels: true, kill: 'cursor' }],
  Psycop: [{ fit: 'Phantom', fitKo: '팬텀', price: 200, shirt: '#1b1c26', sleeve: '#1b1c26', cuff: '#6a35e0', pants: '#111219', shoes: '#4b22ad', hat: 'phantom', art: 'phantom', kill: 'phantom' }],
  Gentleman: [{ fit: 'Tuxedo', fitKo: '턱시도', price: 200, shirt: '#f3efe6', pants: '#f3efe6', shoes: '#15161a', cuff: '#d9b54a', hat: 'tophat', art: 'tuxedo', kill: 'magic' }],
  Hoodie: [{ fit: 'Neon', fitKo: '네온', price: 150, shirt: '#14161f', pants: '#0e1017', shoes: '#22e6ff', hat: 'neon', hood: '#1d2030', hoodIn: '#ff3dbb', stripes: '*#22e6ff', art: 'neon', glow: true, kill: 'beat' }],
  Chef: [{ fit: 'Sushi Master', fitKo: '초밥 장인', price: 150, shirt: '#22315c', pants: '#1a2340', shoes: '#3b2a1d', cuff: '#f1f3f5', hat: 'sushi', face: 'flat', art: 'sushi', kill: 'sushi' }],
  Farmer: [{ fit: 'Scarecrow', fitKo: '허수아비', price: 200, head: '#d8b577', hand: '#e9c46a', shirt: '#7d5531', cuff: '#e9c46a', pants: '#46587a', shoes: '#e0b655', hat: 'scarecrow', face: 'stitch', art: 'patched', kill: 'crows' }],
  Winter: [{ fit: 'Santa', fitKo: '산타', price: 200, months: [12, 1, 2], hand: '#22262e', shirt: '#c81e28', cuff: '#f8f9fa', pants: '#c81e28', shoes: '#15161a', hat: 'santa', art: 'santa', kill: 'gift' }],
  Ninja: [{ fit: 'Crimson', fitKo: '붉은 닌자', price: 150, hand: '#1b1216', shirt: '#7a121d', pants: '#1b1216', shoes: '#0d090b', cuff: '#d9b54a', hat: 'crimson', art: 'crimson', kill: 'shadows' }],
  Skeleton: [{ fit: 'Gold King', fitKo: '황금 왕', price: 200, head: '#eebb35', shirt: '#eebb35', pants: '#eebb35', shoes: '#c9921b', hat: 'crown', bone: '#f2c648', kill: 'midas' }],
  'ROK Batter': [{ fit: 'Away', fitKo: '원정 유니폼', price: 150, shirt: '#16264f', sleeve: '#c8242f', cuff: '#f4f6fa', pants: '#c3cad6', shoes: '#c8242f', hat: 'ballcapred', art: 'koreaaway', kill: 'pitch' }],
  Kid: [{ fit: 'c00lkidd', price: 100, head: '#e8141c', shirt: '#e8141c', pants: '#e8141c', shoes: '#c50f16', hat: 'none', face: 'smile', art: 'c00lkidd', lefty: true, cry: false, grin: true, sky: 'c00lkidd.png', far: 9, kill: 'cool' }],
};
for (const s of SKINS) s.fits = (FITS[s.name] ?? []).map((f) => ({ ...s, rare: false, only: false, months: undefined, ...f, item: `${s.name}/${f.fit}` }));
// 그 모습의 모든 값 (스킨을 입었으면 스킨 것으로 바뀐 값)
export const styleOf = (look) => { const s = SKINS[look?.skin] ?? SKINS[0]; return s.fits[(look?.fit ?? 0) - 1] ?? s; };
// 지갑에 적는 이름으로 캐릭터나 스킨을 찾음
export const itemNamed = (name) => SKINS.find((s) => s.name === name) ?? SKINS.flatMap((s) => s.fits).find((f) => f.item === name);
// You: 역할이 정해지면 모두에게 보이는 옷. 킬러는 마피아인 척하니 마피아와 같고, 시민은 자기 옷 그대로
export const uniform = (role) => (role === 'killer' ? 'mafia' : role === 'citizen' ? undefined : role);
// You에 올린 사진의 이름표. 같은 사진이면 늘 같음
export const picKey = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length.toString(36); };
export const PIC_MAX = 60000;
export const isPic = (s) => typeof s === 'string' && s.length <= PIC_MAX && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s);

export function cleanLook(raw) {
  const i = raw?.skin, skin = Number.isInteger(i) && i >= 0 && i < SKINS.length ? i : 0;
  return skin === i && SKINS[i].fits[raw.fit - 1] ? { skin, fit: raw.fit } : { skin };
}

const common = SKINS.flatMap((s, i) => (s.rare ? [] : [i]));
export const randomLook = () => ({ skin: common[Math.floor(Math.random() * common.length)] });
// 지금 살 수 있는지 (한국 시간 기준)
export const onSale = (s, now = Date.now()) => !s.only && (!s.months || s.months.includes(new Date(now + 9 * 3600e3).getUTCMonth() + 1));
