// Hisn al-Muslim arrives from the source as one long page. This cuts it into chapters and changes none of its words:
// each heading starts a chapter, and the notes at the end go back to the paragraphs that call them.
const BLOCK = /^(P|H[1-6]|TABLE|UL|OL|BLOCKQUOTE|PRE)$/, KEEP = /^(P|SPAN|B|STRONG|I|EM|U|SUP|SUB|BR|UL|OL|LI|TABLE|TBODY|THEAD|TR|TD|TH|BLOCKQUOTE)$/;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const noteOf = a => a.getAttribute?.('href')?.match(/^#note_(\d+)$/)?.[1];
export const isArabic = s => (s.match(/[\u0600-\u06ff\ufb50-\ufdf9\ufe70-\ufefc]/g) ?? []).length > (s.match(/[a-z\u00c0-\u024f\u1e00-\u1eff]/gi) ?? []).length;

// Only plain text tags survive, never an address, a style or a script.
function clean(node, call) {
  if (node.nodeType === 3) return esc(node.data);
  if (node.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(node.tagName)) return '';
  const n = noteOf(node); if (n) return call(n);
  const inside = [...node.childNodes].map(x => clean(x, call)).join('');
  if (!KEEP.test(node.tagName)) return inside;
  const tag = node.tagName.toLowerCase(), dir = node.getAttribute('dir');
  return tag === 'br' ? '<br>' : `<${tag}${/^(rtl|ltr)$/.test(dir) ? ` dir="${dir}"` : ''}>${inside}</${tag}>`;
}
function blocks(node, out = []) {
  for (const x of node.childNodes) {
    if (x.nodeType === 3) { if (x.data.trim()) { const p = document.createElement('p'); p.textContent = x.data; out.push(p) } }
    else if (x.nodeType === 1) BLOCK.test(x.tagName) || !x.querySelector('p,h1,h2,h3,h4,h5,h6,table,ul,ol,blockquote') ? x.textContent.trim() && out.push(x) : blocks(x, out);
  }
  return out;
}
// The source puts the Arabic title of a chapter just above its Italian heading, so it would end the chapter before: "3 ـ دعاء لبس الثوب الجديد".
const isArabicTitle = s => isArabic(s) && !/\(\(|\ufd3f|\ufd3e/.test(s) && s.replace(/[\u064b-\u0652\u0640\s]/g, '').length < 110 && /^\s*\d+\s*[\u0640-]|\u0640{2}/.test(s);
export function chapters(html) {
  const list = [], notes = {}; let now = null, note = null;
  for (const b of blocks(new DOMParser().parseFromString(html, 'text/html').body)) {
    const id = b.querySelector('a[id^="note_"]')?.id.slice(5);
    if (id) { note = id; notes[id] = [b]; continue }
    if (/^H[1-6]$/.test(b.tagName)) {
      note = null; if (b.tagName === 'H1') { now = null; continue }
      const calls = [...b.querySelectorAll('a')].map(noteOf).filter(Boolean), title = b.cloneNode(true);
      title.querySelectorAll('a[href^="#note_"]').forEach(a => a.remove());
      const before = now?.body.at(-1), moved = before && isArabicTitle(before.textContent) ? [now.body.pop()] : [];
      list.push(now = { title: title.textContent.replace(/\s+/g, ' ').trim(), calls, body: moved });
    } else if (note) notes[note].push(b); else now?.body.push(b);
  }
  return { list, notes };
}
const block = (b, call) => { const ar = isArabic(b.textContent);
  return `<div class="${ar ? 'har' : 'say-it'}" ${ar ? 'lang="ar" dir="rtl"' : 'dir="ltr"'}>${clean(b, call)}</div>` };
export function chapterHtml(c, notes, label) {
  const shown = calls => calls.map(n => notes[n] ? `<div class="dn" id="dn${n}" hidden>${notes[n].map(b => block(b, () => '')).join('')}</div>` : '').join('');
  const button = n => `<button class="fn" data-dn="${n}" aria-expanded="false" aria-label="${label(n)}">${n}</button>`;
  return (c.calls.length ? `<p>${c.calls.map(button).join('')}</p>${shown(c.calls)}` : '') + c.body.map(b => { const calls = []; const html = block(b, n => { calls.push(n); return button(n) }); return html + shown(calls) }).join('');
}
