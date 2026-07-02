/* =========================================================
   MŪ — Canine Living Journal
   誰でも愛犬を登録して使える、エディトリアル調ジャーナルアプリ
   データはブラウザの localStorage に保存されます
   ========================================================= */

const STORE_KEY = 'canine-journal-v1';

/* ---------- ストレージ ---------- */
function loadState(){
  try{
    return JSON.parse(localStorage.getItem(STORE_KEY)) || { profile:null, entries:[], trips:[] };
  }catch(e){
    return { profile:null, entries:[], trips:[] };
  }
}
function saveState(){
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}
let state = loadState();
let viewDate = todayStr();          // タイムラインで表示中の日付
let panelType = 'diary';            // 記録フォームの選択カテゴリ

/* ---------- ユーティリティ ---------- */
function esc(s){
  return String(s ?? '').replace(/[&<>"']/g, c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
  ));
}
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function todayStr(){
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
const JP_DAYS = ['日','月','火','水','木','金','土'];
function fmtJP(dateStr){
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return dateStr;
  return `${d.getMonth()+1}月${d.getDate()}日（${JP_DAYS[d.getDay()]}）`;
}
function fmtEN(dateStr){
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return dateStr;
  const m = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return `${m[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
function shiftDate(dateStr, days){
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function ageLabel(birthday){
  if (!birthday) return '—';
  const b = new Date(birthday + 'T00:00:00');
  if (isNaN(b)) return '—';
  const now = new Date();
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months--;
  if (months < 0) return '—';
  const y = Math.floor(months / 12), m = months % 12;
  return y > 0 ? `${y}歳 ${m}ヶ月` : `${m}ヶ月`;
}
function ampm(time){ return Number(String(time).slice(0,2)) < 12 ? 'AM' : 'PM'; }

function toast(msg){
  const el = document.getElementById('toast');
  el.innerHTML = `<span class="en">Noted.</span>${esc(msg)}`;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

/* 画像を縮小して dataURL 化（localStorage 節約のため長辺 900px / JPEG） */
function fileToDataURL(file){
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 900;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = reject;
    img.src = url;
  });
}

/* ---------- カテゴリ定義 ---------- */
const TYPES = {
  diary:      { label:'日記',           chip:'日記' },
  training:   { label:'しつけ・幼稚園', chip:'幼稚園 · しつけ' },
  meal:       { label:'食事',           chip:'食事' },
  enrichment: { label:'あそび・学び',   chip:'エンリッチメント' },
  note:       { label:'メモ',           chip:'フィールドメモ' },
};

/* ---------- サンプルデータ（ムゥ） ---------- */
function seedSample(){
  const t = todayStr();
  state = {
    profile: {
      name: 'ムゥ', breed: 'トイプードル', birthday: '2024-02-14',
      school: '幼稚園 · 週3', targetKcal: 450, photo: null,
      highlight: {
        en: 'The Weekend Escape — Nasu-Shiobara',
        title: '那須塩原、犬用リゾートへの旅行計画。',
        dates: 'July 18 – 20',
        note: 'ドッグラン付きスイート 予約確認済 / 持ち物リスト 12 / 18 完了',
      },
    },
    entries: [
      { id: uid(), date: t, time: '07:30', type: 'meal', mealKind: 'dry', kcal: 230,
        title: '朝食 — ドライフード 64g',
        memo: '自動給餌器より定刻に給餌。食いつき良好、完食まで4分。' },
      { id: uid(), date: t, time: '09:00', type: 'diary',
        title: '朝の公園で、思わぬ出会い',
        memo: 'ボーダーコリーの仔犬に遭遇。最初は固まっていたけれど、5分ほどで鼻を寄せ合った。帰り道はいつもより背筋が伸びていた気がする。',
        mood: '絶好調' },
      { id: uid(), date: t, time: '10:00', type: 'training',
        title: 'クレートトレーニングの復習',
        memo: '扉を閉めた状態での待機時間を段階的に延長。今日は静かなハウスの合図だけで自らクレートに入れた。',
        quote: '扉を閉めても落ち着いて伏せて待てる時間が、先週の3分から7分に。焦らず、ムゥちゃんのペースで確実に伸びています。',
        quoteBy: '担当トレーナー · 佐伯先生（GREEN PADDOCK 幼稚園）',
        mastery: 78 },
      { id: uid(), date: t, time: '12:30', type: 'meal', mealKind: 'wet', kcal: 82,
        title: 'ウェットフードのトッピング追加',
        memo: '昼食に鹿肉と彩り野菜のパテをトッピング。水分摂取を兼ねて+82kcal。嗜好性◎、皿まで舐める勢い。' },
      { id: uid(), date: t, time: '16:00', type: 'enrichment',
        title: 'ノーズワーク — 宝探し 15分',
        memo: 'リビングに乾燥鹿肉を3か所隠して探索。旅行先の新しい環境に備え、嗅覚を使う遊びで自信を養う。' },
    ],
    trips: [
      { id: uid(), title: '霧降高原ハイキング', place: 'Kirifuri Highlands, Nikko', date: '2026-05-17',
        caption: '初めての高原。風の匂いに大興奮で、帰りの車では爆睡。', photo: null,
        stock: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80' },
      { id: uid(), title: 'テラス席のあるカフェ', place: 'Daikanyama, Tokyo', date: '2026-06-08',
        caption: '犬用ケーキデビュー。お利口に伏せて待てました。', photo: null,
        stock: 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80' },
    ],
  };
  saveState();
}

/* =========================================================
   ルーティング
   ========================================================= */
const app = document.getElementById('app');

function currentRoute(){
  const h = location.hash.replace('#/', '');
  return ['journal','fieldnotes','settings'].includes(h) ? h : 'journal';
}

function render(){
  const route = currentRoute();
  const hasProfile = !!state.profile;

  document.getElementById('issue').textContent = `Daily Edition — ${fmtEN(todayStr())}`;

  // ナビのアクティブ状態
  document.querySelectorAll('.masthead nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.route === route);
  });
  document.getElementById('nav').style.visibility = hasProfile ? 'visible' : 'hidden';
  document.getElementById('fab').style.display = (hasProfile && route !== 'settings') ? 'block' : 'none';

  if (!hasProfile){ renderOnboarding(); return; }
  if (route === 'journal')    renderJournal();
  if (route === 'fieldnotes') renderFieldnotes();
  if (route === 'settings')   renderSettings();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);

/* =========================================================
   オンボーディング
   ========================================================= */
function renderOnboarding(){
  app.innerHTML = `
  <section class="onboarding">
    <div class="cover">
      <div>
        <div class="big-title">Canine<br>Living<br>Journal</div>
        <p class="sub">— A magazine of your dog's life, edited by you.</p>
        <p class="desc">
          散歩と食事の「記録」から、経験と成長の「編集」へ。
          しつけの歩み、食卓の設計、遠出の思い出——
          愛犬との毎日を、一冊の雑誌のように綴じていくジャーナルです。
        </p>
      </div>
      <p class="foot">EDITED DAILY, WITH LOVE & LIVER TREATS</p>
      <span class="ring"></span>
    </div>

    <div class="register">
      <p class="kicker">Begin Your First Issue</p>
      <h2>あなたの編集長を、教えてください。</h2>
      <form id="onboard-form">
        <div class="field-row">
          <div class="field">
            <label>お名前 *</label>
            <input type="text" name="name" placeholder="例：ムゥ" required maxlength="20">
          </div>
          <div class="field">
            <label>犬種</label>
            <input type="text" name="breed" placeholder="例：トイプードル" maxlength="30">
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>お誕生日</label>
            <input type="date" name="birthday">
          </div>
          <div class="field">
            <label>一日の目標カロリー</label>
            <input type="number" name="targetKcal" value="450" min="50" max="3000">
          </div>
        </div>
        <div class="field">
          <label>通っている幼稚園・スクールなど</label>
          <input type="text" name="school" placeholder="例：幼稚園 · 週3（任意）" maxlength="30">
        </div>
        <div class="field">
          <label>表紙の写真（任意）</label>
          <figure class="photo-drop" id="onboard-photo">
            <div class="frame"><span>CLICK TO<br>ATTACH PHOTO</span></div>
            <input type="file" accept="image/*">
            <figcaption>cover photo</figcaption>
          </figure>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn">創刊する ⟶</button>
          <button type="button" class="text-link" id="seed-btn">サンプル誌面（ムゥ）で試す</button>
        </div>
      </form>
    </div>
  </section>`;

  let photoData = null;
  bindPhotoDrop(document.getElementById('onboard-photo'), d => photoData = d);

  document.getElementById('seed-btn').addEventListener('click', () => {
    seedSample();
    location.hash = '#/journal';
    render();
    toast('サンプル誌面を用意しました');
  });

  document.getElementById('onboard-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.profile = {
      name: f.get('name').trim(),
      breed: f.get('breed').trim(),
      birthday: f.get('birthday'),
      school: f.get('school').trim(),
      targetKcal: Number(f.get('targetKcal')) || 450,
      photo: photoData,
      highlight: null,
    };
    state.entries = [];
    state.trips = [];
    saveState();
    location.hash = '#/journal';
    render();
    toast(`${state.profile.name}のジャーナルを創刊しました`);
  });
}

function bindPhotoDrop(fig, onData){
  const input = fig.querySelector('input[type="file"]');
  fig.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    if (!input.files[0]) return;
    try{
      const data = await fileToDataURL(input.files[0]);
      fig.querySelector('.frame').innerHTML = `<img src="${data}" alt="">`;
      onData(data);
    }catch(e){
      toast('写真の読み込みに失敗しました');
    }
  });
}

/* =========================================================
   ジャーナル（ダッシュボード）
   ========================================================= */
const FALLBACK_HERO = 'https://images.unsplash.com/photo-1477884213360-7e9d7dcc1e48?auto=format&fit=crop&w=1400&q=80';

function entriesOf(date){
  return state.entries.filter(e => e.date === date).sort((a,b) => a.time.localeCompare(b.time));
}

function renderJournal(){
  const p = state.profile;
  const list = entriesOf(viewDate);
  const isToday = viewDate === todayStr();

  /* --- 栄養集計 --- */
  const meals = list.filter(e => e.type === 'meal');
  const totalKcal = meals.reduce((s,e) => s + (Number(e.kcal)||0), 0);
  const dryKcal = meals.filter(e => e.mealKind === 'dry').reduce((s,e)=> s+(Number(e.kcal)||0), 0);
  const wetKcal = meals.filter(e => e.mealKind === 'wet').reduce((s,e)=> s+(Number(e.kcal)||0), 0);
  const mealSum = dryKcal + wetKcal;
  const dryPct = mealSum ? Math.round(dryKcal / mealSum * 100) : 0;
  const wetPct = mealSum ? 100 - dryPct : 0;
  const remain = Math.max(0, p.targetKcal - totalKcal);

  const hl = p.highlight;

  app.innerHTML = `
  <section class="hero">
    <div class="hero-copy">
      <div>
        <p class="kicker">Daily Journal — ${esc(fmtEN(todayStr()))}</p>
        <h1 class="serif-jp">${esc(p.name)}との、<br>今日の<em>一頁</em>。</h1>
        <p class="lede">
          気づいたこと、感じたこと、忘れたくない一瞬。
          ${esc(p.name)}との毎日を、ことばで綴じていく。
        </p>
      </div>
      <div class="profile-strip">
        <div class="cell"><p class="label">Name</p><p class="value">${esc(p.name)}</p></div>
        <div class="cell"><p class="label">Age</p><p class="value">${esc(ageLabel(p.birthday))}</p></div>
        ${p.breed ? `<div class="cell"><p class="label">Breed</p><p class="value">${esc(p.breed)}</p></div>` : ''}
        ${p.school ? `<div class="cell"><p class="label">School</p><p class="value">${esc(p.school)}</p></div>` : ''}
      </div>
      <span class="vertical-note">${esc(fmtJP(todayStr()))} — 今日も、良い一日を。</span>
    </div>
    <div class="hero-visual">
      <img src="${p.photo || FALLBACK_HERO}" alt="${esc(p.name)}">
      <div class="veil"></div>
      <p class="caption">${esc(p.name)}, on the cover.</p>
    </div>
    <span class="hero-overlap" style="font-family:'Italiana','Shippori Mincho B1',serif">${esc(p.name)}</span>
  </section>

  ${hl ? `
  <section class="highlight-band">
    <button class="edit-highlight" id="edit-hl">EDIT&nbsp;→</button>
    <div class="tag">今週のハイライト</div>
    <h2>
      ${hl.en ? `<span class="en">${esc(hl.en)}</span>` : ''}
      ${esc(hl.title)}
    </h2>
    <div class="meta">
      ${hl.dates ? `<b>${esc(hl.dates)}</b>` : ''}
      ${esc(hl.note || '')}
    </div>
  </section>` : `
  <section class="highlight-band">
    <div class="tag">今週のハイライト</div>
    <h2><span class="en">What's on this week?</span>次の特別な予定を、表紙に飾りましょう。</h2>
    <div class="meta"><button class="text-link" id="edit-hl" style="color:var(--ivory);border-color:var(--ivory)">ハイライトを書く</button></div>
  </section>`}

  <main class="board">
    <aside class="spine">
      <span class="num">01</span>
      <span class="word">今日の記録</span>
      <span class="rule"></span>
      <span class="date">${isToday ? 'TODAY' : 'ARCHIVE'} — ${esc(viewDate.slice(5).replace('-','.'))}</span>
    </aside>

    <section class="curriculum">
      <div class="section-head">
        <div>
          <p class="en-label">Daily Journal</p>
          <h3>${isToday ? '今日' : fmtJP(viewDate)}の日記</h3>
          <p>日記・記録・食事 — 時系列で綴じる</p>
        </div>
        <div class="date-nav">
          <button id="prev-day" title="前の日">‹</button>
          <span class="current">${esc(fmtEN(viewDate))}</span>
          <button id="next-day" title="次の日" ${isToday ? 'disabled style="opacity:.3"' : ''}>›</button>
        </div>
      </div>

      ${list.length ? `<div class="timeline">${list.map(renderEntry).join('')}</div>` : `
      <div class="blank-page">
        <p class="en">This page is still blank.</p>
        <p>この日の日記はまだ白紙です</p>
        <button class="btn ghost" onclick="openPanel()">今日の日記を書く</button>
      </div>`}
    </section>

    <aside class="nutrition">
      <span class="stamp">Daily<br>Nutrition<br>Report</span>
      <p class="en-label">Nourishment Insight</p>
      <h3>食卓の設計</h3>
      <p class="sub">食事の記録から自動集計 — ${esc(fmtJP(viewDate))}</p>

      <div class="kcal-figure">
        <span class="big">${totalKcal}</span>
        <span class="of">/ ${esc(String(p.targetKcal))} kcal</span>
        <span class="unit">${isToday ? 'TODAY' : 'THAT DAY'}</span>
      </div>

      <div class="ratio-bar">
        <span class="dry" style="width:${dryPct}%"></span><span class="wet" style="width:${wetPct}%"></span>
      </div>
      <div class="ratio-legend">
        <span class="l-dry"><i></i>ドライ<b>${dryPct}%</b></span>
        <span class="l-wet"><i></i>ウェット<b>${wetPct}%</b></span>
      </div>

      <div class="meal-ledger">
        ${meals.length ? meals.map(m => `
          <div class="ledger-row">
            <span class="t">${esc(m.time)}</span>
            <span>${esc(m.title)}</span>
            <span class="kcal">${Number(m.kcal)||0} kcal</span>
          </div>`).join('') : `
          <div class="ledger-row"><span class="t">—</span><span style="opacity:.6">食事の記録はまだありません</span><span></span></div>`}
      </div>

      <p class="note">
        ${totalKcal > p.targetKcal
          ? `※ 目標を ${totalKcal - p.targetKcal} kcal 超えています。明日のおやつは控えめに。`
          : `※ 残り ${remain} kcal。「食事」カテゴリで記録すると自動で集計されます。`}
      </p>
    </aside>
  </main>

  <footer>
    <div class="colophon">${esc(p.name)}
      <small>EDITED DAILY, WITH LOVE & LIVER TREATS</small>
    </div>
    <span class="page-num">— canine living journal —</span>
  </footer>`;

  document.getElementById('prev-day').addEventListener('click', () => { viewDate = shiftDate(viewDate, -1); renderJournal(); });
  const next = document.getElementById('next-day');
  if (!next.disabled) next.addEventListener('click', () => { viewDate = shiftDate(viewDate, 1); renderJournal(); });
  const hlBtn = document.getElementById('edit-hl');
  if (hlBtn) hlBtn.addEventListener('click', openHighlightPanel);

  app.querySelectorAll('.entry .remove').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('この記録を削除しますか？')) return;
      state.entries = state.entries.filter(e => e.id !== btn.dataset.id);
      saveState(); renderJournal(); toast('記録を削除しました');
    });
  });
}

function renderEntry(e){
  const t = TYPES[e.type] || TYPES.note;
  const chipClass = e.type === 'meal' || e.type === 'training' ? 'done' : '';
  const isDiary = e.type === 'diary';
  return `
  <div class="entry ${e.quote ? 'featured' : ''} ${isDiary ? 'diary-entry' : ''}">
    <div class="time">${esc(e.time)}<small>${ampm(e.time)}</small></div>
    <div class="node"></div>
    <div class="body">
      ${isDiary
        ? (e.mood ? `<span class="mood-tag">${esc(e.mood)}</span>` : '')
        : `<span class="chip ${chipClass}">${esc(t.chip)}${e.type==='meal' && e.mealKind ? (e.mealKind==='dry' ? ' · ドライ' : ' · ウェット') : ''}</span>`}
      <h4>${esc(e.title)}</h4>
      ${e.memo ? `<p>${esc(e.memo)}</p>` : ''}
      ${e.quote ? `
      <div class="pull-quote">
        <blockquote>「${esc(e.quote)}」</blockquote>
        ${e.quoteBy ? `<cite>— ${esc(e.quoteBy)}</cite>` : ''}
      </div>` : ''}
      ${(e.mastery || e.mastery === 0) && e.type === 'training' ? `
      <div class="mastery">
        <div class="row"><span>習熟度</span><b>${Number(e.mastery)}%</b></div>
        <div class="track"><i style="width:${Math.min(100, Number(e.mastery))}%"></i></div>
      </div>` : ''}
    </div>
    <button class="remove" data-id="${e.id}" title="削除">✕</button>
  </div>`;
}

/* =========================================================
   フィールドノート（旅の記録）
   ========================================================= */
function renderFieldnotes(){
  const p = state.profile;
  const trips = [...state.trips].sort((a,b) => (b.date||'').localeCompare(a.date||''));

  app.innerHTML = `
  <section class="fieldnotes-head">
    <div>
      <p class="kicker">Field Notes</p>
      <h3>いつもの散歩の、その先へ。</h3>
      <p>
        ドッグフレンドリーなリゾート、テラス席のあるカフェ、初めての湖。
        ${esc(p.name)}との特別な一日を、ポラロイドのように一枚ずつ綴じていく。
      </p>
    </div>
    <button class="btn" id="add-trip">旅の一枚を追加 ⟶</button>
  </section>

  <section class="trip-gallery">
    ${trips.length ? trips.map(t => `
    <figure class="trip-card">
      <span class="tape"></span>
      ${t.photo || t.stock
        ? `<img src="${t.photo || t.stock}" alt="${esc(t.title)}">`
        : `<div class="noimg">${esc((t.title||'?').slice(0,1))}</div>`}
      ${t.date ? `<span class="date">${esc(fmtEN(t.date))}</span>` : ''}
      <h4>${esc(t.title)}</h4>
      ${t.place ? `<p class="place">${esc(t.place)}</p>` : ''}
      ${t.caption ? `<p class="cap">${esc(t.caption)}</p>` : ''}
      <button class="remove" data-id="${t.id}" title="削除">✕</button>
    </figure>`).join('') : `
    <div class="blank-page" style="align-self:center; margin:auto; background:var(--ivory)">
      <p class="en">No field notes yet.</p>
      <p>最初の旅の記録を貼りましょう</p>
      <button class="btn ghost" id="add-trip-empty">一枚目を追加する</button>
    </div>`}
  </section>

  <footer>
    <div class="colophon">${esc(p.name)}<small>FIELD NOTES & ADVENTURES</small></div>
    <span class="page-num">— ${trips.length} memories collected —</span>
  </footer>`;

  const open = () => openTripPanel();
  document.getElementById('add-trip')?.addEventListener('click', open);
  document.getElementById('add-trip-empty')?.addEventListener('click', open);

  app.querySelectorAll('.trip-card .remove').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('この思い出を剥がしますか？')) return;
      state.trips = state.trips.filter(t => t.id !== btn.dataset.id);
      saveState(); renderFieldnotes(); toast('一枚剥がしました');
    });
  });
}

/* =========================================================
   設定
   ========================================================= */
function renderSettings(){
  const p = state.profile;
  app.innerHTML = `
  <section class="settings-page">
    <div class="side">
      <p class="en-label">Colophon</p>
      <h3>奥付 — 編集設定</h3>
      <p>
        誌面の主役、目標カロリー、表紙の写真。
        この誌面の作り方をここで調整できます。
        データはこのブラウザの中だけに保存されます。
      </p>
    </div>
    <div class="main">
      <form id="settings-form">
        <div class="field-row">
          <div class="field">
            <label>お名前 *</label>
            <input type="text" name="name" value="${esc(p.name)}" required maxlength="20">
          </div>
          <div class="field">
            <label>犬種</label>
            <input type="text" name="breed" value="${esc(p.breed||'')}" maxlength="30">
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>お誕生日</label>
            <input type="date" name="birthday" value="${esc(p.birthday||'')}">
          </div>
          <div class="field">
            <label>一日の目標カロリー</label>
            <input type="number" name="targetKcal" value="${esc(String(p.targetKcal))}" min="50" max="3000">
          </div>
        </div>
        <div class="field">
          <label>通っている幼稚園・スクールなど</label>
          <input type="text" name="school" value="${esc(p.school||'')}" maxlength="30">
        </div>
        <div class="field">
          <label>表紙の写真</label>
          <figure class="photo-drop" id="settings-photo">
            <div class="frame">${p.photo ? `<img src="${p.photo}" alt="">` : '<span>CLICK TO<br>ATTACH PHOTO</span>'}</div>
            <input type="file" accept="image/*">
            <figcaption>cover photo</figcaption>
          </figure>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn">保存する</button>
        </div>
      </form>

      <div class="danger-zone">
        <p>誌面をすべて白紙に戻します。記録・旅の写真・プロフィールが消去されます（元に戻せません）。</p>
        <button class="btn danger" id="reset-all">廃刊する — すべてのデータを削除</button>
      </div>
    </div>
  </section>
  <footer>
    <div class="colophon">${esc(p.name)}<small>COLOPHON</small></div>
    <span class="page-num">— settings —</span>
  </footer>`;

  let photoData = p.photo;
  bindPhotoDrop(document.getElementById('settings-photo'), d => photoData = d);

  document.getElementById('settings-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    Object.assign(state.profile, {
      name: f.get('name').trim(),
      breed: f.get('breed').trim(),
      birthday: f.get('birthday'),
      school: f.get('school').trim(),
      targetKcal: Number(f.get('targetKcal')) || 450,
      photo: photoData,
    });
    saveState(); toast('奥付を更新しました');
  });

  document.getElementById('reset-all').addEventListener('click', () => {
    if (!confirm('本当にすべてのデータを削除しますか？この操作は元に戻せません。')) return;
    localStorage.removeItem(STORE_KEY);
    state = loadState();
    location.hash = '#/journal';
    render();
  });
}

/* =========================================================
   スライドパネル（記録・ハイライト・旅）
   ========================================================= */
const panel = document.getElementById('panel');
const backdrop = document.getElementById('panel-backdrop');

function showPanel(){ panel.classList.add('open'); backdrop.classList.add('open'); }
function hidePanel(){ panel.classList.remove('open'); backdrop.classList.remove('open'); }
backdrop.addEventListener('click', hidePanel);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePanel(); });

function panelShell(kicker, title, inner){
  panel.innerHTML = `
    <button class="close" title="閉じる">✕</button>
    <p class="kicker">${esc(kicker)}</p>
    <h3>${esc(title)}</h3>
    ${inner}`;
  panel.querySelector('.close').addEventListener('click', hidePanel);
}

/* ---- 記録を書く ---- */
function openPanel(){
  panelShell('New Entry', panelType === 'diary' ? '今日の日記を書く' : '記録を書き足す', `
    <div class="type-tabs" id="type-tabs">
      ${Object.entries(TYPES).map(([k,v]) =>
        `<button type="button" data-type="${k}" class="${k===panelType?'active':''}">${v.label}</button>`).join('')}
    </div>
    <form id="entry-form">
      <div class="field-row">
        <div class="field">
          <label>日付</label>
          <input type="date" name="date" value="${esc(viewDate)}" required>
        </div>
        <div class="field">
          <label>時刻</label>
          <input type="time" name="time" value="${new Date().toTimeString().slice(0,5)}" required>
        </div>
      </div>
      <div class="field">
        <label>見出し *</label>
        <input type="text" name="title" id="title-input" placeholder="例：今日の出来事、感じたこと" required maxlength="60">
      </div>
      <div class="field">
        <label>本文</label>
        <textarea name="memo" id="memo-area" rows="3" placeholder="今日の様子、気づいたこと"></textarea>
      </div>

      <div id="diary-fields" style="display:none">
        <div class="field">
          <label>今日のようす</label>
          <select name="mood">
            <option value="">— 選ばない</option>
            <option value="絶好調">✦ 絶好調</option>
            <option value="良い調子">◎ 良い調子</option>
            <option value="ふつう">○ ふつう</option>
            <option value="眠そう">△ 眠そう</option>
            <option value="体調注意">▽ 体調注意</option>
          </select>
        </div>
      </div>

      <div id="meal-fields" style="display:none">
        <div class="field-row">
          <div class="field">
            <label>フードの種類</label>
            <select name="mealKind">
              <option value="dry">ドライ</option>
              <option value="wet">ウェット</option>
            </select>
          </div>
          <div class="field">
            <label>カロリー（kcal）</label>
            <input type="number" name="kcal" min="0" max="2000" placeholder="230">
          </div>
        </div>
      </div>

      <div id="training-fields" style="display:none">
        <div class="field">
          <label>先生・トレーナーからのフィードバック</label>
          <textarea name="quote" rows="2" placeholder="連絡帳のコメントなど（誌面の引用として掲載されます）"></textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label>フィードバックの署名</label>
            <input type="text" name="quoteBy" placeholder="例：担当トレーナー · 佐伯先生" maxlength="50">
          </div>
          <div class="field">
            <label>習熟度（%）</label>
            <input type="number" name="mastery" min="0" max="100" placeholder="78">
          </div>
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn">誌面に綴じる</button>
      </div>
    </form>`);

  const syncFields = () => {
    panel.querySelector('#diary-fields').style.display    = panelType === 'diary'    ? 'block' : 'none';
    panel.querySelector('#meal-fields').style.display     = panelType === 'meal'     ? 'block' : 'none';
    panel.querySelector('#training-fields').style.display = panelType === 'training' ? 'block' : 'none';
    panel.querySelector('#memo-area').rows = panelType === 'diary' ? 7 : 3;
    panel.querySelector('#memo-area').placeholder = panelType === 'diary'
      ? '今日のできごと、感じたこと、忘れたくない瞬間を…'
      : '今日の様子、気づいたこと';
    panel.querySelector('#title-input').placeholder = panelType === 'diary'
      ? '例：今日の出来事、感じたこと'
      : '例：クレートトレーニングの復習';
    panel.querySelector('h3').textContent = panelType === 'diary' ? '今日の日記を書く' : '記録を書き足す';
  };
  syncFields();

  panel.querySelectorAll('#type-tabs button').forEach(b => {
    b.addEventListener('click', () => {
      panelType = b.dataset.type;
      panel.querySelectorAll('#type-tabs button').forEach(x => x.classList.toggle('active', x === b));
      syncFields();
    });
  });

  panel.querySelector('#entry-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const entry = {
      id: uid(),
      date: f.get('date'),
      time: f.get('time'),
      type: panelType,
      title: f.get('title').trim(),
      memo: f.get('memo').trim(),
    };
    if (panelType === 'meal'){
      entry.mealKind = f.get('mealKind');
      entry.kcal = Number(f.get('kcal')) || 0;
    }
    if (panelType === 'diary'){
      const mood = f.get('mood').trim();
      if (mood) entry.mood = mood;
    }
    if (panelType === 'training'){
      const q = f.get('quote').trim();
      if (q){ entry.quote = q; entry.quoteBy = f.get('quoteBy').trim(); }
      const m = f.get('mastery');
      if (m !== '') entry.mastery = Math.min(100, Math.max(0, Number(m)));
    }
    state.entries.push(entry);
    saveState();
    hidePanel();
    viewDate = entry.date;
    if (currentRoute() !== 'journal') location.hash = '#/journal';
    render();
    toast('一頁を綴じました');
  });

  showPanel();
}

/* ---- ハイライト編集 ---- */
function openHighlightPanel(){
  const hl = state.profile.highlight || {};
  panelShell('Weekly Highlight', '今週のハイライト', `
    <form id="hl-form">
      <div class="field">
        <label>見出し *</label>
        <input type="text" name="title" value="${esc(hl.title||'')}" placeholder="例：那須塩原、犬用リゾートへの旅行計画。" required maxlength="60">
      </div>
      <div class="field">
        <label>英字サブタイトル</label>
        <input type="text" name="en" value="${esc(hl.en||'')}" placeholder="e.g. The Weekend Escape — Nasu-Shiobara" maxlength="60">
      </div>
      <div class="field-row">
        <div class="field">
          <label>日程</label>
          <input type="text" name="dates" value="${esc(hl.dates||'')}" placeholder="July 18 – 20" maxlength="30">
        </div>
      </div>
      <div class="field">
        <label>メモ</label>
        <input type="text" name="note" value="${esc(hl.note||'')}" placeholder="予約状況、持ち物の進捗など" maxlength="80">
      </div>
      <div class="form-actions">
        <button type="submit" class="btn">表紙に載せる</button>
        ${state.profile.highlight ? '<button type="button" class="text-link" id="hl-remove">ハイライトを外す</button>' : ''}
      </div>
    </form>`);

  panel.querySelector('#hl-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.profile.highlight = {
      title: f.get('title').trim(),
      en: f.get('en').trim(),
      dates: f.get('dates').trim(),
      note: f.get('note').trim(),
    };
    saveState(); hidePanel(); render(); toast('ハイライトを更新しました');
  });
  panel.querySelector('#hl-remove')?.addEventListener('click', () => {
    state.profile.highlight = null;
    saveState(); hidePanel(); render(); toast('ハイライトを外しました');
  });

  showPanel();
}

/* ---- 旅の記録 ---- */
function openTripPanel(){
  panelShell('New Field Note', '旅の一枚を貼る', `
    <form id="trip-form">
      <div class="field">
        <label>タイトル *</label>
        <input type="text" name="title" placeholder="例：那須塩原・犬用リゾート" required maxlength="40">
      </div>
      <div class="field-row">
        <div class="field">
          <label>場所</label>
          <input type="text" name="place" placeholder="e.g. Nasu-Shiobara, Tochigi" maxlength="50">
        </div>
        <div class="field">
          <label>日付</label>
          <input type="date" name="date" value="${esc(todayStr())}">
        </div>
      </div>
      <div class="field">
        <label>キャプション</label>
        <textarea name="caption" rows="2" placeholder="その日の思い出をひとこと"></textarea>
      </div>
      <div class="field">
        <label>写真</label>
        <figure class="photo-drop" id="trip-photo">
          <div class="frame"><span>CLICK TO<br>ATTACH PHOTO</span></div>
          <input type="file" accept="image/*">
          <figcaption>polaroid</figcaption>
        </figure>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn">アルバムに貼る</button>
      </div>
    </form>`);

  let photoData = null;
  bindPhotoDrop(panel.querySelector('#trip-photo'), d => photoData = d);

  panel.querySelector('#trip-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.trips.push({
      id: uid(),
      title: f.get('title').trim(),
      place: f.get('place').trim(),
      date: f.get('date'),
      caption: f.get('caption').trim(),
      photo: photoData,
    });
    saveState(); hidePanel();
    if (currentRoute() !== 'fieldnotes') location.hash = '#/fieldnotes';
    render();
    toast('思い出を一枚、貼りました');
  });

  showPanel();
}

/* =========================================================
   起動
   ========================================================= */
document.getElementById('fab').addEventListener('click', openPanel);
render();
