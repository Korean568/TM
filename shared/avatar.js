// 캐릭터 스킨. 스킨을 더 만들려면 이 목록에 한 줄 추가하면 됩니다. 0번이 처음 들어온 사람이 입는 기본 스킨입니다.
// head: 피부, shirt: 상의, pants: 하의, shoes: 신발, long: 긴소매, hat / face / art: 모자, 표정, 가슴 그림 (public/js/character.js에서 그림)
// sleeve: 소매 색이 상의와 다를 때, check: 체크무늬 바지의 줄 색 둘, ko: 한국어 이름
export const SKINS = [
  { name: 'Psycop', ko: '사이콥', head: '#f0c8a4', shirt: '#1b1d24', sleeve: '#1f2f63', pants: '#173f37', check: ['#0d2030', '#3f8a78'], shoes: '#111216', long: true, hat: 'psycop', face: 'none', art: 'vest' },
  { name: 'Gentleman', head: '#ffd9b8', shirt: '#252a38', pants: '#1b1f2b', shoes: '#0c0d12', long: true, hat: 'fedora', face: 'suspect', art: 'suit' },
  { name: 'Hoodie', head: '#e0a878', shirt: '#6741d9', pants: '#343a46', shoes: '#f1f3f5', long: true, hat: 'hood', face: 'flat', art: 'hoodie' },
  { name: 'Chef', head: '#ffd9b8', shirt: '#f1f3f5', pants: '#495057', shoes: '#212529', long: true, hat: 'chef', face: 'grin', art: 'chef' },
  { name: 'Farmer', head: '#a5694a', shirt: '#c92a2a', pants: '#1c5d99', shoes: '#5c4033', long: true, hat: 'straw', face: 'smile', art: 'overalls' },
  { name: 'Skater', head: '#6b4330', shirt: '#f59f00', pants: '#20242e', shoes: '#e03131', long: false, hat: 'cap', face: 'shades', art: 'star' },
  { name: 'Royal', head: '#ffd9b8', shirt: '#a61e4d', pants: '#f1f3f5', shoes: '#4a2c17', long: true, hat: 'crown', face: 'grin', art: 'royal' },
  { name: 'Winter', head: '#e0a878', shirt: '#1098ad', pants: '#5c4033', shoes: '#3b2a1d', long: true, hat: 'beanie', face: 'smile', art: 'sweater' },
];

export function cleanLook(raw) {
  const i = raw?.skin;
  return { skin: Number.isInteger(i) && i >= 0 && i < SKINS.length ? i : 0 };
}

export const randomLook = () => ({ skin: Math.floor(Math.random() * SKINS.length) });
