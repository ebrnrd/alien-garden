<!-- Which problem shows which signs on a plant: a table to click links on and off, the same by problem to drag signs around, and what is out of balance.
     Works on drafts. The first one, what the game does now, can only be looked at and copied. -->
<script lang="ts">
  import { CAUSES, FEWEST, isDrawn, KINDS, MOST, now, PARTS, weigh, type Cause, type Draft, type Kind, type Part, type Sign } from './signs.ts';
  import { store } from './store.svelte.ts';

  let { draft = $bindable() }: { draft: string } = $props();

  const game = $derived(now(store.texts));
  const drafts = $derived(store.signs.drafts);
  const open = $derived<Draft>(draft === 'game' ? game : (drafts.find((d) => d.id === draft) ?? drafts[0] ?? game));
  const fixed = $derived(open.id === 'game');
  /** Only the signs this kind of plant can show. None: all */
  let kind = $state<Kind | ''>('');
  const canShow = (s: Sign) => !kind || s.on.includes(kind);
  const signs = $derived(open.signs.filter(canShow));
  const b = $derived(weigh(signs));
  const nameOf = (id: Cause) => CAUSES.find((c) => c.id === id)!.name;
  const s = (n: number) => (n === 1 ? '' : 's');

  // ---- changing it
  const fresh = () => crypto.randomUUID().slice(0, 8);
  const change = (what: string, how: (d: Draft) => void) => {
    if (fixed) return;
    const { id } = open;
    store.changeSigns(`${id}:${what}`, (all) => how(all.drafts.find((d) => d.id === id)!));
  };
  const edit = (id: string, what: string, how: (sign: Sign) => void) => change(`${id}:${what}`, (d) => how(d.signs.find((x) => x.id === id)!));
  const link = (sign: Sign, cause: Cause, on: boolean) =>
    edit(sign.id, `link:${cause}:${Date.now()}`, (x) => (x.causes = CAUSES.map((c) => c.id).filter((c) => (c === cause ? on : x.causes.includes(c)))));
  function copy() {
    const id = fresh();
    const { name, signs } = $state.snapshot(open) as Draft;
    store.changeSigns(`copy:${id}`, (all) => all.drafts.push({ id, name: fixed ? 'New draft' : `${name} (copy)`, signs }));
    draft = id;
  }
  function removeDraft() {
    const { id } = open;
    store.changeSigns(`remove:${id}`, (all) => (all.drafts = all.drafts.filter((d) => d.id !== id)));
    draft = '';
  }
  let more = $state('');
  function add(part: Part) {
    const id = `new-${fresh()}`;
    change(`add:${id}`, (d) => d.signs.push({ id, name: 'New sign', part, causes: [], on: kind ? [kind] : KINDS.map((k) => k.id), note: '' }));
    more = id;
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-sign="${id}"] input`)?.select());
  }
  const remove = (id: string) => change(`remove:${id}`, (d) => (d.signs = d.signs.filter((x) => x.id !== id)));
  /** To another part, or to the place of another sign */
  const move = (id: string, part: Part, before = '') =>
    id !== before &&
    change(`move:${id}:${Date.now()}`, (d) => {
      const [sign] = d.signs.splice(d.signs.findIndex((x) => x.id === id), 1);
      sign.part = part;
      const at = d.signs.findIndex((x) => x.id === before);
      d.signs.splice(at < 0 ? d.signs.length : at, 0, sign);
    });
  /** A sign taken from one cause to another */
  const give = (id: string, from: Cause, to: Cause) =>
    from !== to && edit(id, `give:${Date.now()}`, (x) => (x.causes = CAUSES.map((c) => c.id).filter((c) => c === to || (c !== from && x.causes.includes(c)))));

  // ---- dragging
  let held = $state.raw<{ id: string; from?: Cause }>();
  let over = $state('');
  const grab = (event: DragEvent, id: string, from?: Cause) => {
    held = { id, from };
    event.dataTransfer!.setData('text/plain', id);
    event.dataTransfer!.effectAllowed = 'move';
  };
  const drop = (place: string, isRight: () => boolean, then: () => void) => ({
    ondragover: (event: DragEvent) => {
      if (!held || !isRight()) return;
      event.preventDefault();
      event.stopPropagation();
      over = place;
    },
    ondrop: (event: DragEvent) => {
      if (!held || !isRight()) return;
      event.preventDefault();
      event.stopPropagation();
      then();
      held = undefined;
      over = '';
    },
  });
  const inTable = () => !!held && !held.from;
  const inList = () => !!held?.from;

  // ---- what is out of balance
  const problems = $derived.by(() => {
    const list: { title: string; tip: string; lines: string[] }[] = [];
    const say = (title: string, tip: string, lines: string[]) => lines.length && list.push({ title, tip, lines });
    say('No cause yet', 'These signs never show.', signs.filter((x) => !x.causes.length).map((x) => x.name));
    say('Gives the answer away', `A sign with fewer than ${FEWEST} causes: whoever sees it knows what is wrong.`, signs.filter((x) => x.causes.length && x.causes.length < FEWEST).map((x) => `${x.name}: only ${nameOf(x.causes[0]).toLowerCase()}`));
    say('Says hardly anything', `A sign with more than ${MOST} causes.`, signs.filter((x) => x.causes.length > MOST).map((x) => `${x.name}: ${x.causes.length} causes`));
    say('Nothing to see on a part', 'A problem that shows no sign on this part of the plant. Parts without any signs don’t count.', CAUSES.flatMap((c) => { const none = PARTS.filter((p) => !b.on[c.id][p.id] && open.signs.some((x) => x.part === p.id)).map((p) => p.name.toLowerCase()); return none.length ? [`${c.name}: ${none.join(', ')}`] : []; }));
    say('Too few signs', 'A problem needs at least two signs, or a plant could show just one thing.', CAUSES.filter((c) => b.total[c.id] < 2).map((c) => `${c.name}: ${b.total[c.id]}`));
    say('Can’t be told from another', 'Every sign of the first problem is also one of the second, so a player can never be sure of the first.', b.hidden.map(([x, y]) => `${nameOf(x)} always could be ${nameOf(y).toLowerCase()}`));
    const mixed = CAUSES.flatMap((x, i) => CAUSES.slice(i + 1).map((y) => ({ x, y, both: b.shared[x.id][y.id], of: Math.min(b.total[x.id], b.total[y.id]) }))).filter(({ x, y, both, of }) => both > of / 2 && !b.hidden.some(([p, q]) => (p === x.id && q === y.id) || (p === y.id && q === x.id)));
    say('Easy to mix up', 'Two problems that share more than half of their signs.', mixed.map(({ x, y, both, of }) => `${x.name} and ${y.name.toLowerCase()}: ${both} of ${of} the same`));
    const totals = CAUSES.map((c) => b.total[c.id]);
    const [low, high] = [Math.min(...totals), Math.max(...totals)];
    say('Uneven', 'Some problems have at least twice as many signs as others.', high >= 2 * low ? [`Most: ${CAUSES.filter((c) => b.total[c.id] === high).map((c) => c.name.toLowerCase()).join(', ')} (${high})`, `Fewest: ${CAUSES.filter((c) => b.total[c.id] === low).map((c) => c.name.toLowerCase()).join(', ')} (${low})`] : []);
    return list;
  });
  const highest = $derived(Math.max(1, ...CAUSES.map((c) => b.total[c.id])));
  const links = $derived(signs.reduce((n, x) => n + x.causes.length, 0));
  const shade = (n: number) => `color-mix(in srgb, #111 ${Math.min(85, n * 17)}%, #fff)`;
</script>

<svelte:window ondragend={() => ((held = undefined), (over = ''))} />

<div class="view">
  <div class="bar">
    {#each [game, ...drafts] as d (d.id)}<button aria-pressed={d.id === open.id} data-tip={d.id === 'game' ? 'What plants show in the game right now. Only to look at and to copy.' : undefined} onclick={() => (draft = d.id)}>{d.name || 'No name'}</button>{/each}
    <span class="space"></span>
    <button data-tip="Makes a new draft that starts like this one, so you can try something without losing it." onclick={copy}>Copy this one</button>
  </div>
  <div class="bar">
    {#if fixed}<p class="note">This is what plants show in the game now. Copy it to change something.</p>
    {:else}
      <label>Name <input value={open.name} oninput={(e) => change('name', (d) => (d.name = e.currentTarget.value))} /></label>
      <button data-tip="Removes this whole draft. Undo brings it back." onclick={removeDraft}>Remove draft</button>
    {/if}
    <span class="space"></span>
    <span class="bar" role="group" aria-label="Show the signs of">
      <span class="note" data-tip="No plant shows all signs: some need leaves, others a thick stem. This counts only what one kind of plant can show.">Plants:</span>
      <button aria-pressed={!kind} onclick={() => (kind = '')}>All</button>
      {#each KINDS as k (k.id)}<button aria-pressed={kind === k.id} onclick={() => (kind = k.id)}>{k.name}</button>{/each}
    </span>
  </div>

  <div class="columns">
    <div class="main">
      <h1>By sign</h1>
      <p class="note">{fixed ? 'A black square: this sign can mean this problem.' : 'Click to link a sign to a problem, or to take the link away. Drag ⠿ to move a sign.'}</p>
      <table class="grid">
        <thead>
          <tr><th rowspan="2" class="sign">Sign</th>{#each ['Heat', 'Light', 'Water', 'Air', 'Soil'] as about (about)}<th colspan="2" class="first">{about}</th>{/each}<th rowspan="2" data-tip="How many causes a sign has. {FEWEST} to {MOST} is good.">Causes</th><th rowspan="2"></th></tr>
          <tr>{#each CAUSES as c, i (c.id)}<th class={{ first: i % 2 === 0 }} title={c.name}>{c.short}</th>{/each}</tr>
        </thead>
        {#each PARTS as p (p.id)}
          {const here = $derived(signs.filter((x) => x.part === p.id))}
          <tbody class={{ over: over === p.id }} {...drop(p.id, inTable, () => move(held!.id, p.id))}>
            <tr class="part">
              <th class="sign">{p.name} <span class="note">{here.length}</span></th>
              {#each CAUSES as c, i (c.id)}
                {const n = $derived(b.on[c.id][p.id])}
                <td class={{ first: i % 2 === 0, none: !n }} data-tip={n ? undefined : `${c.name} shows nothing here.`}>{n}</td>
              {/each}
              <td></td>
              <td>{#if !fixed}<button class="small" data-tip="Adds a new sign to this part." onclick={() => add(p.id)}>Add</button>{/if}</td>
            </tr>
            {#each here as x (x.id)}
              {const few = $derived(x.causes.length < FEWEST || x.causes.length > MOST)}
              <tr data-sign={x.id} class={{ before: over === x.id, held: held?.id === x.id }} {...drop(x.id, inTable, () => move(held!.id, p.id, x.id))}>
                <th class="sign">
                  <span class="name">
                    {#if fixed}{x.name}{:else}
                      <span class="grip" role="img" aria-label="Drag to move" draggable="true" ondragstart={(e) => grab(e, x.id)}>⠿</span>
                      <input aria-label="Name of the sign" value={x.name} oninput={(e) => edit(x.id, 'name', (y) => (y.name = e.currentTarget.value))} />
                    {/if}
                    {#if !isDrawn(x.id)}<span class="badge" data-tip="This sign doesn't exist yet. It has to be drawn before the game can use it.">to draw</span>{/if}
                  </span>
                </th>
                {#each CAUSES as c, i (c.id)}
                  {const on = $derived(x.causes.includes(c.id))}
                  <td class={['cell', { first: i % 2 === 0 }]}>
                    <button role="checkbox" aria-checked={on} aria-label="{x.name}: {c.name}" title="{x.name}: {c.name.toLowerCase()}" disabled={fixed} onclick={() => link(x, c.id, !on)}><i class={['mark', { off: !on }]}></i></button>
                  </td>
                {/each}
                <td class={{ few }}>{x.causes.length}</td>
                <td>{#if !fixed}<button class="small" aria-expanded={more === x.id} data-tip="Its part, on which plants it can show, a note, and removing it." onclick={() => (more = more === x.id ? '' : x.id)}>{more === x.id ? 'Close' : 'More'}</button>{/if}</td>
              </tr>
              {#if more === x.id && !fixed}
                <tr><td colspan="13" class="more">
                  <div class="bar">
                    <label>Part <select value={x.part} onchange={(e) => move(x.id, e.currentTarget.value as Part)}>{#each PARTS as q (q.id)}<option value={q.id}>{q.name}</option>{/each}</select></label>
                    <span class="bar" role="group" aria-label="Plants that can show it">
                      {#each KINDS as k (k.id)}<label><input type="checkbox" checked={x.on.includes(k.id)} onchange={(e) => { const on = e.currentTarget.checked; edit(x.id, `on:${k.id}`, (y) => (y.on = KINDS.map((q) => q.id).filter((q) => (q === k.id ? on : y.on.includes(q))))); }} />{k.name}</label>{/each}
                    </span>
                    <span class="space"></span>
                    <button data-tip="Removes this sign from the draft. Undo brings it back." onclick={() => remove(x.id)}>Remove sign</button>
                  </div>
                  <textarea rows="2" aria-label="Note" placeholder="Why is it plausible? What should it look like?" value={x.note} oninput={(e) => edit(x.id, 'note', (y) => (y.note = e.currentTarget.value))}></textarea>
                </td></tr>
              {/if}
            {/each}
          </tbody>
        {/each}
        <tfoot>
          <tr class="bars"><th class="sign">Signs per problem</th>{#each CAUSES as c, i (c.id)}<td class={{ first: i % 2 === 0 }}><span class="stick" style:height="{(b.total[c.id] / highest) * 48}px"></span>{b.total[c.id]}</td>{/each}<td></td><td></td></tr>
        </tfoot>
      </table>

      <h1>By problem</h1>
      <p class="note">{fixed ? 'The same, seen from the other side.' : 'Drag a sign to another problem to move it there. × takes it away from this problem only.'}</p>
      <table class="list">
        <thead><tr><th>Problem</th>{#each PARTS as p (p.id)}<th>{p.name}</th>{/each}{#if !fixed}<th></th>{/if}</tr></thead>
        <tbody>
          {#each CAUSES as c (c.id)}
            <tr class={{ over: over === `c:${c.id}` }} {...drop(`c:${c.id}`, inList, () => give(held!.id, held!.from!, c.id))}>
              <th>{c.name}<br /><span class="note">{b.total[c.id]} sign{s(b.total[c.id])}</span></th>
              {#each PARTS as p (p.id)}
                {const here = $derived(signs.filter((x) => x.part === p.id && x.causes.includes(c.id)))}
                <td class={{ none: !here.length }}>
                  {#each here as x (x.id)}
                    <span class="tag" role="listitem" draggable={!fixed} ondragstart={(e) => grab(e, x.id, c.id)}>{x.name}{#if !fixed}<button aria-label="Take {x.name} away from {c.name}" onclick={() => link(x, c.id, false)}>×</button>{/if}</span>
                  {:else}nothing{/each}
                </td>
              {/each}
              {#if !fixed}<td><select aria-label="Add a sign to {c.name}" value="" onchange={(e) => { const x = signs.find((y) => y.id === e.currentTarget.value); e.currentTarget.value = ''; if (x) link(x, c.id, true); }}>
                <option value="">Add…</option>
                {#each PARTS as p (p.id)}<optgroup label={p.name}>{#each signs.filter((x) => x.part === p.id && !x.causes.includes(c.id)) as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</optgroup>{/each}
              </select></td>{/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <aside>
      <h1>Balance</h1>
      <p class="note">{signs.length} sign{s(signs.length)}, {links} link{s(links)}{kind ? `, on plants like this: ${KINDS.find((k) => k.id === kind)!.name.toLowerCase()}` : ''}</p>
      <dl>
        <div data-tip="How many problems are still possible after seeing one sign, on average."><dt>After one sign</dt><dd>{b.one.toFixed(1)} <span>causes left</span></dd></div>
        <div data-tip="Of all pairs of signs that one problem can show together: how many leave only one cause."><dt>After two signs</dt><dd>{Math.round(b.two * 100)}% <span>are clear</span></dd></div>
      </dl>
      {#each problems as { title, tip, lines } (title)}
        <section class="problem"><h2 data-tip={tip}>{title} <span class="note">{lines.length}</span></h2><ul>{#each lines as line (line)}<li>{line}</li>{/each}</ul></section>
      {:else}<p class="problem">Nothing is out of balance.</p>{/each}

      <h2 data-tip="How many signs two problems have in common. The darker, the easier they are to mix up.">How alike problems look</h2>
      <table class="alike">
        <thead><tr><th></th>{#each CAUSES.slice(0, -1) as c (c.id)}<th><span>{c.name}</span></th>{/each}</tr></thead>
        <tbody>
          {#each CAUSES.slice(1) as row, i (row.id)}
            <tr><th>{row.name}</th>{#each CAUSES.slice(0, i + 1) as c (c.id)}
              {const n = $derived(b.shared[row.id][c.id])}
              <td style:background={shade(n)} style:color={n > 2 ? '#fff' : '#111'} data-tip={n ? `${row.name} and ${c.name.toLowerCase()} share: ${signs.filter((x) => x.causes.includes(row.id) && x.causes.includes(c.id)).map((x) => x.name.toLowerCase()).join(', ')}.` : undefined}>{n || ''}</td>
            {/each}</tr>
          {/each}
        </tbody>
      </table>
    </aside>
  </div>
</div>

<style>
  .view { display: flex; flex-direction: column; gap: 10px; }
  .bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .bar label input:not([type]) { width: 240px; }
  .space { flex: 1; }
  .columns { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 32px; align-items: start; }
  .main { min-width: 0; }
  aside { position: sticky; top: 60px; display: flex; flex-direction: column; gap: 10px; }
  h1 { margin: 12px 0 4px; font-size: 18px; }
  h2 { margin: 0; }
  table { border-collapse: collapse; }
  th { font-weight: 600; font-size: 13px; }

  .grid { width: 100%; table-layout: fixed; }
  .grid th, .grid td { padding: 2px; text-align: center; height: 32px; }
  .grid .sign { width: 30%; text-align: left; font-weight: 400; }
  .grid thead .sign, .grid .part .sign, .grid tfoot .sign { font-weight: 600; }
  .grid .first { border-left: 1px solid #bbb; }
  .grid tbody tr { border-top: 1px solid #ddd; }
  .grid .part { background: #e6e6e2; }
  .grid .part .none { outline: 2px dashed #111; outline-offset: -4px; font-weight: 600; }
  .grid tbody tr[data-sign]:hover { background: #fff; }
  .grid tbody.over, .list tr.over { outline: 2px solid #111; outline-offset: -2px; }
  .grid tr.before { box-shadow: inset 0 3px #111; }
  .grid tr.held { opacity: 0.5; }
  .name { display: flex; gap: 4px; align-items: center; }
  .name input { border-color: transparent; background: none; }
  .name input:hover, .name input:focus { border-color: #aaa; background: #fff; }
  .grip { cursor: grab; color: #5c5c5c; padding: 2px; }
  .badge { flex: none; padding: 0 5px; border: 1px dashed #111; border-radius: 3px; font-size: 11px; }
  .cell button { display: grid; place-items: center; width: 100%; height: 28px; padding: 0; border-color: transparent; background: none; }
  .mark { display: inline-block; width: 14px; height: 14px; vertical-align: -2px; background: #111; }
  .mark.off { width: 4px; height: 4px; background: #bbb; }
  .few { font-weight: 700; text-decoration: underline; text-decoration-thickness: 2px; }
  .small { padding: 2px 6px; font-size: 12px; }
  .grid .more { padding: 8px 8px 12px; height: auto; text-align: left; background: #fff; }
  .more textarea { margin-top: 8px; }
  .bars td { vertical-align: bottom; height: 76px; font-weight: 600; }
  .stick { display: block; width: 14px; margin: 0 auto 2px; background: #111; }

  .list { width: 100%; }
  .list th, .list td { padding: 6px 8px 6px 0; text-align: left; vertical-align: top; }
  .list tbody tr { border-top: 1px solid #ddd; }
  .list .none { color: #111; font-weight: 600; text-decoration: underline dashed; }
  .tag { display: inline-flex; align-items: center; gap: 2px; margin: 0 4px 4px 0; padding: 1px 6px; border: 1px solid #999; border-radius: 4px; background: #fff; }
  .tag[draggable='true'] { cursor: grab; }
  .tag button { border: 0; padding: 0 3px; background: none; }

  dl { display: flex; gap: 24px; margin: 0; }
  dt { font-size: 13px; color: #5c5c5c; }
  dd { margin: 0; font-size: 22px; font-weight: 600; }
  dd span { font-size: 13px; font-weight: 400; }
  .problem { padding: 6px 10px; border-left: 3px solid #111; background: #fff; }
  ul { margin: 2px 0 0; padding: 0; list-style: none; }
  .alike th { font-weight: 400; font-size: 12px; text-align: right; padding-right: 6px; white-space: nowrap; }
  .alike thead th { vertical-align: bottom; padding: 0 0 4px; }
  .alike thead span { writing-mode: vertical-rl; transform: rotate(180deg); }
  .alike td { width: 26px; height: 26px; border: 1px solid #ccc; text-align: center; font-size: 13px; }
  @media (max-width: 1150px) { .columns { grid-template-columns: minmax(0, 1fr); } aside { position: static; } }
</style>
