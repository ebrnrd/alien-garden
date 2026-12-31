<!-- Explains whatever carries data-tip, once the pointer has rested on it for a moment, or at once when the keyboard gets there.
     On a button that can be switched off, data-tip belongs on an element around it: such a button doesn't notice the pointer. -->
<script lang="ts">
  const REST = 600; // milliseconds until it appears
  const GAP = 8; // pixels to what it explains, and to the edge of the window

  let box: HTMLDivElement;
  let over: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ownerOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null);
  function hide() {
    clearTimeout(timer);
    over = null;
    if (box.matches(':popover-open')) box.hidePopover();
  }
  function show(owner: HTMLElement) {
    if (!owner.isConnected || !owner.dataset.tip) return;
    box.textContent = owner.dataset.tip;
    // A popover lies above everything, also above an open window of the page
    box.showPopover();
    const at = owner.getBoundingClientRect();
    const { width, height } = box.getBoundingClientRect();
    const below = at.bottom + GAP + height <= innerHeight - GAP;
    box.style.left = `${Math.max(GAP, Math.min(at.left, innerWidth - width - GAP))}px`;
    box.style.top = `${below ? at.bottom + GAP : Math.max(GAP, at.top - GAP - height)}px`;
  }
  function enter(target: EventTarget | null, wait: number) {
    const owner = ownerOf(target);
    if (owner === over) return;
    hide();
    over = owner;
    if (owner) timer = setTimeout(() => show(owner), wait);
  }
</script>

<svelte:document
  onpointerover={(e) => e.pointerType !== 'touch' && enter(e.target, REST)}
  onpointerleave={hide}
  onpointerdown={() => { clearTimeout(timer); if (box.matches(':popover-open')) box.hidePopover(); }}
  onfocusin={(e) => (e.target as HTMLElement).matches(':focus-visible') && !(e.target as HTMLElement).matches('input, textarea') && enter(e.target, 0)}
  onfocusout={hide}
  onkeydown={(e) => e.key === 'Escape' && hide()}
/>
<svelte:window onscrollcapture={hide} onblur={hide} />

<div bind:this={box} popover="manual" role="tooltip"></div>

<style>
  div { position: fixed; inset: auto; margin: 0; max-width: 300px; padding: 6px 10px; border: 1px solid #111; border-radius: 4px; background: #111; color: #fff; font-size: 13px; pointer-events: none; }
</style>
