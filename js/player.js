// The player for library recordings. It lives outside the pages, so it keeps playing while the reader looks around.
const SOUND = /^(mp3|mp4|m4a|aac|ogg|wav|webm)$/i, SPEEDS = [1, 1.25, 1.5, 2, .75];
export const isSound = f => SOUND.test(f.extension_type) || /\.(mp3|m4a|mp4|ogg|wav)$/i.test(f.url);
export function player({ surah, voiceOf, t, esc, plain, load, keep, say, clock, icon, petals, byline, whole, quiet }) {
  const $ = s => document.querySelector(s), box = $('#deck'), reel = new Audio(); reel.preload = 'metadata';
  let now = null, speed = load('speed', 1), heard = load('heard', {}), sliding = false, turn = 0;
  const parts = x => (x.attachments ?? []).filter(isSound);
  // When a list was cut short, the files it left out count as parts until the whole item arrives.
  const count = x => { const n = parts(x).length; return n && n + Math.max(0, (x.num_attachments || 0) - x.attachments.length) };
  const name = () => { const p = now.parts[now.i], own = plain(p?.description); return own && own !== now.title ? own : '' };
  const brief = s => s.replace(/^.{25,}\[\s*\d+\s*\]\s*(?=\S)/, ''); // "Explanation of ... [ 014 ] Surah Ibrahim" keeps its telling end
  const icons = { back: '<path d="M18 6v12l-9-6zM6 6v12"/>', on: '<path d="M6 6v12l9-6zM18 6v12"/>', shut: '<path d="M6 6l12 12M18 6L6 18"/>' };

  function remember() {
    if (!now) return; const s = Math.floor(reel.currentTime), over = now.i === now.count - 1 && reel.duration - s < 15; delete heard[now.id];
    if (!over && (now.i || s > 10)) heard[now.id] = [now.i, s];
    const keys = Object.keys(heard); while (keys.length > 60) delete heard[keys.shift()]; keep('heard', heard);
  }
  function draw() {
    if (!now) { box.classList.remove('on', 'wait'); $('#deck .pl')?.classList.remove('live'); document.body.classList.remove('decked'); box.inert = true; return paint() }
    const q = now.x.quran, sub = q ? voiceOf(now.id) : [name(), now.count > 1 ? t('partOf', { a: now.i + 1, n: now.count }) : now.by].filter(Boolean).join(', ');
    box.innerHTML = `<button class="pl" data-deck="play"></button><div class="dt">${q ? `<b dir="auto"><a href="/surah/${now.i + 1}/">${esc(surah(now.i))}</a></b>` : `<b dir="auto" title="${esc(now.title)}">${esc(brief(now.title))}</b>`}<small dir="auto">${esc(sub)}</small></div>
      <div class="bar" dir="ltr"><time id="d1">0:00</time><input id="seek" type="range" min="0" max="1000" value="0" aria-label="${t('position')}"><time id="d2"></time></div>
      <button class="ic prev" data-deck="back" aria-label="${t('prevTrack')}">${icon(icons.back)}</button><button class="ic next" data-deck="next" aria-label="${t('nextTrack')}">${icon(icons.on)}</button>
      <button class="rate" dir="ltr" data-deck="speed" aria-label="${t('speed')}">${speed}×</button><button class="ic shut" data-deck="shut" aria-label="${t('closePlayer')}">${icon(icons.shut)}</button>`;
    box.classList.add('on'); box.inert = false; box.setAttribute('aria-label', t('player')); document.body.classList.add('decked'); paint(); time();
    if ('mediaSession' in navigator) { const m = navigator.mediaSession; m.metadata = new MediaMetadata({ title: q ? surah(now.i) : name() || now.title, artist: q ? voiceOf(now.id) : now.by || 'IslamHouse.com', album: q ? 'Al-Quran' : now.title, artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
      for (const [k, f] of [['play', go], ['pause', () => reel.pause()], ['previoustrack', () => step(-1)], ['nexttrack', () => step(1)]]) try { m.setActionHandler(k, f) } catch {} }
  }
  const face = n => `<svg class="ro" viewBox="-212 -212 424 424" aria-hidden="true">${petals(Math.max(11, Math.min(n, 24)), { r0: 104, len: () => 100 })}</svg>`;
  function paint() {
    const live = now && !reel.paused, b = $('#deck .pl');
    if (b && now) { b.innerHTML = face(now.count) + icon(live ? '<path d="M9 6v12M15 6v12"/>' : '<path d="M9 6l9 6-9 6z" fill="currentColor"/>'); b.setAttribute('aria-label', t(live ? 'pause' : 'play')); b.classList.toggle('live', live) }
    const h = $('[data-hear]'), mine = h && now?.x.quran && now.id === $('#voice').value && now.i === h.dataset.hear - 1 && live;
    if (h) h.innerHTML = icon(mine ? '<path d="M9 6v12M15 6v12"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>') + `<span>${t(mine ? 'pause' : 'hear')}</span>`;
    document.querySelectorAll('.track').forEach(li => { const on = !!now && li.dataset.id === now.id, a = on && live; li.classList.toggle('on', on); const p = li.querySelector('button.pl'); if (!p) return;
      p.classList.toggle('live', a); p.setAttribute('aria-label', `${t(a ? 'pause' : 'play')}: ${li.querySelector('h3').textContent}`); p.querySelector('.go').innerHTML = icon(a ? '<path d="M9 6v12M15 6v12"/>' : '<path d="M9 6l9 6-9 6z" fill="currentColor"/>');
      li.querySelectorAll('[data-sound]').forEach(x => { if (x !== p) x.setAttribute('aria-current', on && x.dataset.sound === `${now.id}:${now.i}`) }) });
  }
  function time() {
    const s = $('#seek'); if (!s || sliding) return; const d = reel.duration, ok = isFinite(d) && d > 0;
    s.value = ok ? reel.currentTime / d * 1000 : 0; s.style.setProperty('--p', s.value / 10 + '%'); s.disabled = !ok;
    $('#d1').textContent = clock(reel.currentTime); $('#d2').textContent = ok ? clock(d) : ''; s.setAttribute('aria-valuetext', clock(reel.currentTime));
  }
  function go() { quiet(); reel.playbackRate = speed; reel.play().catch(e => { if (e.name === 'NotAllowedError') paint(); else if (e.name !== 'AbortError') { box.classList.remove('wait'); paint(); say(t('noPlay')) } }) }
  function cue(i, at = 0) {
    now.i = i; reel.src = now.parts[i].url; reel.defaultPlaybackRate = speed; if (at) reel.addEventListener('loadedmetadata', () => { if (at < reel.duration) reel.currentTime = at }, { once: true });
    box.classList.add('wait'); draw(); go();
  }
  async function start(x, i) {
    const id = String(x.id), me = ++turn;
    if (now?.id === id && (i === undefined || i === now.i)) return reel.paused ? go() : reel.pause();
    remember(); let at = 0; if (i === undefined) [i, at] = heard[id] ?? [0, 0]; else if (x.quran && heard[id]?.[0] === i) at = heard[id][1];
    const set = y => ({ id, x: y, title: plain(x.title), by: byline(x), parts: parts(y), count: count(y), i });
    if (parts(x)[i]) { now = set(x); cue(i, at) }
    if ((x.num_attachments || 0) > (x.attachments ?? []).length) { const y = await whole(x).catch(() => null); if (me !== turn) return;
      if (y) { const n = parts(y); if (now?.id === id) { now.parts = n; now.count = n.length; draw() } else if (n[i]) { now = { ...set(y), count: n.length }; cue(i, at) } }
      else if (now?.id === id) { now.count = now.parts.length; draw() } else say(t('fail')) }
  }
  function step(d) {
    if (!now) return; if (d < 0 && reel.currentTime > 4) { reel.currentTime = 0; return }
    const i = now.i + d; if (now.parts[i]) { cue(i); return remember() }
    const list = [...document.querySelectorAll('.track button.pl')], at = list.findIndex(b => b.dataset.sound === now.id + ':'); list[at + d]?.click();
  }
  function shut() { remember(); reel.pause(); reel.removeAttribute('src'); reel.load(); now = null; turn++; draw() }

  for (const e of ['play', 'pause']) reel.addEventListener(e, () => { paint(); if (e === 'pause') remember() });
  reel.addEventListener('playing', () => box.classList.remove('wait')); reel.addEventListener('waiting', () => box.classList.add('wait'));
  reel.addEventListener('timeupdate', time); reel.addEventListener('durationchange', time);
  reel.addEventListener('ended', () => { if (now.parts[now.i + 1]) { cue(now.i + 1); remember() } else { remember(); paint() } });
  addEventListener('pagehide', remember);
  box.addEventListener('input', e => { if (e.target.id !== 'seek') return; sliding = true; e.target.style.setProperty('--p', e.target.value / 10 + '%'); $('#d1').textContent = clock(e.target.value / 1000 * reel.duration) });
  box.addEventListener('change', e => { if (e.target.id === 'seek') { sliding = false; reel.currentTime = e.target.value / 1000 * reel.duration } });
  box.addEventListener('click', e => { const k = e.target.closest('[data-deck]')?.dataset.deck; if (!k) return;
    if (k === 'play') reel.paused ? go() : reel.pause(); else if (k === 'shut') shut(); else if (k === 'speed') { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; keep('speed', speed); reel.playbackRate = speed; e.target.closest('button').textContent = speed + '×' } else step(k === 'next' ? 1 : -1) });
  return { start, live: (id, i) => !!now && now.id === id && now.i === i && !reel.paused, count, draw, paint, face, parts, stop: () => reel.pause(), left: id => heard[id] };
}
