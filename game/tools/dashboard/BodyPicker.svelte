<!-- The list of bodies, in groups. Not a select, because the lines of a select can't carry data-tip -->
<script lang="ts">
  import { BODY_GROUPS, BODY_TIPS, SETTINGS } from './settings.ts';

  let { chosen, why, add }: { chosen: string[]; /** Why a body can't be chosen, if it can't */ why: (body: string) => string | undefined; add: (bodies: string[]) => void } = $props();
  const id = $props.id();
  let panel: HTMLDivElement;
  function choose(bodies: string[]) {
    panel.hidePopover();
    add(bodies);
  }
</script>

<button class="open" popovertarget={id} aria-label="Add a value to {SETTINGS.body.name}">{chosen.length ? 'or…' : 'Choose…'}</button>
<div {id} bind:this={panel} popover="auto" role="group" aria-label={SETTINGS.body.name}>
  {#each BODY_GROUPS as [name, bodies] (name)}
    {const left = $derived(bodies.filter((body) => !chosen.includes(body)))}
    {const possible = $derived(left.filter((body) => !why(body)))}
    <section>
      <h3>{name} {#if possible.length}<button class="link" aria-label="Add all: {name}" data-tip={possible.length < left.length ? 'Adds every body of this type that is possible here.' : 'Adds every body of this type.'} onclick={() => choose(possible)}>Add all</button>{/if}</h3>
      <div class="chips">
        {#each left as body (body)}
          {const reason = $derived(why(body))}
          <!-- Not disabled: such a button couldn't explain itself -->
          <button class="chip" aria-disabled={!!reason} data-tip={reason ? `${BODY_TIPS[body]} Not possible here: ${reason}.` : BODY_TIPS[body]} onclick={() => { if (!reason) choose([body]); }}>{SETTINGS.body.values[body]}</button>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .open { padding: 2px 7px; }
  [popover] { position-area: bottom span-right; position-try: most-height flip-block, flip-inline, flip-block flip-inline; width: 520px; max-width: calc(100vw - 16px); max-height: calc(100% - 12px); overflow: auto; margin: 4px 0; padding: 0 12px; border: 1px solid #111; border-radius: 4px; background: #fff; }
  section { padding: 10px 0; }
  section + section { border-top: 1px solid #ccc; }
  h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
  h3 button { margin-left: 6px; font-weight: 400; }
  [aria-disabled='true'] { border-style: dashed; color: #767676; cursor: default; }
</style>
