// A dialog of the browser that lies over everything: it keeps the keyboard inside and gives it back afterwards. For {@attach modal(leave)}.
//   leave: Escape was pressed, or the phone's way back was used. The page decides what happens then
// A browser only lets a page hold on to a dialog a few times, then closes it by itself, and the page would not know. So Escape never gets that far, and a dialog that was closed anyway opens again for as long as the page shows it.
export const modal = (leave: () => void) => (dialog: HTMLDialogElement) => {
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    // Only the one in front
    if ([...document.querySelectorAll('dialog:modal')].at(-1) !== dialog) return;
    event.preventDefault();
    leave();
  };
  const cancel = (event: Event) => {
    if (event.target !== dialog) return;
    event.preventDefault();
    leave();
  };
  const closed = () => dialog.isConnected && !dialog.open && dialog.showModal();
  dialog.showModal();
  window.addEventListener('keydown', key);
  dialog.addEventListener('cancel', cancel);
  dialog.addEventListener('close', closed);
  return () => {
    window.removeEventListener('keydown', key);
    dialog.removeEventListener('cancel', cancel);
    dialog.removeEventListener('close', closed);
    dialog.close();
  };
};
