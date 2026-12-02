(() => {
  // مسار الموقع الأساسي (مثل /ayaat) يُستنتج تلقائيًا من مكان هذا الملف
  const BASE = new URL(document.currentScript.src).pathname.replace(/\/js\/app\.js$/, '');

  const SRC = {
    quran: { name: 'التلاوات', file: 'data/audio.json', icon: '📖', desc: 'استمع لتلاوات القرآن الكريم' },
    roqia: { name: 'الرقية', file: 'data/roqia.json', icon: '🌿', desc: 'استمع للرقية الشرعية' }
  };
  const I = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>'
  };
  const $ = s => document.querySelector(s);
  const data = {}, audio = new Audio(), rates = [1, 1.25, 1.5, 2, 0.75];
  let cur = null, ri = 0, favs = new Set(), tt;
  audio.preload = 'metadata';
  try { favs = new Set(JSON.parse(localStorage.getItem('ayaat_favs') || '[]')); } catch {}

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = t => (t || '').toLowerCase().replace(/[أإآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '').trim();
  const fmt = s => isFinite(s) ? String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '00:00';
  const key = (s, id) => s + ':' + id;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); };

  const toggleFav = k => { favs.has(k) ? favs.delete(k) : favs.add(k); try { localStorage.setItem('ayaat_favs', JSON.stringify([...favs])); } catch {} };
  const toggleTrack = (s, id) => (cur && cur.s === s && String(cur.id) === String(id)) ? (audio.paused ? audio.play().catch(() => {}) : audio.pause()) : select(s, id);
  async function copyLink(s, id) {
    const u = `${location.origin}${location.pathname}#/${s}/${id}`;
    try { await navigator.clipboard.writeText(u); toast('تم نسخ الرابط'); } catch { prompt('انسخ الرابط', u); }
  }
  let detail = null;

  // خلط عشوائي (Fisher-Yates) يحدث مرة واحدة عند كل دخول للموقع، فلا يتغير الترتيب أثناء التشغيل
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  async function load(s) {
    if (!data[s]) { const r = await fetch(`${BASE}/${SRC[s].file}`); if (!r.ok) throw new Error(r.status); data[s] = shuffle(await r.json()); }
    return data[s];
  }
  function route() {
    const [page = '', id] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    return { page, id };
  }

  /* ---------- المشغل ---------- */
  const seek = $('#seek');
  const setIcon = () => { $('#bPlay').innerHTML = audio.paused ? I.play : I.pause; };
  function markActive() {
    document.querySelectorAll('.item').forEach(e => {
      const on = cur && e.dataset.s === cur.s && e.dataset.id === String(cur.id);
      e.classList.toggle('active', !!on);
      e.querySelector('.st').textContent = on && !audio.paused ? '❚❚' : '▶';
    });
    const d = $('#dPlay');
    if (d && detail) d.textContent = cur && cur.s === detail.s && String(cur.id) === String(detail.id) && !audio.paused ? '❚❚ إيقاف مؤقت' : '▶ تشغيل';
  }
  async function select(s, id, play = true) {
    const t = (await load(s)).find(x => String(x.id) === String(id));
    if (!t) return toast('التلاوة غير موجودة');
    cur = { s, id: t.id };
    audio.src = t.audio_url; audio.defaultPlaybackRate = audio.playbackRate = rates[ri];
    $('#player').hidden = false; document.body.classList.add('has-player');
    $('#pTitle').textContent = t.title; $('#pSub').textContent = `${SRC[s].name} · رقم ${t.id}`;
    seek.value = 0; seek.max = 0; seek.style.setProperty('--pct', '0%'); $('#tCur').textContent = $('#tDur').textContent = '00:00';
    if (play) audio.play().catch(() => {}); // قد يمنع المتصفح التشغيل التلقائي عند فتح الرابط مباشرة
    setIcon(); markActive();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: SRC[s].name });
  }
  function step(d) {
    if (!cur) return;
    const l = data[cur.s], n = l[l.findIndex(x => x.id === cur.id) + d];
    if (n) select(cur.s, n.id);
  }
  audio.onplay = audio.onpause = () => { setIcon(); markActive(); };
  audio.onloadedmetadata = () => { seek.max = isFinite(audio.duration) ? audio.duration : 0; $('#tDur').textContent = fmt(audio.duration); };
  audio.ontimeupdate = () => {
    seek.value = audio.currentTime; $('#tCur').textContent = fmt(audio.currentTime);
    seek.style.setProperty('--pct', (audio.duration ? audio.currentTime / audio.duration * 100 : 0) + '%');
  };
  audio.onwaiting = () => $('#player').classList.add('busy');
  audio.oncanplay = () => $('#player').classList.remove('busy');
  audio.onerror = () => { if (cur) toast('تعذر تشغيل المقطع'); };
  audio.onended = () => step(1);
  seek.oninput = () => { audio.currentTime = seek.value; };
  $('#bPrev').innerHTML = I.prev; $('#bNext').innerHTML = I.next; setIcon();
  $('#bPrev').onclick = () => step(-1); $('#bNext').onclick = () => step(1);
  $('#bPlay').onclick = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
  $('#bBack').onclick = () => { audio.currentTime = Math.max(0, audio.currentTime - 10); };
  $('#bFwd').onclick = () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); };
  $('#bSpeed').onclick = () => { ri = (ri + 1) % rates.length; audio.defaultPlaybackRate = audio.playbackRate = rates[ri]; $('#bSpeed').textContent = rates[ri] + '×'; };
  $('#pShare').onclick = () => copyLink(cur.s, cur.id);
  if ('mediaSession' in navigator) {
    const m = navigator.mediaSession;
    m.setActionHandler('play', () => audio.play()); m.setActionHandler('pause', () => audio.pause());
    m.setActionHandler('previoustrack', () => step(-1)); m.setActionHandler('nexttrack', () => step(1));
  }

  /* ---------- الصفحات ---------- */
  function drawItems(el, pairs, showSrc) {
    el.innerHTML = pairs.length ? pairs.map(([s, t]) =>
      `<div class="item" role="button" tabindex="0" data-s="${s}" data-id="${t.id}"><button class="fav" data-fav aria-label="المفضلة">${favs.has(key(s, t.id)) ? '★' : '☆'}</button><span class="num">${t.id}</span><span class="t">${esc(t.title)}${showSrc ? `<em>${SRC[s].name}</em>` : ''}</span><span class="st">▶</span><a class="more" href="#/${s}/${t.id}" aria-label="التفاصيل">‹</a></div>`
    ).join('') : '<p class="msg">لا توجد نتائج.</p>';
    markActive();
  }
  function home() {
    $('#view').innerHTML = '<div class="cards">' + Object.entries(SRC).map(([k, o]) =>
      `<a class="card" data-link href="#/${k}"><span>${o.icon}</span><b>${o.name}</b><small>${o.desc}</small></a>`).join('') + '</div>';
  }
  async function listPage(s) {
    $('#view').innerHTML = `<h2>${SRC[s].icon} ${SRC[s].name}</h2><input class="search" id="q" placeholder="🔍 ابحث..." aria-label="بحث"><div id="list" class="list"><p class="msg">⏳ جاري التحميل...</p></div>`;
    let list;
    try { list = await load(s); } catch { if ($('#list')) $('#list').innerHTML = '<p class="msg err">⚠️ تعذر تحميل القائمة، حاول تحديث الصفحة.</p>'; return; }
    if (route().page !== s || !$('#q')) return;
    const draw = () => { const q = norm($('#q').value); drawItems($('#list'), list.filter(t => norm(t.title).includes(q)).map(t => [s, t])); };
    $('#q').oninput = draw; draw();
  }
  async function detailPage(s, id) {
    const v = $('#view'); v.innerHTML = '<p class="msg">⏳ جاري التحميل...</p>';
    let list; try { list = await load(s); } catch { v.innerHTML = '<p class="msg err">⚠️ تعذر تحميل البيانات.</p>'; return; }
    if (route().page !== s || route().id !== id) return;
    const i = list.findIndex(x => String(x.id) === id), t = list[i], back = `<a class="back" href="#/${s}">› ${SRC[s].name}</a>`;
    if (!t) { v.innerHTML = back + '<p class="msg">المادة غير موجودة.</p>'; return; }
    detail = { s, id: t.id };
    const nav = (n, l) => n ? `<a href="#/${s}/${n.id}">${l}</a>` : '<span></span>', k = key(s, t.id);
    v.innerHTML = `${back}<div class="detail"><div class="d-num">${t.id}</div><h2>${esc(t.title)}</h2><p class="d-src">${SRC[s].icon} ${SRC[s].name}</p><button class="big" id="dPlay"></button><div class="d-act"><button id="dFav"></button><button id="dShare">🔗 نسخ الرابط</button><a href="${esc(t.audio_url)}" target="_blank" rel="noopener">⬇ فتح الملف</a></div><div class="d-nav">${nav(list[i - 1], 'السابق')}${nav(list[i + 1], 'التالي')}</div></div>`;
    const favTxt = () => { $('#dFav').textContent = favs.has(k) ? '★ في المفضلة' : '☆ أضف للمفضلة'; };
    favTxt(); markActive();
    $('#dPlay').onclick = () => toggleTrack(s, t.id);
    $('#dFav').onclick = () => { toggleFav(k); favTxt(); };
    $('#dShare').onclick = () => copyLink(s, t.id);
  }
  async function favPage() {
    $('#view').innerHTML = '<h2>⭐ المفضلة</h2><div id="list" class="list"></div>';
    await Promise.all(Object.keys(SRC).map(load)).catch(() => {});
    const pairs = [];
    for (const s in SRC) for (const t of data[s] || []) if (favs.has(key(s, t.id))) pairs.push([s, t]);
    if (!$('#list')) return;
    drawItems($('#list'), pairs, true);
    if (!pairs.length) $('#list').innerHTML = '<p class="msg">لا توجد تلاوات في المفضلة بعد.</p>';
  }
  async function render() {
    const { page, id } = route();
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === page));
    if (SRC[page] && id) await detailPage(page, id);
    else if (SRC[page]) await listPage(page);
    else if (page === 'favorites') await favPage();
    else home();
    if (!id) scrollTo(0, 0);
  }

  /* ---------- الأحداث العامة ---------- */
  document.addEventListener('click', e => {
    const it = e.target.closest('.item'); if (!it || e.target.closest('.more')) return;
    const { s, id } = it.dataset, f = e.target.closest('[data-fav]');
    if (f) {
      toggleFav(key(s, id));
      if (route().page === 'favorites') favPage(); else f.textContent = favs.has(key(s, id)) ? '★' : '☆';
    } else toggleTrack(s, id);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('item')) e.target.click(); });
  addEventListener('hashchange', render);

  $('#brand').href = '#/';
  $('#nav').innerHTML = [['', '🏠', 'الرئيسية'], ['quran', '📖', 'التلاوات'], ['roqia', '🌿', 'الرقية'], ['favorites', '⭐', 'المفضلة']]
    .map(([p, i, n]) => `<a data-link data-page="${p}" href="#/${p}"><span>${i}</span>${n}</a>`).join('');
  render();
})();
