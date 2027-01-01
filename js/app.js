import { SURAHS, JUZ } from './surahs.js';
import { picker } from './pick.js';
import { TEXT } from './text.js';
import { get, Q, H, L } from './api.js';
import { chapters, chapterHtml } from './duas.js';
import { player } from './player.js';
import { go as movePill, snap } from './nav.js';
import { PRIVACY, privacyText } from './privacy.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('aq-' + k)) ?? d } catch { return d } };
const keep = (k, v) => { try { localStorage.setItem('aq-' + k, JSON.stringify(v)) } catch {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = s => new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent.trim();
const nameOf = s => ui === 'ur' ? s.a : s.n;
const digits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const BISMILLAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
const KEY = { en: 'english_rwwad', it: 'italian_rwwad', ur: 'urdu_junagarhi' }, VOICE = 'https://d.quranenc.com/data/audio/english_rwwad/';

// Whole recitations, one file for each surah. `way` is the address that carries the files.
const VOICES = [
  { id: 278480, way: 'main/get-item/278480/ar', say: 'vAr', n: 'Yasser Al Dosari', u: 'یاسر الدوسری' },
  { id: 725265, way: 'main/get-item/725265/ar', say: 'vAr', n: 'Abdul Rahman Al Sudais', u: 'عبدالرحمن السدیس' },
  { id: 453973, way: 'main/get-item/453973/ar', say: 'vAr', n: 'Muhammad Ayyub', u: 'محمد ایوب' },
  { id: 243201, way: 'main/get-item/243201/ar', say: 'vEn', n: 'Abdul Basit Abdus Samad', u: 'عبدالباسط عبدالصمد' },
  { id: 293101, way: 'quran/get-recitation/293101/en', say: 'vUr', n: 'Al Sudais, Al Shuraim', u: 'السدیس، الشریم' }];

let ui = load('ui', null) || ({ it: 'it', ur: 'ur' }[navigator.language.slice(0, 2)] ?? 'en');
if (!TEXT[ui]) ui = 'en';
let tr = load('tr', ui), size = load('size', 1), voice = (VOICES.find(v => v.id === load('voice')) ?? VOICES[0]).id, saved = load('saved2', []), read = load('read', []), last = load('last', null);
let turn = 0, page = {}, toastTimer;
const t = (k, v = {}) => TEXT[ui][k].replace(/\{(\w)\}/g, (m, x) => v[x] ?? '');

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = { save: svg('<path d="M6.500 4h11v16L12 16l-5.500 4z"/>'), copy: svg('<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>'), play: svg('<path d="M8 5l11 7-11 7z"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'), mode: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor"/>') };
const say = m => { const b = $('#toast'); b.textContent = m; b.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => b.classList.remove('on'), 2400) };

/* The rosette: every section draws its contents as petals */
function petals(n, { r0 = 92, len = () => 114, href, label } = {}) {
  const a = Math.PI / n, w = Math.min(a * .86, .5), pt = (r, x) => (r * Math.sin(x)).toFixed(1) + ' ' + (-r * Math.cos(x)).toFixed(1);
  let h = '';
  for (let i = 0; i < n; i++) {
    const x = 2 * a * i, r1 = r0 + len(i), k = (r1 - r0) * .3;
    const p = `<path class="p" d="M${pt(r0, x)}C${pt(r0 + k, x - w * 1.15)} ${pt(r1 - k, x - w)} ${pt(r1, x)}C${pt(r1 - k, x + w)} ${pt(r0 + k, x + w * 1.15)} ${pt(r0, x)}Z"/>`;
    h += href ? `<a href="${href(i)}" tabindex="-1" data-tip="${esc(label(i))}">${p}</a>` : p;
  }
  return h;
}
const ring = (word, r = 80) => `<circle r="${r}" class="ring"/><text y="18" direction="rtl" style="font-size:${Math.min(60, 360 / Math.max(5, word.length))}px">${esc(word)}</text>`;
const flower = (inside, hidden) => `<svg id="rose" viewBox="-212 -212 424 424" ${hidden ? 'aria-hidden="true"' : ''}>${inside}</svg>`;
const header = (h1, lead, pic, extra = '') => `<header><div class="w"><div class="say"><h1>${h1}</h1><p>${lead}</p>${extra}</div>${pic}</div></header>`;
const failed = `<div class="msg"><p>${'{fail}'}</p><button class="btn" data-do="retry">${'{retry}'}</button></div>`;
const oops = () => failed.replace('{fail}', t('fail')).replace('{retry}', t('retry'));
const wait = () => `<p class="msg wait">${t('loading')}</p>`;
const foot = () => {
  const link = ([to, k]) => `<li><a href="${to}">${t(k)}</a></li>`, from = (k, site) => `<li><a href="https://${site.toLowerCase()}" target="_blank" rel="noopener"><bdi>${site}</bdi><small>${k}</small></a></li>`;
  const list = (k, links) => `<nav aria-label="${t(k)}"><h2>${t(k)}</h2><ul>${links.map(link).join('')}</ul></nav>`;
  return `<footer><div class="w">
    <a class="site" href="/" dir="ltr"><svg viewBox="-212 -212 424 424" aria-hidden="true">${petals(11, { r0: 62 })}</svg>al-quran.it</a><p class="about">${t('about')}</p>
    ${list('toRead', [['/', 'quran'], ['/hadith/', 'hadith'], ['/duas/', 'duas'], ['/saved/', 'saved']])}
    ${list('library', [['/library/?t=books', 'books'], ['/library/?t=articles', 'articles'], ['/audio/', 'audio'], ['/library/?t=videos', 'videos']])}
    <div class="origin"><h2>${t('disclaimer')}</h2><ul>${from(t('quran'), 'QuranEnc.com')}${from(t('hadith'), 'HadeethEnc.com')}${from(`${t('duas')}, ${t('audio')}, ${t('library')}`, 'IslamHouse.com')}</ul></div>
    <p class="maker"><span>${t('developed')} <a href="https://www.touseefahmed.com" target="_blank" rel="noopener"><bdi>Touseef Ahmed</bdi></a></span><a class="quiet" href="/privacy/">${PRIVACY[ui].title}</a><span>${t('city')}</span></p></div></footer>`;
};
const acts = (id, more = '') => `<div class="act">${more}<button class="ic" data-save="${id}" aria-pressed="${saved.some(x => x.id === id)}" aria-label="${t('save')}">${ICON.save}</button><button class="ic" data-copy="${id}" aria-label="${t('copy')}">${ICON.copy}</button></div>`;

/* ---------- Quran ---------- */
function home() {
  const max = Math.sqrt(286);
  const pic = flower(petals(114, { r0: 86, len: i => 20 + 100 * Math.sqrt(SURAHS[i].c) / max, href: i => `/surah/${i + 1}/`, label: i => `${i + 1}. ${nameOf(SURAHS[i])}` }) + ring('القرآن', 74), true);
  const quick = [[1, 0], [2, 255], [18, 0], [36, 0], [55, 0], [67, 0]];
  $('#app').innerHTML = header('Al-Quran', t('homeLead'), pic, last ? `<a class="btn light" href="/surah/${last.s}/#v${last.a}"><span>${t('go', { s: `<bdi>${nameOf(SURAHS[last.s - 1])}</bdi>`, a: last.a })}</span></a>` : '') +
    `<div id="pick"><div class="w"><form id="find" role="search"><input id="q" type="search" autocomplete="off" placeholder="${t('find')}" aria-label="${t('find')}"></form><div class="seg" role="group">${['surah', 'juz'].map(k => `<button data-look="${k}" aria-pressed="${look === k}">${t(k)}</button>`).join('')}</div></div></div>
    <main class="w home"><div class="under"><p class="quick"><span>${t('quick')}</span>${quick.map(([s, a]) => `<a href="/surah/${s}/${a ? '#v' + a : ''}">${a ? (ui === 'ur' ? 'آیت الکرسی' : 'Āyat al-Kursī') : `<bdi>${nameOf(SURAHS[s - 1])}</bdi>`}</a>`).join('')}</p><div class="city" role="group">${['all', 'makkah', 'madinah'].map(k => `<button data-city="${k}" aria-pressed="${city === k}">${k === 'all' ? '' : '<i></i>'}${t(k)}</button>`).join('')}</div></div><ol id="index"></ol></main>` + foot();
  $$('#rose .p').forEach((p, i) => p.classList.toggle('on', read.includes(i + 1)));
  $('#q').addEventListener('input', list);
  $('#find').addEventListener('submit', e => { e.preventDefault(); const a = $('#index a'); if (a) visit(a.getAttribute('href')) });
  list();
}
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f‘’'\s-]/g, '').toLowerCase();
let look = load('look', 'surah'), city = 'all';
// A small flower for each surah, one petal for each verse up to 40, drawn as a single shape to stay light.
const bloom = n => { const d = petals(Math.min(n, 40), { r0: 104, len: () => 100 }); return `<svg viewBox="-212 -212 424 424" aria-hidden="true"><path d="${[...d.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join('')}"/></svg>` };
const tile = (s, v) => `<li class="${s.m ? 'mad' : ''} ${read.includes(s.i) ? 'read' : ''}"><a href="/surah/${s.i}/${v ? '#v' + v : ''}"><span class="fl">${bloom(s.c)}<b>${s.i}</b></span><span class="nm"><b>${nameOf(s)}</b><small>${v ? t('verseOf', { a: v, n: s.c }) : `${t(s.m ? 'madinah' : 'makkah')}, ${t('verses', { n: s.c })}`}</small></span>${ui === 'ur' ? '' : `<span class="an" lang="ar" dir="rtl">${s.a}</span>`}</a></li>`;
function juzTile([s, a], i) {
  const [ns, na] = JUZ[i + 1] ?? [115, 1], es = na > 1 ? ns : ns - 1, ea = na > 1 ? na - 1 : SURAHS[es - 1].c, at = (x, y) => `<bdi>${nameOf(SURAHS[x - 1])}</bdi> ${y}`;
  return `<li class="juz"><a href="/surah/${s}/${a > 1 ? '#v' + a : ''}"><span class="fl">${bloom(8)}<b>${i + 1}</b></span><span class="nm"><b>${t('juzN', { n: i + 1 })}</b><small>${t('range', { s: at(s, a), e: es === s ? ea : at(es, ea) })}</small></span></a></li>`;
}
function list() {
  const q = $('#q').value.trim(), v = q.match(/^(\d+)\s*[:.\s]\s*(\d+)$/), f = flat(q), juz = look === 'juz' && !q;
  $('.city').hidden = juz || !!q;
  const hit = SURAHS.filter(s => v ? s.i === +v[1] && +v[2] >= 1 && +v[2] <= s.c : q ? String(s.i) === q || (f && flat(s.n).includes(f)) || s.a.includes(q) : city === 'all' || !!s.m === (city === 'madinah'));
  $('#index').innerHTML = juz ? JUZ.map(juzTile).join('') : hit.map(s => tile(s, v && v[2])).join('') || `<li class="msg">${t('none')}</li>`;
}

const mark = s => esc(s).replace(/\[(\d+)\]/g, (m, d) => `<button class="fn" data-do="note" aria-expanded="false" aria-label="${t('footnote', { n: d })}">${d}</button>`);
const verseHtml = (s, v, o = {}) => {
  const only = tr === 'ar', id = `${s}:${v.aya}`;
  return `<li id="v${v.aya}" data-n="${v.aya}"><div class="ar" lang="ar">${esc(v.arabic_text)} <span class="end">${digits(v.aya)}</span></div><div class="tr" lang="${only ? ui : tr}">${o.where ? `<a class="where" href="/surah/${s}/#v${v.aya}"><bdi>${nameOf(SURAHS[s - 1])}</bdi> ${s}:${v.aya}</a>` : ''}${only ? '' : `<p>${mark(v.translation)}</p>${v.footnotes ? `<p class="note" hidden>${esc(v.footnotes)}</p>` : ''}`}${acts(id, tr === 'en' ? `<button class="ic" data-play="${id}" aria-label="${t('listen')}">${ICON.play}</button>` : '')}</div></li>`;
};
// Under the verses: the translation, its version and the source, as QuranEnc asks. The version comes from the source as well.
const srcLine = () => `<p class="from" id="src">${t('source')}: <a href="https://quranenc.com" dir="ltr">QuranEnc.com</a></p>`;
async function credit(me) {
  page.source = 'QuranEnc.com'; if (tr === 'ar') return;
  const key = KEY[tr], m = (await get(`${Q}/translations/list/${tr}`).catch(() => null))?.translations?.find(x => x.key === key) ??
    await get(`${Q}/translations/updates?key=${key}`).then(r => r?.version && { title: 'Rowwad Translation Center', version: r.version }).catch(() => null); // the list has no Italian yet
  if (!m || me !== turn || !$('#src')) return;
  page.source = `QuranEnc.com, ${m.title}, version ${m.version}`;
  $('#src').innerHTML = `<bdi>${esc(m.title)}</bdi>, ${t('version')} ${esc(m.version)}. ${t('source')}: <a href="https://quranenc.com" dir="ltr">QuranEnc.com</a>`;
}

const tools = () => `<div id="tools"><div class="w"><svg id="mini" viewBox="-212 -212 424 424" aria-hidden="true"></svg><div id="where"></div><div id="lang" role="group" aria-label="${t('translation')}">${[['en', 'English'], ['it', 'Italiano'], ['ur', 'اردو'], ['ar', 'العربية']].map(([k, n]) => `<button data-tr="${k}" lang="${k}" aria-pressed="${tr === k}">${n}</button>`).join('')}</div><button class="ic" data-do="less" aria-label="${t('smaller')}" ${size <= .85 ? 'disabled' : ''}>A</button><button class="ic big" data-do="more" aria-label="${t('larger')}" ${size >= 1.45 ? 'disabled' : ''}>A</button></div></div>`;

async function surah(n, me) {
  const s = SURAHS[n - 1], p = n > 1 && SURAHS[n - 2], x = n < 114 && SURAHS[n], shape = petals(s.c);
  page = { surah: n };
  $('#app').innerHTML = header(`<bdi>${nameOf(s)}</bdi>`, t('surahLead', { i: n, p: t(s.m ? 'madinah' : 'makkah'), n: s.c }), flower(shape + ring(s.a), true), hearBox(n) + `<a class="all" href="/" data-from="${n}">${svg('<path d="M19 12H5M11 6l-6 6 6 6"/>')}<span>${t('allSurahs')}</span></a>`) + tools() +
    `<main class="w"><div id="body">${wait()}</div><div id="pn">${p ? `<a href="/surah/${p.i}/"><small>${t('prev')}</small><bdi>${nameOf(p)}</bdi></a>` : '<span></span>'}${x ? `<a href="/surah/${x.i}/"><small>${t('next')}</small><bdi>${nameOf(x)}</bdi></a>` : ''}</div></main>` + foot();
  $('#mini').innerHTML = shape; page.p1 = $$('#rose .p'); page.p2 = $$('#mini .p');
  reciter().catch(() => {}); // ready before the button is pressed
  const verse = +location.hash.slice(2) || 0;
  let data;
  try { data = (await get(`${Q}/translation/sura/${KEY[tr] || KEY.en}/${n}`)).result; if (!data?.length) throw 0 } catch { if (me === turn) $('#body').innerHTML = oops(); return }
  if (me !== turn) return;
  page.verses = data;
  $('#body').innerHTML = (n === 1 || n === 9 ? '' : `<div id="bis" lang="ar" dir="rtl">${BISMILLAH}</div>`) + `<ol id="list" class="${tr === 'ar' ? 'only' : ''}">${data.map(v => verseHtml(n, v)).join('')}</ol>${srcLine()}`;
  page.rows = $$('#list>li');
  if (verse) { await document.fonts.ready; $('#v' + verse)?.scrollIntoView({ behavior: 'instant' }) }
  track(); credit(me);
}
let ticking = 0;
function track() {
  ticking = 0; if (!page.rows) return;
  const n = page.rows.length, line = innerHeight * .45; let lo = 0, hi = n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; page.rows[m].getBoundingClientRect().top < line ? lo = m : hi = m - 1 }
  const end = page.rows[n - 1].getBoundingClientRect().bottom < innerHeight - 60, cur = end ? n : lo + 1;
  if (cur === page.cur && end === page.end) return; page.cur = cur; page.end = end;
  $('#where').textContent = t('verseOf', { a: cur, n });
  for (const set of [page.p1, page.p2]) set.forEach((p, i) => { p.classList.toggle('on', i < cur - 1); p.classList.toggle('now', i === cur - 1) });
  if (scrollY > 200) keep('last', last = { s: page.surah, a: cur });
  if (end && !read.includes(page.surah)) keep('read', read = [...read, page.surah]);
}
addEventListener('scroll', () => { if (!ticking) ticking = requestAnimationFrame(track) }, { passive: true });

/* Listening: the recorded translation, verse after verse */
const audio = new Audio(); let playing = null;
function paintPlay() { $$('[data-play]').forEach(b => { const on = b.dataset.play === playing; b.innerHTML = on ? ICON.pause : ICON.play; b.setAttribute('aria-label', t(on ? 'pause' : 'listen')); b.closest('li').classList.toggle('playing', on) }) }
function play(id) {
  if (!id || playing === id) { audio.pause(); playing = null; return paintPlay() }
  playing = id; const [s, a] = id.split(':'); audio.src = VOICE + s.padStart(3, 0) + a.padStart(3, 0) + '.mp3';
  deck.stop(); audio.play().catch(e => { if (e.name !== 'AbortError' && playing === id) { playing = null; paintPlay(); say(t('fail')) } }); paintPlay();
}
audio.addEventListener('ended', () => { const [s, a] = playing.split(':').map(Number), next = page.surah === s && $('#v' + (a + 1)); if (!next) return play(null); play(`${s}:${a + 1}`); next.scrollIntoView({ block: 'center' }) });

/* ---------- Hadith ---------- */
const hadithFrom = () => `<p class="from">${t('source')}: <a href="https://hadeethenc.com/${ui}" dir="ltr">HadeethEnc.com</a></p>`;
const hadithRow = h => `<li><a href="/hadith/?h=${esc(h.id)}">${esc(h.title)}</a></li>`;
async function hadith(q, me) {
  const id = q.get('h'), cat = q.get('c'), phrase = q.get('q');
  const box = `<form id="find" role="search"><input id="q" type="search" value="${esc(phrase)}" placeholder="${t('hadithFind')}" aria-label="${t('hadithFind')}"><button class="btn">${t('search')}</button></form>`;
  const rose = roots => flower(petals(7, { href: i => `/hadith/?c=${roots?.[i]?.id ?? i + 1}`, label: i => roots?.[i]?.title ?? '' }) + ring('الحديث'), true);
  if (id) {
    $('#app').innerHTML = `<main class="w narrow"><a class="back" href="/hadith/">${t('topics')}</a><div id="body">${wait()}</div></main>` + foot();
    let h; try { h = await get(`${H}/hadeeths/one?language=${ui}&id=${encodeURIComponent(id)}`); if (!h?.hadeeth) throw 0 } catch { if (me === turn) $('#body').innerHTML = oops(); return }
    if (me !== turn) return; page = { hadith: h };
    document.title = `${h.title} | Al-Quran`;
    $('#body').innerHTML = `<article><p class="har" lang="ar" dir="rtl">${esc(h.hadeeth_ar)}</p><h1 class="ht">${esc(h.hadeeth)}</h1><dl><div><dt>${t('grade')}</dt><dd>${esc(h.grade)}</dd></div><div><dt>${t('narrated')}</dt><dd>${esc(h.attribution)}</dd></div></dl>${acts('h' + h.id)}<h2>${t('explanation')}</h2><p class="long">${esc(h.explanation?.trim())}</p>${h.hints?.length ? `<h2>${t('lessons')}</h2><ul>${h.hints.map(x => `<li>${esc(x.trim())}</li>`).join('')}</ul>` : ''}<p class="from">${t('source')}: <a href="https://hadeethenc.com/${ui}/browse/hadith/${esc(h.id)}" dir="ltr">HadeethEnc.com</a></p></article>`;
    return;
  }
  $('#app').innerHTML = header(t('hadith'), t('hadithLead'), rose()) + `<main class="w">${box}<div id="body">${wait()}</div></main>` + foot();
  $('#find').addEventListener('submit', e => { e.preventDefault(); const v = $('#q').value.trim(); v.length < 3 ? say(t('short')) : visit('/hadith/?q=' + encodeURIComponent(v.slice(0, 120))) });
  try {
    if (phrase) {
      const r = await get(`${H}/hadeeths/search?language=${ui}&phrase=${encodeURIComponent(phrase)}`), list = Array.isArray(r) ? r : r?.data ?? [];
      if (me !== turn) return;
      $('#body').innerHTML = `<a class="back" href="/hadith/">${t('topics')}</a><h2>${list.length ? t('results', { n: list.length }) : t('noResults')}</h2><ul class="rows">${list.map(hadithRow).join('')}</ul>${list.length ? hadithFrom() : ''}`; return;
    }
    const all = await get(`${H}/categories/list?language=${ui}`), tops = all.filter(c => !c.parent_id);
    if (me !== turn) return;
    const old = $('#rose'); old.outerHTML = rose(tops);
    if (!cat) { $('#body').innerHTML = `<ul class="topics">${tops.map(c => `<li><a href="/hadith/?c=${esc(c.id)}"><b>${esc(c.title)}</b><span>${esc(c.hadeeths_count)}</span></a></li>`).join('')}</ul>`; return }
    const c = all.find(x => x.id === cat), subs = all.filter(x => x.parent_id === cat && +x.hadeeths_count), up = all.find(x => x.id === c?.parent_id);
    $$('#rose a').forEach((a, i) => { let r = c; while (r?.parent_id) r = all.find(x => x.id === r.parent_id); a.firstChild.classList.toggle('now', tops[i]?.id === r?.id) });
    $('#body').innerHTML = `<a class="back" href="/hadith/${up ? '?c=' + up.id : ''}">${up ? esc(up.title) : t('topics')}</a><h2>${esc(c?.title)}</h2>${subs.length ? `<div class="subs">${subs.map(x => `<a href="/hadith/?c=${esc(x.id)}">${esc(x.title)} <span>${esc(x.hadeeths_count)}</span></a>`).join('')}</div>` : ''}<ul class="rows" id="rows"></ul><div id="moreBox"></div>${hadithFrom()}`;
    await pages(me, p => get(`${H}/hadeeths/list?language=${ui}&category_id=${encodeURIComponent(cat)}&page=${p}&per_page=20`).then(r => ({ html: (r?.data ?? []).map(hadithRow).join(''), last: r?.meta?.last_page ?? 1 })));
  } catch { if (me === turn) $('#body').innerHTML = oops() }
}
async function pages(me, fetchPage) {
  let p = 1; const next = async () => { $('#moreBox').innerHTML = wait(); let r; try { r = await fetchPage(p) } catch { if (me === turn) $('#moreBox').innerHTML = `<button class="btn" data-do="page">${t('retry')}</button>`; return }
    if (me !== turn) return; $('#rows').insertAdjacentHTML('beforeend', r.html); watchCards(); deck.paint(); $('#moreBox').innerHTML = p < r.last ? `<button class="btn" data-do="page">${t('more')}</button>` : r.html || p > 1 ? '' : `<p class="msg">${t('empty')}</p>`; p++ };
  page.next = next; await next();
}

/* ---------- Library ---------- */
const TYPES = ['books', 'articles', 'audios', 'videos'], shelf = k => k === 'audios' ? '/audio/' : `/library/?t=${k}`;
const safe = u => /^https:\/\//.test(u) ? esc(u) : '#';
/* Recordings: one row each, with the parts of a series folded under it */
const sounds = new Map();
// Lists carry only the first ten files of an item. The whole item has them all.
const whole = x => (x.num_attachments || 0) > (x.attachments ?? []).length ? get(`${L}/main/get-item/${+x.id}/${x.source_language || ui}/json`).then(y => { if (!y?.attachments) throw 0; return { ...x, attachments: y.attachments } }) : Promise.resolve(x);
const partRow = (x, f, i) => `<li><button data-sound="${esc(x.id)}:${i}"><i>${i + 1}</i><span dir="auto">${esc(x.quran ? `${nameOf(SURAHS[i])}` : plain(f.description) || plain(x.title))}</span></button><a href="${safe(f.url)}" target="_blank" rel="noopener" aria-label="${t('open')} ${i + 1}" dir="ltr">${esc(f.size)}</a></li>`;
function recording(x) {
  const files = x.attachments ?? [], parts = deck.parts(x), n = deck.count(x), v = x.quran && VOICES.find(y => y.id === x.id), title = v ? voiceName(v) : plain(x.title), about = plain(x.description), by = v ? t(v.say) : byline(x), f = files[0];
  if (!f) return ''; sounds.set(String(x.id), x);
  const left = deck.left(x.id), other = files.filter(g => !parts.includes(g));
  return `<li class="track" data-id="${esc(x.id)}">${n ? `<button class="pl" data-sound="${esc(x.id)}:">${deck.face(n)}<span class="go"></span></button>` : `<span class="pl none">${deck.face(6)}</span>`}
    <div class="tx"><h3 dir="auto">${esc(title)}</h3>${by ? `<p class="by" dir="auto">${esc(by)}</p>` : ''}${bare(about) && bare(about) !== bare(title) ? `<p class="ab" dir="auto">${esc(about)}</p>` : ''}
    <p class="meta">${left ? `<span class="left">${x.quran ? `${nameOf(SURAHS[left[0]])} <bdi>${clock(left[1])}</bdi>` : t(n > 1 ? 'resume' : 'resume1', { a: left[0] + 1, b: clock(left[1]) })}</span>` : ''}${n === 1 ? `<a href="${safe(parts[0].url)}" target="_blank" rel="noopener">${t('open')} <bdi>${esc(parts[0].extension_type)} ${esc(parts[0].size)}</bdi></a>` : ''}${other.slice(0, 3).map(g => `<a href="${safe(g.url)}" target="_blank" rel="noopener">${t('open')} <bdi>${/^link$/i.test(g.extension_type) ? esc(new URL(g.url, location).hostname) : `${esc(g.extension_type)} ${parseFloat(g.size) ? esc(g.size) : ''}`}</bdi></a>`).join('')}${x.quran ? fromVoice(x.id) : from(x, 'audios')}</p>
    ${n > 1 ? `<details data-parts="${esc(x.id)}"><summary>${t(x.quran ? 'surahs' : 'parts', { n })}</summary><ol class="parts-list"></ol></details>` : ''}</div></li>`;
}
document.addEventListener('toggle', async e => { const d = e.target, id = d.dataset?.parts; if (!id || !d.open || d.dataset.full) return; const x = sounds.get(id), ol = d.querySelector('ol'); if (!x) return;
  const show = y => { ol.innerHTML = deck.parts(y).map((f, i) => partRow(y, f, i)).join(''); deck.paint() }; show(x);
  try { const y = await whole(x); sounds.set(id, y); d.dataset.full = 1; if (y !== x) show(y) } catch { say(t('fail')) } }, true);
/* Videos: a grid of pictures and titles, and a page to watch one */
const from = (x, type) => `<a class="from" href="https://islamhouse.com/${x.source_language || ui}/${type}/${+x.id || ''}/" target="_blank" rel="noopener">${t('source')}: <bdi>IslamHouse.com</bdi></a>`; // the page of the item, as IslamHouse asks
const isVideo = f => /mp4/i.test(f.extension_type) || /\.mp4$/i.test(f.url);
const byline = x => [...new Set((x.prepared_by ?? []).filter(p => p.title && p.kind !== 'source' && p.kind !== 'reviewer').map(p => p.title))].join(', ');
const known = new Map(); // videos already listed, so the watch page opens at once
const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = String(s % 60).padStart(2, 0); return h ? `${h}:${String(m).padStart(2, 0)}:${z}` : `${m}:${z}` };
function card(x) {
  const clips = (x.attachments ?? []).filter(isVideo); if (!clips.length) return '';
  known.set(String(x.id), x);
  return `<li class="card"><a href="/library/?t=videos&v=${esc(x.id)}"><span class="th" data-clip="${safe(clips[0].url)}"><svg viewBox="-212 -212 424 424" aria-hidden="true">${petals(11)}</svg>${x.image ? `<img src="${safe(x.image)}" alt="" loading="lazy">` : ''}<span class="len">${clips.length > 1 ? t('parts', { n: Math.max(clips.length, x.num_attachments || 0) }) : ''}</span></span><b>${esc(plain(x.title))}</b><small>${esc(byline(x))}</small></a>${from(x, 'videos')}</li>`;
}
// The source often lists a picture that does not exist. Then a frame of the video itself is shown. The length comes from the video too.
const watcher = new IntersectionObserver(list => list.forEach(e => {
  if (!e.isIntersecting) return; const th = e.target; watcher.unobserve(th); if (navigator.connection?.saveData) return;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true');
  v.onloadedmetadata = () => { const l = th.querySelector('.len'); if (l && !l.textContent && isFinite(v.duration)) l.textContent = clock(v.duration); if (th.querySelector('img')) { v.removeAttribute('src'); v.load(); v.remove() } else v.currentTime = Math.min(v.duration * .12, 25) };
  v.onseeked = () => v.classList.add('on'); v.onerror = () => v.remove();
  v.src = th.dataset.clip; th.querySelector('svg').after(v);
}), { rootMargin: '200px' });
const watchCards = () => $$('.th:not([data-seen])').forEach(th => { th.dataset.seen = 1;
  const img = th.querySelector('img'), begin = () => watcher.observe(th); if (!img) return begin();
  const judge = () => { if (!img.naturalWidth || img.naturalHeight > img.naturalWidth) img.remove(); else img.classList.add('on'); begin() };
  img.complete && img.naturalWidth ? judge() : (img.onload = img.onerror = judge) });
document.addEventListener('error', e => { if (e.target.matches?.('.jacket img')) e.target.remove() }, true);

// Articles have no picture at the source, so each gets a cover drawn from its title. Its place in the grid picks the colour, its number the flower.
const bare = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function article(x, i) {
  const files = x.attachments ?? [], f = files[0], title = plain(x.title), about = plain(x.description), by = byline(x), n = +x.id || 0;
  if (!f) return '';
  const kind = f => `<bdi>${esc(f.extension_type)}${parseFloat(f.size) ? ' ' + esc(f.size) : ''}</bdi>`, long = title.length > 90 ? 'xl' : title.length > 48 ? 'l' : '';
  return `<li class="card art"><a href="${safe(f.url)}" target="_blank" rel="noopener"><span class="cover c${i % 4} ${long}"><svg viewBox="-212 -212 424 424" aria-hidden="true">${petals(6 + n % 7, { r0: 60, len: () => 150 })}</svg><b dir="auto">${esc(title)}</b></span>${by ? `<small>${esc(by)}</small>` : ''}${about && bare(about) !== bare(title) ? `<span class="ab" dir="auto">${esc(about)}</span>` : ''}<span class="kind"><u>${t('open')}</u> ${kind(f)}</span></a>${files.length > 1 ? `<details><summary>${t('files', { n: files.length })}</summary>${files.map(g => `<a class="file" href="${safe(g.url)}" target="_blank" rel="noopener"><span>${esc(plain(g.description)) || t('open')}</span> ${kind(g)}</a>`).join('')}</details>` : ''}${from(x, 'articles')}</li>`;
}

// Books: the drawn cover is always there, and the real one covers it once it has loaded.
const widest = s => Math.max(5, ...s.split(/[\s-]+/).map(w => [...w].reduce((n, c) => n + (/\p{Lu}/u.test(c) ? .78 : .58), 0))); // width of the longest word, in ems
function book(x, i) {
  const files = x.attachments ?? [], f = files[0], title = plain(x.title), by = byline(x), n = +x.id || 0;
  if (!f) return '';
  const kind = f => `<bdi>${esc(f.extension_type)}${parseFloat(f.size) ? ' ' + esc(f.size) : ''}</bdi>`, long = title.length > 90 ? 'xl' : title.length > 45 ? 'l' : '';
  return `<li class="card book"><a href="${safe(f.url)}" target="_blank" rel="noopener"><span class="jacket c${i % 4} ${long}" aria-hidden="true"><span dir="auto" style="--w:${widest(title).toFixed(1)}">${esc(title)}</span><svg viewBox="-212 -212 424 424">${petals(6 + n % 7, { r0: 60, len: () => 150 })}</svg>${x.image ? `<img src="${safe(x.image)}" alt="" loading="lazy">` : ''}</span><b dir="auto">${esc(title)}</b>${by ? `<small>${esc(by)}</small>` : ''}<span class="kind"><u>${t('open')}</u> ${kind(f)}</span></a>${files.length > 1 ? `<details><summary>${t('files', { n: files.length })}</summary>${files.map(g => `<a class="file" href="${safe(g.url)}" target="_blank" rel="noopener"><span>${esc(plain(g.description)) || t('open')}</span> ${kind(g)}</a>`).join('')}</details>` : ''}${from(x, 'books')}</li>`;
}
document.addEventListener('load', e => { const m = e.target; if (m.matches?.('.jacket img')) m.naturalWidth > m.naturalHeight * 1.1 ? m.remove() : m.classList.add('on') }, true);

const videoPage = p => get(`${L}/main/videos/${ui}/${ui}/${p}/24/json`);
async function watch(id, me) {
  $('#app').innerHTML = `<main class="w wide"><a class="back" href="/library/?t=videos">${t('allVideos')}</a><div id="body">${wait()}</div></main>` + foot();
  let x = known.get(id);
  try { if (!x) { x = await get(`${L}/main/get-item/${encodeURIComponent(id)}/${ui}/json`); if (!x?.attachments) throw 0 } else x = await whole(x).catch(() => x) } catch { if (me === turn) $('#body').innerHTML = oops(); return }
  if (me !== turn) return;
  const clips = x.attachments.filter(isVideo), other = x.attachments.filter(f => !isVideo(f)), title = plain(x.title), about = plain(x.description);
  document.title = `${title} | Al-Quran`;
  $('#body').innerHTML = `<div class="watch"><div><video id="player" controls autoplay playsinline src="${safe(clips[0]?.url)}"></video><h1 class="ht">${esc(title)}</h1><p class="by">${esc(byline(x))}</p>${from(x, 'videos')}${clips.length > 1 ? `<ol class="parts">${clips.map((f, i) => `<li><button data-part="${safe(f.url)}" aria-pressed="${!i}">${i + 1}. ${esc(plain(f.description) || title)}</button></li>`).join('')}</ol>` : ''}${about && about !== title ? `<p class="long">${esc(about)}</p>` : ''}<p>${[...(clips.length === 1 ? clips : []), ...other].map(f => `<a class="file" href="${safe(f.url)}" target="_blank" rel="noopener"><span>${t('open')}</span> <bdi>${esc(f.extension_type)} ${esc(f.size)}</bdi></a>`).join('')}</p></div><aside><h2>${t('moreVideos')}</h2><ul class="cards side" id="rows"></ul></aside></div>`;
  let list = [...known.values()].filter(k => String(k.id) !== id && k.source_language === ui);
  if (list.length < 8) list = ((await videoPage(1).catch(() => null))?.data ?? []).filter(k => String(k.id) !== id);
  if (me !== turn) return; const at = Math.max(0, [...known.keys()].indexOf(id));
  $('#rows').innerHTML = [...list.slice(at), ...list.slice(0, at)].slice(0, 12).map(card).join(''); watchCards();
}

async function library(q, me) {
  const type = TYPES.includes(q.get('t')) ? q.get('t') : 'books', videos = type === 'videos', draw = { books: book, articles: article, videos: card }[type];
  if (videos && q.get('v')) return watch(q.get('v'), me);
  // Twenty four pages in four groups, one group for each part of the library; the open one is white.
  const shelves = flower(petals(24, { r0: 90, len: i => [62, 88, 116, 116, 88, 62][i % 6], href: i => shelf(TYPES[i / 6 | 0]), label: i => t(TYPES[i / 6 | 0]) }) + ring('المكتبة', 76), true);
  $('#app').innerHTML = header(t('library'), t('libraryLead'), shelves) +
    `<main class="w wide"><div class="tabs">${TYPES.map(k => `<a href="${shelf(k)}" ${k === type ? 'aria-current="page"' : ''}>${t(k)} <span data-count="${k}"></span></a>`).join('')}</div><ul class="cards ${type === 'books' ? 'shelf' : ''}" id="rows"></ul><div id="moreBox"></div></main>` + foot();
  $$('#rose .p').forEach((p, i) => p.classList.toggle('now', TYPES[i / 6 | 0] === type));
  get(`${L}/main/sitecontent/${ui}/${ui}/json`).then(r => { if (me === turn && Array.isArray(r)) r.forEach(b => { const e = $(`[data-count=${b.block_name}]`); if (e) e.textContent = b.items_count }) }).catch(() => {});
  await pages(me, p => (videos ? videoPage(p) : get(`${L}/main/${type}/${ui}/${ui}/${p}/24/json`)).then(r => ({ html: (r?.data ?? []).map(draw).join(''), last: r?.links?.pages_number ?? 1 })));
}

/* ---------- Audio ---------- */
const voiceName = v => ui === 'ur' ? v.u : v.n, fromVoice = id => `<a class="from" href="https://islamhouse.com/ar/quran/${id}/" target="_blank" rel="noopener">${t('source')}: <bdi>IslamHouse.com</bdi></a>`;
// The files of one voice. They are used only when there is one for every surah, in order.
async function reciter(id = voice) {
  const v = VOICES.find(x => x.id === id) ?? VOICES[0], kept = sounds.get(String(v.id)); if (kept) return kept;
  const files = (await get(`${L}/${v.way}/json`))?.attachments ?? [];
  if (files.length !== 114 || !files.every((f, i) => /^https:/.test(f.url) && f.url.slice(f.url.lastIndexOf('/')).includes(String(i + 1).padStart(3, 0)))) throw new Error('incomplete');
  const x = { id: v.id, quran: 1, title: v.n, description: '', prepared_by: [], attachments: files }; sounds.set(String(v.id), x); return x;
}
const hearBox = n => `<div class="hear"><button class="btn light" data-hear="${n}"></button>${picker({ id: 'voice', label: t('voice'), value: voice, items: VOICES.map(v => ({ value: v.id, name: voiceName(v), note: t(v.say) })), icon: svg, mark: `<svg class="tick" viewBox="-100 -100 200 200" aria-hidden="true">${petals(12, { r0: 44, len: () => 52 })}<circle r="56"/><path d="M-24 2l16 17 32-36"/></svg>` })}</div>`;
async function hear(n) { try { deck.start(sounds.get(String(voice)) ?? await reciter(), n - 1) } catch { say(t('fail')) } }
document.addEventListener('change', e => { if (e.target.id !== 'voice') return; const old = String(voice), n = +$('[data-hear]').dataset.hear, live = deck.live(old, n - 1);
  keep('voice', voice = +e.target.value); if (live) hear(n); else reciter().catch(() => {}); deck.paint() });
const LEFT_OUT = /afas[iy]|عفاس/i; // a reciter this site does not carry
async function audioPage(q, me) {
  const waves = flower(petals(30, { r0: 88, len: i => 34 + 88 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .6)) }) + ring('التلاوة', 74), true), all = ['en', 'ur', 'it'], l = all.includes(q.get('l')) ? q.get('l') : ui;
  $('#app').innerHTML = header(t('audio'), t('audioLead'), waves) + `<main class="w"><h2>${t('recite')}</h2><ul class="tracks" id="voices">${VOICES.every(v => sounds.has(String(v.id))) ? VOICES.map(v => recording(sounds.get(String(v.id)))).join('') : wait()}</ul>
    <div class="split"><h2>${t('talks')}</h2><div class="seg">${[['en', 'English'], ['ur', 'اردو'], ['it', 'Italiano']].map(([k, n]) => `<a href="/audio/?l=${k}" ${k === l ? 'aria-current="page"' : ''}><span lang="${k}">${n}</span> <small data-n="${k}"></small></a>`).join('')}</div></div><ul class="tracks" id="rows"></ul><div id="moreBox"></div></main>` + foot();
  for (const k of all) get(`${L}/main/sitecontent/${k}/${k}/json`).then(r => { const e = $(`[data-n=${k}]`); if (me === turn && e) e.textContent = r.find(b => b.block_name === 'audios')?.items_count ?? '' }).catch(() => {});
  Promise.allSettled(VOICES.map(v => reciter(v.id))).then(r => { if (me !== turn) return; $('#voices').innerHTML = r.map(x => x.value ? recording(x.value) : '').join('') || oops(); deck.paint() });
  // Italian has a single recording at the source, so the English ones follow it, under their own heading.
  const more = l === 'it', list = (k, p) => get(`${L}/main/audios/${k}/${k}/${p}/20/json`).then(r => ({ html: (r?.data ?? []).filter(x => !LEFT_OUT.test(JSON.stringify([x.title, x.prepared_by]))).map(recording).join(''), last: r?.links?.pages_number ?? 1 }));
  await pages(me, async p => { if (!more) return list(l, p); const e = await list('en', p); return p > 1 ? e : { html: (await list('it', 1)).html + `<li class="also"><h3>${t('also')}</h3></li>` + e.html, last: e.last } });
}

/* ---------- Duas ---------- */
const HISN = { en: 2846907, it: 2829400, ur: 2846918 }, NEAR = [['mattino e alla sera', 'Mattino e sera'], ['prima di dormire', 'Prima di dormire'], ['risveglio', 'Al risveglio'], ['per il viaggio', 'In viaggio'], ['preoccupazione', 'Preoccupazione'], ['prima dei pasti', 'Prima dei pasti']];
let hisn = null; // the Italian book, once it has been cut into chapters
async function duas(q, me) {
  const d = +q.get('d'), n = hisn?.list.length || 136, full = ui === 'it', page1 = `https://islamhouse.com/${ui}/books/${HISN[ui]}/`;
  const rose = full && !d ? flower(petals(n, { r0: 84, len: i => [92, 60, 116, 74][i % 4], href: i => `/duas/?d=${i + 1}`, label: i => hisn?.list[i]?.title ?? '' }) + ring('الدعاء', 72), true) : flower(petals(33, { r0: 84, len: i => [92, 62, 116][i % 3] }) + ring('الدعاء', 72), true);
  $('#app').innerHTML = (full && d ? '' : header(t('duas'), t('duasLead'), rose)) + `<main class="w ${full && d ? 'narrow' : ''}">${full && d ? `<a class="back" href="/duas/">${t('allDuas')}</a>` : ''}<div id="body">${wait()}</div></main>` + foot();
  let x; try { x = await get(`${L}/main/get-item/${HISN[ui]}/${ui}/json`); if (!x?.attachments) throw 0; if (full && !hisn) { const c = chapters(x.full_description ?? ''); if (c.list.length) hisn = c } } catch { if (me === turn) $('#body').innerHTML = oops(); return }
  if (me !== turn) return;
  const by = `<p class="from">${esc(plain(x.title))}. ${t('source')}: <a href="${page1}" target="_blank" rel="noopener" dir="ltr">IslamHouse.com</a></p>`;
  if (!full || !hisn) { const f = x.attachments[0];
    $('#body').innerHTML = `<div class="hisn"><ul class="cards shelf">${book(x, 3)}</ul><div><h2>${esc(plain(x.title))}</h2><p>${esc(byline(x))}</p><p>${t('duasPdf')}</p>${f ? `<a class="btn" href="${safe(f.url)}" target="_blank" rel="noopener">${t('openBook')} <bdi>${esc(f.extension_type)} ${esc(f.size)}</bdi></a>` : ''}</div></div>`; return }
  const { list, notes } = hisn, c = list[d - 1];
  if (c) {
    document.title = `${c.title} | Al-Quran`; const near = (i, k) => list[i] ? `<a href="/duas/?d=${i + 1}"><small>${t(k)}</small>${esc(list[i].title)}</a>` : '<span></span>';
    $('#body').innerHTML = `<article class="dua"><h1 class="ht">${esc(c.title)}</h1>${chapterHtml(c, notes, n => t('footnote', { n }))}</article>${by}<div id="pn">${near(d - 2, 'prevDua')}${near(d, 'nextDua')}</div>`; return;
  }
  const quick = NEAR.map(([w, label]) => { const i = list.findIndex(c => c.title.includes(w)); return i < 0 ? '' : `<a href="/duas/?d=${i + 1}">${label}</a>` }).join('');
  $('#body').innerHTML = `<form id="find" role="search"><input id="q" type="search" autocomplete="off" placeholder="${t('duasFind')}" aria-label="${t('duasFind')}"></form><p class="quick"><span>${t('quick')}</span>${quick}</p><ul class="rows two" id="rows"></ul>${by}`;
  const show = () => { const f = flat($('#q').value); $('#rows').innerHTML = list.map((c, i) => f && !flat(c.title).includes(f) ? '' : `<li><a href="/duas/?d=${i + 1}">${esc(c.title)}</a></li>`).join('') || `<li class="msg">${t('duasNone')}</li>` };
  $('#q').addEventListener('input', show); $('#find').addEventListener('submit', e => { e.preventDefault(); const a = $('#rows a'); if (a) visit(a.getAttribute('href')) }); show();
  $$('#rose a').forEach((a, i) => { if (list[i]) a.dataset.tip = list[i].title });
}

/* ---------- Saved ---------- */
async function savedPage(me) {
  if (!saved.length) { $('#app').innerHTML = `<main class="w narrow"><div class="msg"><h1 class="ht">${t('savedEmpty')}</h1><p>${t('savedHelp')}</p><a class="btn" href="/">${t('toQuran')}</a></div></main>` + foot(); return }
  $('#app').innerHTML = tools() + `<main class="w"><div id="body">${wait()}</div></main>` + foot(); $('#mini').remove();
  const V = saved.filter(x => x.id[0] !== 'h'), hs = saved.filter(x => x.id[0] === 'h');
  const got = await Promise.all(V.map(x => { const [s, a] = x.id.split(':'); return get(`${Q}/translation/aya/${KEY[tr] || KEY.en}/${s}/${a}`).then(r => [+s, r.result]).catch(() => null) }));
  if (me !== turn) return; page = { verses: got.filter(Boolean).map(g => g[1]) };
  $('#body').innerHTML = (hs.length ? `<h2>${t('hadith')}</h2><ul class="rows">${hs.map(h => hadithRow({ id: h.id.slice(1), title: h.title })).join('')}</ul>` : '') + (got.length ? `<ol id="list" class="${tr === 'ar' ? 'only' : ''}">${got.filter(Boolean).map(([s, v]) => verseHtml(s, v, { where: 1 })).join('')}</ol>${srcLine()}` : '') + (got.includes(null) ? oops() : '');
  if (V.length) credit(me);
}

const deck = player({ surah: i => nameOf(SURAHS[i]), voiceOf: id => { const v = VOICES.find(x => x.id === +id); return v ? `${voiceName(v)}. ${t(v.say)}` : '' }, t, esc, plain, load, keep, say, clock, icon: svg, petals, byline, whole, quiet: () => { play(null); $$('video').forEach(v => v.muted || v.pause()) } });

/* ---------- Pages and clicks ---------- */
const place = p => p.startsWith('/hadith') ? 'hadith' : p.startsWith('/library') ? 'library' : p.startsWith('/audio') ? 'audio' : p.startsWith('/duas') ? 'duas' : p.startsWith('/saved') ? 'saved' : p.startsWith('/privacy') ? 'privacy' : 'quran';
function render() {
  if (location.pathname.startsWith('/library') && /[?&]t=audios\b/.test(location.search)) history.replaceState(null, '', '/audio/'); // the old address
  const me = ++turn, path = location.pathname, q = new URLSearchParams(location.search), sec = place(path), n = +path.match(/^\/surah\/(\d+)/)?.[1];
  page = {}; play(null); $$('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load() }); watcher.disconnect();
  root.lang = ui; root.dir = TEXT[ui].dir; document.body.dataset.sec = sec; root.style.setProperty('--s', size);
  $('#lng').value = ui; $('#lng').setAttribute('aria-label', t('language')); $('#mode').setAttribute('aria-label', t('theme')); $('#keepers').setAttribute('aria-label', t('saved'));
  $$('#nav a').forEach(a => { a.lastElementChild.textContent = t(a.dataset.v); a.dataset.v === sec ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') });
  document.title = n >= 1 && n <= 114 ? `${SURAHS[n - 1].n}, surah ${n} | Al-Quran` : sec === 'quran' ? 'Al-Quran' : `${sec === 'privacy' ? PRIVACY[ui].title : t(sec)} | Al-Quran`;
  if (sec === 'hadith') hadith(q, me); else if (sec === 'library') library(q, me); else if (sec === 'audio') audioPage(q, me); else if (sec === 'duas') duas(q, me); else if (sec === 'saved') savedPage(me); else if (sec === 'privacy') $('#app').innerHTML = header(PRIVACY[ui].title, PRIVACY[ui].lead, '') + `<main class="w">${privacyText(ui)}</main>` + foot(); else if (n >= 1 && n <= 114) surah(n, me); else home();
  movePill(); deck.draw();
}
function visit(url) {
  // Changing the tab leaves the tabs where they are on the screen.
  const find = () => $('.tabs, .split'), top = () => find().getBoundingClientRect().top, stay = find() && /^\/(library\/\?t=|audio\/\?l=)/.test(url) && !url.includes('v='), was = stay && Math.max(top(), $('#top').getBoundingClientRect().bottom + 8);
  history.pushState(null, '', url); if (!location.hash && !stay) scrollTo({ top: 0, behavior: 'instant' }); render(); if (stay && find()) scrollBy({ top: top() - was, behavior: 'instant' });
}
addEventListener('popstate', render);

async function copy(id) {
  let text;
  if (id[0] === 'h') { const h = page.hadith; text = `${h.hadeeth_ar}\n\n${h.hadeeth}\n\n${h.grade}. ${h.attribution}\n${t('source')}: HadeethEnc.com` }
  else { const [s, a] = id.split(':'), row = document.querySelector(`[data-copy="${id}"]`).closest('li'), v = page.verses.find(x => x.aya === a && (page.surah || x.sura === s));
    text = v.arabic_text + (tr === 'ar' ? '' : '\n' + v.translation + (v.footnotes ? '\n' + v.footnotes : '')) + `\nQuran ${s}:${a}\n${t('source')}: ${page.source || 'QuranEnc.com'}` }
  try { await navigator.clipboard.writeText(text); say(t('copied')) } catch { say(t('noCopy')) }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (a) { const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin === location.origin && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) { e.preventDefault(); visit(u.pathname + u.search + u.hash);
      if (a.dataset.from) $(`#index a[href="/surah/${a.dataset.from}/"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' }) } return } // back to the same place in the list
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tr) { const at = page.cur; keep('tr', tr = d.tr); if (page.surah && at > 1) history.replaceState(null, '', '#v' + at); render() }
  else if (d.look || d.city) { if (d.look) { keep('look', look = d.look); $('#q').value = '' } else city = d.city; $$('[data-look]').forEach(x => x.setAttribute('aria-pressed', x.dataset.look === look)); $$('[data-city]').forEach(x => x.setAttribute('aria-pressed', x.dataset.city === city)); list(); const top = $('main').offsetTop - $('#pick').offsetHeight - 76; if (scrollY > top) scrollTo({ top, behavior: 'instant' }) }
  else if (d.play) play(d.play);
  else if (d.hear) hear(+d.hear);
  else if (d.sound) { const [id, i] = d.sound.split(':'), x = sounds.get(id); if (x) deck.start(x, i === '' ? undefined : +i) }
  else if (d.part) { const v = $('#player'); v.src = d.part; v.play().catch(() => {}); $$('[data-part]').forEach(x => x.setAttribute('aria-pressed', x === b)) }
  else if (d.copy) copy(d.copy);
  else if (d.save) { const on = !saved.some(x => x.id === d.save); saved = on ? [...saved, { id: d.save, title: d.save[0] === 'h' ? page.hadith.title : '' }] : saved.filter(x => x.id !== d.save); keep('saved2', saved); b.setAttribute('aria-pressed', on); say(t(on ? 'savedMsg' : 'removed')); if (place(location.pathname) === 'saved') render() }
  else if (d.dn) { const x = $('#dn' + d.dn); if (x) { x.hidden = !x.hidden; b.setAttribute('aria-expanded', !x.hidden) } }
  else if (d.do === 'note') { const x = b.closest('.tr').querySelector('.note'); if (x) { x.hidden = !x.hidden; b.setAttribute('aria-expanded', !x.hidden) } }
  else if (d.do === 'less' || d.do === 'more') { size = Math.min(1.45, Math.max(.85, +(size + (d.do === 'more' ? .15 : -.15)).toFixed(2))); keep('size', size); root.style.setProperty('--s', size); $('[data-do=less]').disabled = size <= .85; $('[data-do=more]').disabled = size >= 1.45 }
  else if (d.do === 'retry') render();
  else if (d.do === 'page') page.next();
  else if (b.id === 'mode') { const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; root.dataset.theme = dark ? 'light' : 'dark'; keep('theme', root.dataset.theme) }
});
document.addEventListener('mouseover', e => { const p = e.target.closest?.('[data-tip]'), tip = $('#tip'); if (!p) return tip.classList.remove('on'); tip.textContent = p.dataset.tip; tip.classList.add('on'); const r = p.getBoundingClientRect(); tip.style.left = r.left + r.width / 2 + 'px'; tip.style.top = r.top - 8 + 'px' });
$('#lng').addEventListener('change', e => { keep('ui', ui = e.target.value); tr = load('tr', ui); // the translation follows the menus until one is chosen
  render(); snap() });
document.addEventListener('play', e => { if (e.target.tagName === 'VIDEO' && !e.target.muted) deck.stop() }, true);
addEventListener('beforeinstallprompt', e => e.preventDefault()); // no install banner
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
render();
