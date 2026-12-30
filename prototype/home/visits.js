// Visits: the slow test (?slow, opened by prototype/slow/index.html; docs/game_experience.md, "The slow test"). Is there an urge to come back when plants live for days and no day can be skipped?
// Before the player sees what changed, two questions: did you want to open it, what do you hope to see. The answers are kept in S.visits, with the time of every visit, also of those not answered.
//   start(): once, when the page is ready;  asking(): true while the questions are open: the page holds time until then
'use strict';
const Visits = (() => {
  const APART = 3 * 36e5, WANT = ['Yes', 'A little', 'No'], box = () => document.getElementById('visit'); let asked = false;
  const pad = n => String(n).padStart(2, '0'), when = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const button = (text, f) => { const b = el('button', '', text); b.type = 'button'; b.onclick = f; return b; };

  function arrive() {      // a new visit: the last one is at least APART ago
    if (asked || Date.now() - S.last < APART || !S.cases.some(c => c.plant)) return; asked = true; document.querySelectorAll('dialog[open]').forEach(d => d.close());
    const visit = { at: Date.now(), want: null, hope: '' }; (S.visits ||= []).push(visit); save();
    const d = box(), pick = el('div', 'pick'), hope = el('textarea'); hope.rows = 3; hope.maxLength = 600; hope.id = 'hope';
    for (const w of WANT) { const b = button(w, () => { visit.want = w; for (const o of pick.children) o.setAttribute('aria-pressed', o === b); }); b.setAttribute('aria-pressed', false); pick.append(b); }
    const label = el('label', '', 'What do you hope to see?'), end = el('div', 'end'); label.htmlFor = 'hope'; label.style.cssText = 'display:block;margin-bottom:8px'; end.append(button('Show my plants', () => d.close()));
    d.replaceChildren(el('p', '', 'Did you want to open this today?'), pick, label, hope, end); d.onclose = () => { visit.hope = hope.value.trim(); asked = false; save(); }; d.showModal();
  }
  function list() {
    const d = box(), text = el('textarea'), end = el('div', 'end'), copy = button('Copy', async () => { text.select(); try { await navigator.clipboard.writeText(text.value); } catch { document.execCommand('copy'); } copy.textContent = 'Copied'; }); text.readOnly = true; text.rows = 14; text.setAttribute('aria-label', 'All visits');
    text.value = (S.visits || []).map(v => `${when(v.at)} | wanted to open: ${v.want || '-'} | hoped to see: ${v.hope || '-'}`).join('\n') || 'No visits yet. The questions come when you return after more than three hours.'; end.append(copy, button('Close', () => d.close())); d.onclose = null; d.replaceChildren(el('p', '', 'Your visits'), text, end); d.showModal();
  }
  // everything the test knows, to look into it elsewhere: every plant with its settings day by day and what it felt. Nothing is changed or saved
  async function data(b) {
    const text = JSON.stringify({ at: Date.now(), last: S.last, day: DAY, visits: S.visits || [], cases: S.cases.map(c => ({ ...c, plant: Case.pack(c.plant) })), past: S.past }); let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
    b.textContent = ok ? 'Copied' : 'Copying failed'; setTimeout(() => { b.textContent = 'Copy test data'; }, 2000);
  }
  function start() {
    document.title = 'Cosmic Garden: slow test'; document.querySelector('h1').textContent = 'Cosmic Garden, slow test'; document.getElementById('bSkip').hidden = true; document.getElementById('bOver').before(button('Visits', list), button('Copy test data', e => data(e.currentTarget)));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) arrive(); }); arrive();
  }
  return { start, asking: () => asked };
})();
