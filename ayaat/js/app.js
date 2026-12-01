(() => {
  // مسار الموقع الأساسي (مثل /ayaat) يُستنتج تلقائيًا من مكان هذا الملف
  const BASE = new URL(document.currentScript.src).pathname.replace(/\/js\/app\.js$/, '');
  // استعادة المسار الأصلي بعد التحويل من 404.html
  ((l) => { if (l.search[1] === '/') { const d = l.search.slice(1).split('&').map(s => s.replace(/~and~/g, '&')).join('?'); history.replaceState(null, '', l.pathname.slice(0, -1) + d + l.hash); } })(location);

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

  async function load(s) {
    if (!data[s]) { const r = await fetch(`${BASE}/${SRC[s].file}`); if (!r.ok) throw new Error(r.status); data[s] = await r.json(); }
    return data[s];
  }
  function route() {
    let p = location.pathname; if (p.startsWith(BASE)) p = p.slice(BASE.length);
    const [page = '', id] = p.split('/').filter(Boolean);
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
    if (route().page === s) history.replaceState(null, '', `${BASE}/${s}/${t.id}`);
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
  $('#pShare').onclick = async () => {
    const u = `${location.origin}${BASE}/${cur.s}/${cur.id}`;
    try { await navigator.clipboard.writeText(u); toast('تم نسخ الرابط'); } catch { prompt('انسخ الرابط', u); }
  };
  if ('mediaSession' in navigator) {
    const m = navigator.mediaSession;
    m.setActionHandler('play', () => audio.play()); m.setActionHandler('pause', () => audio.pause());
    m.setActionHandler('previoustrack', () => step(-1)); m.setActionHandler('nexttrack', () => step(1));
  }

  /* ---------- الصفحات ---------- */
  function drawItems(el, pairs, showSrc) {
    el.innerHTML = pairs.length ? pairs.map(([s, t]) =>
      `<div class="item" role="button" tabindex="0" data-s="${s}" data-id="${t.id}"><button class="fav" data-fav aria-label="المفضلة">${favs.has(key(s, t.id)) ? '★' : '☆'}</button><span class="num">${t.id}</span><span class="t">${esc(t.title)}${showSrc ? `<em>${SRC[s].name}</em>` : ''}</span><span class="st">▶</span></div>`
    ).join('') : '<p class="msg">لا توجد نتائج.</p>';
    markActive();
  }
  function home() {
    $('#view').innerHTML = '<div class="cards">' + Object.entries(SRC).map(([k, o]) =>
      `<a class="card" data-link href="${BASE}/${k}"><span>${o.icon}</span><b>${o.name}</b><small>${o.desc}</small></a>`).join('') + '</div>';
  }
  async function listPage(s, id) {
    $('#view').innerHTML = `<h2>${SRC[s].icon} ${SRC[s].name}</h2><input class="search" id="q" placeholder="🔍 ابحث..." aria-label="بحث"><div id="list" class="list"><p class="msg">⏳ جاري التحميل...</p></div>`;
    let list;
    try { list = await load(s); } catch { if ($('#list')) $('#list').innerHTML = '<p class="msg err">⚠️ تعذر تحميل القائمة، حاول تحديث الصفحة.</p>'; return; }
    if (route().page !== s || !$('#q')) return;
    const draw = () => { const q = norm($('#q').value); drawItems($('#list'), list.filter(t => norm(t.title).includes(q)).map(t => [s, t])); };
    $('#q').oninput = draw; draw();
    if (id) { await select(s, id); const a = document.querySelector('.item.active'); if (a) a.scrollIntoView({ block: 'center' }); }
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
    if (SRC[page]) await listPage(page, id);
    else if (page === 'favorites') await favPage();
    else home();
    if (!id) scrollTo(0, 0);
  }
  const go = href => { history.pushState(null, '', href); render(); };

  /* ---------- الأحداث العامة ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-link]');
    if (a && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.getAttribute('href')); return; }
    const it = e.target.closest('.item'); if (!it) return;
    const { s, id } = it.dataset;
    if (e.target.closest('[data-fav]')) {
      const k = key(s, id); favs.has(k) ? favs.delete(k) : favs.add(k);
      try { localStorage.setItem('ayaat_favs', JSON.stringify([...favs])); } catch {}
      if (route().page === 'favorites') favPage(); else e.target.closest('[data-fav]').textContent = favs.has(k) ? '★' : '☆';
      return;
    }
    if (cur && cur.s === s && String(cur.id) === id) audio.paused ? audio.play().catch(() => {}) : audio.pause();
    else select(s, id);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('item')) e.target.click(); });
  addEventListener('popstate', render);

  $('#brand').href = BASE + '/';
  $('#nav').innerHTML = [['', '🏠', 'الرئيسية'], ['quran', '📖', 'التلاوات'], ['roqia', '🌿', 'الرقية'], ['favorites', '⭐', 'المفضلة']]
    .map(([p, i, n]) => `<a data-link data-page="${p}" href="${BASE}/${p}"><span>${i}</span>${n}</a>`).join('');
  render();
})();
