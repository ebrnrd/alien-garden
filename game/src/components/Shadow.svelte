<!-- The dashed shadow under a button. It means: this can be pressed. Only used inside buttons, which hide it while they are pressed.
     The button needs position: relative. -->
<span class="shadow" aria-hidden="true"></span>

<style>
  .shadow {
    position: absolute;
    inset: 100% 0 auto;
    height: var(--line);
    color: var(--ink);
    background: repeating-linear-gradient(90deg, currentColor 0 var(--dash), transparent var(--dash) calc(2 * var(--dash)));
  }
  :global(button:active:not(:disabled)) > .shadow {
    visibility: hidden;
  }
</style>
