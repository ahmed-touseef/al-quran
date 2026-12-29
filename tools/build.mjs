// Writes the pages, sitemap and service worker. Run: node tools/build.mjs
import { writeFileSync as put, mkdirSync, readFileSync as read } from 'node:fs';
import { createHash } from 'node:crypto';
import { SURAHS } from '../js/surahs.js';
const root = new URL('../', import.meta.url), at = p => new URL(p, root), site = 'https://al-quran.it';
const tpl = read(at('tools/page.html'), 'utf8');
const page = (path, title, about, words) => { if (path !== '/') mkdirSync(at('.' + path), { recursive: true });
  put(at('.' + path + 'index.html'), tpl.replaceAll('{title}', title).replaceAll('{about}', about).replaceAll('{url}', site + path).replace('{words}', words)) };
const links = SURAHS.map(s => `<li><a href="/surah/${s.i}/">${s.i}. ${s.n}</a> <span lang="ar">${s.a}</span></li>`).join('');
page('/', 'Al-Quran: read the Quran in Arabic, English and Urdu', 'Read all 114 surahs in Arabic with English and Urdu translations, hadith by topic, and a library of books, audio and video.', `<h1>Al-Quran</h1><ol>${links}</ol>`);
for (const s of SURAHS) page(`/surah/${s.i}/`, `${s.n}, surah ${s.i} | Al-Quran`, `Surah ${s.n} (${s.a}), ${s.c} verses in Arabic with English and Urdu translation, footnotes and recorded English translation.`, `<h1>${s.n} <span lang="ar">${s.a}</span></h1><p>Surah ${s.i}, ${s.c} verses.</p>`);
page('/hadith/', 'Hadith by topic | Al-Quran', 'Authentic hadith by topic with grade, explanation and Arabic text, in English, Italian and Urdu.', '<h1>Hadith</h1>');
page('/library/', 'Library of books, audio and video | Al-Quran', 'Islamic books, articles, audio and video from IslamHouse.com in English, Italian and Urdu.', '<h1>Library</h1>');
page('/saved/', 'Saved | Al-Quran', 'Verses and hadith saved on this device.', '<h1>Saved</h1>');
put(at('404.html'), read(at('index.html'), 'utf8').replace('<head>', '<head><meta name="robots" content="noindex">'));
put(at('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/hadith/', '/library/', ...SURAHS.map(s => `/surah/${s.i}/`)].map(p => `<url><loc>${site}${p}</loc></url>`).join('')}</urlset>\n`);
put(at('robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
const h = createHash('sha1'); for (const f of ['css/style.css', 'js/app.js', 'js/api.js', 'js/nav.js', 'js/surahs.js', 'js/text.js', 'index.html']) h.update(read(at(f)));
put(at('sw.js'), read(at('sw.js'), 'utf8').replace(/'site-[^']*'/, `'site-${h.digest('hex').slice(0, 10)}'`));
