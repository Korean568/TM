// 게임은 영어. 브라우저가 다른 언어면 구글 번역으로 볼지 물어보고, 좋다고 할 때만 구글 번역을 불러옵니다.
const KEY = 'the-mafia-translate';
const raw = navigator.language || 'en', base = raw.toLowerCase().split('-')[0];
const mine = base === 'zh' ? (/tw|hk|mo|hant/i.test(raw) ? 'zh-TW' : 'zh-CN') : { he: 'iw', nb: 'no', nn: 'no', fil: 'tl' }[base] ?? base;

const ASK = {
  ko: ['구글 번역으로 볼까요?', '이 게임은 영어로 되어 있어요. 번역하면 화면의 글자와 채팅이 구글로 전송됩니다.', '번역하기', '영어로 하기'],
  ja: ['Google 翻訳を使いますか?', 'このゲームは英語です。翻訳すると、画面の文字とチャットが Google に送信されます。', '翻訳する', '英語のまま'],
  'zh-CN': ['要使用 Google 翻译吗?', '本游戏为英文。翻译时,屏幕文字和聊天内容会发送给 Google。', '翻译', '保持英文'],
  'zh-TW': ['要使用 Google 翻譯嗎?', '本遊戲為英文。翻譯時,畫面文字和聊天內容會傳送給 Google。', '翻譯', '維持英文'],
  es: ['¿Usar el Traductor de Google?', 'El juego está en inglés. Al traducir, el texto y el chat se envían a Google.', 'Traducir', 'Seguir en inglés'],
  fr: ['Utiliser Google Traduction ?', "Ce jeu est en anglais. La traduction envoie le texte et le chat à Google.", 'Traduire', 'Rester en anglais'],
  de: ['Google Übersetzer verwenden?', 'Das Spiel ist auf Englisch. Beim Übersetzen werden Text und Chat an Google gesendet.', 'Übersetzen', 'Englisch behalten'],
  pt: ['Usar o Google Tradutor?', 'O jogo está em inglês. Ao traduzir, o texto e o chat são enviados ao Google.', 'Traduzir', 'Manter em inglês'],
  ru: ['Использовать Google Переводчик?', 'Игра на английском. При переводе текст и чат отправляются в Google.', 'Перевести', 'Оставить английский'],
  vi: ['Dùng Google Dịch?', 'Trò chơi bằng tiếng Anh. Khi dịch, văn bản và trò chuyện được gửi tới Google.', 'Dịch', 'Giữ tiếng Anh'],
};
const EN = ['Use Google Translate?', 'This game is in English. Translating sends the text and chat on screen to Google.', 'Translate', 'Keep English'];

const $ = (s) => document.querySelector(s);
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, v); } catch { /* 다음에 다시 물어봄 */ } };
const cookie = (v) => { document.cookie = `googtrans=${v};path=/${v ? '' : ';max-age=0'}`; };

// 고를 수 있는 언어. 기기 언어가 목록에 없으면 맨 위에 넣음 (공용 컴퓨터라도 자기 말로 고를 수 있게)
const LANGS = { ko: '한국어', ja: '日本語', 'zh-CN': '简体中文', 'zh-TW': '繁體中文', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português', it: 'Italiano', ru: 'Русский', uk: 'Українська', pl: 'Polski', tr: 'Türkçe', vi: 'Tiếng Việt', th: 'ไทย', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', tl: 'Filipino', hi: 'हिन्दी', ne: 'नेपाली', mn: 'Монгол', uz: 'O‘zbekcha', ar: 'العربية' };
if (mine !== 'en' && !LANGS[mine]) { let name = mine; try { name = new Intl.DisplayNames([raw], { type: 'language' }).of(raw); } catch { /* 이름을 모르면 기호 그대로 */ } LANGS[mine] = name; }

let now = null; // 지금 번역 중인 언어
export const lang = () => now ?? 'en'; // 기기 언어가 아니라 지금 화면에 나오는 언어
function load(code) {
  if (now) return;
  now = code; dispatchEvent(new Event('lang'));
  cookie(`/en/${code}`);
  const box = document.createElement('div');
  box.id = 'gt'; document.body.append(box);
  window.gtReady = () => new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: code, autoDisplay: false }, 'gt');
  const s = document.createElement('script');
  s.src = 'https://translate.google.com/translate_a/element.js?cb=gtReady';
  s.onerror = () => { now = null; dispatchEvent(new Event('lang')); s.remove(); box.remove(); }; // 막힌 곳에서는 영어 그대로
  document.head.append(s);
  $('#lang').textContent = `🌐 Google Translate · ${LANGS[code]}`; // 구글 막대는 시간과 버튼을 가려서 숨기고, 출처는 이 버튼에 적음
}

export function setupTranslate() {
  const box = $('#translate'), pick = $('#tr-lang'), v = read(), saved = LANGS[v] ? v : null;
  pick.append(...Object.entries(LANGS).map(([k, name]) => new Option(name, k)));
  if (!saved && mine === 'en') pick.prepend(new Option('Choose a language', ''));
  pick.value = saved ?? (mine === 'en' ? '' : mine);
  const text = () => { ['title', 'note', 'yes', 'no'].forEach((id, i) => { $(`#tr-${id}`).textContent = (ASK[pick.value] ?? EN)[i]; }); $('#tr-yes').disabled = !pick.value; };
  text(); pick.onchange = text;
  $('#lang').onclick = () => { box.hidden = false; };
  $('#tr-yes').onclick = () => {
    const code = pick.value;
    write(code); box.hidden = true;
    if (now && now !== code) { cookie(`/en/${code}`); location.reload(); } else load(code); // 다른 말로 바꿀 때는 새로 불러옴
  };
  $('#tr-no').onclick = () => { write('no'); box.hidden = true; if (now) { cookie(''); location.reload(); } };
  if (saved) load(saved); else if (v !== 'no' && mine !== 'en') box.hidden = false; // 영어 기기에서는 먼저 묻지 않음
}
