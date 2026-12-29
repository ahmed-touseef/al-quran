// The menu of voices. The list opens in the top layer, and one soft pill glides to the row under the pointer or the keys.
const $ = q => document.querySelector(q), rows = list => [...list.querySelectorAll('[role=option]')];
export const picker = ({ id, label, value, items, icon, mark }) => {
  const now = items.find(x => x.value === value) ?? items[0];
  return `<div class="pick"><button id="${id}" type="button" value="${now.value}" popovertarget="${id}List" aria-haspopup="listbox"><span class="hide">${label}</span><span class="now">${face(now)}</span>${icon('<path d="M7 10l5 5 5-5"/>')}</button>
    <div class="list" id="${id}List" popover role="listbox" aria-label="${label}"><i class="glide"></i>${items.map(x => `<div role="option" tabindex="-1" data-pick="${x.value}" aria-selected="${x === now}"><span>${face(x)}</span>${mark}</div>`).join('')}</div></div>`;
};
const face = x => `<b>${x.name}</b> <small>${x.note}</small>`;
const glide = (list, row, jump) => { const g = list.querySelector('.glide'); g.classList.toggle('still', !!jump); g.style.cssText = `height:${row.offsetHeight}px;translate:0 ${row.offsetTop}px`; if (jump) g.offsetHeight };
const step = (list, row) => { glide(list, row); row.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }) };
function place(list, b) {
  const r = b.getBoundingClientRect(), wide = document.documentElement.clientWidth, w = Math.min(430, wide - 32), rtl = getComputedStyle(b).direction === 'rtl';
  list.style.width = w + 'px';
  const h = list.offsetHeight, below = r.bottom + 10, y = below + h > innerHeight - 10 ? (r.top - 10 - h > 10 ? r.top - 10 - h : Math.max(10, innerHeight - h - 10)) : below;
  list.style.left = Math.max(16, Math.min(wide - w - 16, rtl ? r.right - w : r.left)) + scrollX + 'px'; list.style.top = y + scrollY + 'px';
  list.classList.toggle('up', y < r.top);
}
function choose(list, row) {
  const b = $(`[popovertarget="${list.id}"]`), was = b.value;
  rows(list).forEach(r => r.setAttribute('aria-selected', r === row)); glide(list, row);
  b.value = row.dataset.pick; b.querySelector('.now').innerHTML = row.firstElementChild.innerHTML;
  setTimeout(() => { if (list.isConnected && list.matches(':popover-open')) list.hidePopover() }, 170); // long enough to see the choice land
  if (b.value !== was) b.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('toggle', e => { const list = e.target; if (!list.matches?.('.list') || e.newState !== 'open') return;
  const row = list.querySelector('[aria-selected=true]'); place(list, $(`[popovertarget="${list.id}"]`)); glide(list, row, true); row.focus({ preventScroll: true }); list.classList.add('on') }, true);
document.addEventListener('beforetoggle', e => { if (e.target.matches?.('.list') && e.newState === 'closed') e.target.classList.remove('on') }, true);
document.addEventListener('pointerover', e => { const row = e.pointerType === 'mouse' && e.target.closest?.('[data-pick]'); if (row) step(row.parentElement, row) });
document.addEventListener('click', e => { const row = e.target.closest('[data-pick]'); if (row) choose(row.parentElement, row) });
document.addEventListener('keydown', e => {
  const row = e.target.closest?.('[data-pick]');
  if (!row) { if (/^Arrow(Up|Down)$/.test(e.key) && e.target.matches?.('.pick>button')) { e.preventDefault(); e.target.popoverTargetElement.showPopover() } return }
  const list = row.parentElement, all = rows(list), i = all.indexOf(row), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); if (all[to]) step(list, all[to]) }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(list, row) }
  else if (e.key === 'Tab') list.hidePopover();
  else if (e.key.length === 1) { const hit = [...all.slice(i + 1), ...all.slice(0, i)].find(r => r.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())); if (hit) step(list, hit) }
});
addEventListener('resize', () => { const list = $('.list:popover-open'); if (list) list.hidePopover() });
