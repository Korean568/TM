// 캐릭터 목록 (게임 화면에서는 Character. 코드의 SKINS와 look.skin은 이 목록과 번호를 뜻하고, 이미 저장된 값이 있어서 이름을 그대로 둠). 캐릭터를 더 만들려면 이 목록에 한 줄 추가하면 됩니다. 0번이 처음 들어온 사람이 입는 기본 캐릭터입니다.
// head: 피부, shirt: 상의, pants: 하의, shoes: 신발, long: 긴소매, hat / face / art: 모자, 표정, 가슴 그림 (public/js/character.js에서 그림)
// sleeve: 소매 색이 상의와 다를 때, ko: 한국어 이름 (한국어로 볼 때 나옴. 다른 언어는 구글 번역), title: 화면에 나오는 이름이 name과 다를 때 (사람 이름이라 번역하지 않음. John은 William의 형), cry: 빠른 돌진을 할 때 녹음한 목소리(public/sound/kid-dash.mp3)가 나옴, price: 코인 가격 (없으면 무료). 산 캐릭터는 name으로 기억하니 name은 바꾸지 말 것
// cuff: 소매 끝 색, months: 살 수 있는 달 (산 사람은 언제나 입음), rare: 운영자만 무료이고 봇은 입지 않음, only: 팔지 않고 정해진 계정만 입음, hood: 목 뒤로 넘긴 후드 색, hand: 손 색이 피부와 다를 때, claws: 가시 손가락, fists: 칼 대신 주먹을 씀 (세기와 거리는 칼과 같음), weapon: 칼 대신 드는 물건 (props.js, 세기와 거리는 칼과 같음), coat: 긴 가운 자락, sword: 등에 멘 칼집, tall: 늘어난 다리 길이 (보이는 것만 크고 맞는 범위는 같음), bones: 뼈만 있는 몸, kill: 전용 킬 모션 (kill.js의 KILLS)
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
];

export function cleanLook(raw) {
  const i = raw?.skin;
  return { skin: Number.isInteger(i) && i >= 0 && i < SKINS.length ? i : 0 };
}

const common = SKINS.flatMap((s, i) => (s.rare ? [] : [i]));
export const randomLook = () => ({ skin: common[Math.floor(Math.random() * common.length)] });
// 지금 살 수 있는지 (한국 시간 기준)
export const onSale = (s, now = Date.now()) => !s.only && (!s.months || s.months.includes(new Date(now + 9 * 3600e3).getUTCMonth() + 1));
