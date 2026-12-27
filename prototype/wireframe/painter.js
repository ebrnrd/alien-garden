// Makes the pictures in the background, so the page never stands still for them (pics.js). First message: the scripts it needs; then one job at a time.
self.document = { createElement: () => new OffscreenCanvas(1, 1) }; // all the drawing code wants from a page
onmessage = async ({ data }) => {
  if (data.scripts) { try { importScripts(...data.scripts); Case.week(); postMessage({ ready: true }); } catch (e) { postMessage({ broken: String(e) }); } return; }
  try { const c = new OffscreenCanvas(1, 1), t = performance.now(); Past.picture(c, data); postMessage({ id: data.id, blob: await c.convertToBlob(), ms: performance.now() - t }); } catch (e) { postMessage({ id: data.id, error: String(e) }); }
};
