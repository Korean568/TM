// 새 버전이 올라왔으면 스스로 새로 불러옵니다. 버전은 scripts/build.js가 적습니다 (이 컴퓨터 서버에서는 없으니 아무것도 안 함).
const now = document.querySelector('meta[name="build"]')?.content, KEY = 'the-mafia-build';
const menu = () => document.body.classList.contains('in-menu') && !document.body.classList.contains('joining') && ![...document.querySelectorAll('#uid, #pw, #pw2, #code')].some((i) => i.value); // 게임 중이거나 적는 중이면 건드리지 않음

async function look(first) {
  if (!first && (document.hidden || !menu())) return;
  try {
    const r = await fetch(`version.txt?${Date.now()}`, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : now;
    if (!/^[0-9a-f]{12}$/.test(v) || v === now || sessionStorage.getItem(KEY) === v || (!first && !menu())) return;
    sessionStorage.setItem(KEY, v); // 같은 버전으로는 한 번만 (끝없이 새로고침하지 않게)
    await fetch(location.href, { cache: 'reload' });
    location.reload();
  } catch { /* 연결이 안 되면 지금 화면을 그대로 씀 */ }
}
if (now) { look(true); addEventListener('focus', () => look()); setInterval(look, 60000); }
