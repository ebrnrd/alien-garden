<!-- A setting to drag. bind:value follows the finger; onsettle is called once, when the finger lets go.
     marks: values where something happened, as small squares on the line. -->
<script lang="ts">
  interface Props {
    value: number;
    min?: number;
    max?: number;
    step?: number;
    label: string;
    /** How the value is read out, such as "23°" */
    text?: string;
    /** Small words at the right, above the line */
    note?: string;
    marks?: number[];
    onsettle?: (value: number) => void;
  }
  let { value = $bindable(), min = 0, max = 100, step = 1, label, text, note, marks = [], onsettle }: Props = $props();
  const id = $props.id();
  const part = $derived((value - min) / (max - min));
</script>

<div class="slider">
  <div class="line"><label for={id}>{label}</label>{#if note}<span>{note}</span>{/if}</div>
  <div class="drag">
    <input {id} type="range" {min} {max} {step} bind:value aria-valuetext={text} style:--part={part} onchange={() => onsettle?.(value)} onpointerdown={(event) => event.stopPropagation()} />
    {#each marks as mark}<i style:--part={(mark - min) / (max - min)}></i>{/each}
  </div>
</div>

<style>
  .slider {
    min-width: 0;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-12);
  }
  span {
    font: var(--text-12);
  }
  .drag {
    position: relative;
    /* the line stands close to its name, although a finger gets the full height */
    margin: calc(-1 * var(--space-4)) 0 calc(-1 * var(--space-12));
    --thumb: var(--icon-small);
  }
  i {
    position: absolute;
    left: calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--part));
    top: 50%;
    width: var(--space-8);
    height: var(--space-8);
    background: var(--ink);
    translate: -50% -50%;
    pointer-events: none;
  }
  input {
    appearance: none;
    display: block;
    width: 100%;
    height: var(--touch);
    margin: 0;
    background: none;
    cursor: pointer;
    touch-action: none;
    --line-height: calc(2 * var(--line));
    --track: linear-gradient(var(--ink), var(--ink)) 0 50% / calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--part)) var(--line-height) no-repeat,
      linear-gradient(var(--faint), var(--faint)) 0 50% / 100% var(--line-height) no-repeat;
  }
  /* Browsers need their own copy of the same rules */
  input::-webkit-slider-runnable-track {
    height: var(--thumb);
    background: var(--track);
  }
  input::-moz-range-track {
    height: var(--thumb);
    background: var(--track);
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: var(--thumb);
    height: var(--thumb);
    background: var(--ink);
  }
  input::-moz-range-thumb {
    width: var(--thumb);
    height: var(--thumb);
    border: 0;
    border-radius: 0;
    background: var(--ink);
  }
  input:focus-visible {
    outline: 0;
  }
  input:focus-visible::-webkit-slider-thumb {
    outline: var(--line) solid var(--ink);
    outline-offset: var(--space-4);
  }
  input:focus-visible::-moz-range-thumb {
    outline: var(--line) solid var(--ink);
    outline-offset: var(--space-4);
  }
</style>
