// The variables of tokens.css for code that draws or measures.
//   size('top-bar'): a size in pixels;  colour('warm-grey'): a colour as #rrggbb

const read = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

export const size = (name: string) => parseFloat(read(name)) || 0;

const colours = new Map<string, string>();
export function colour(name: string): string {
  let value = colours.get(name);
  if (!value) {
    value = read(name);
    if (/^#\w{3}$/.test(value)) value = '#' + [...value.slice(1)].map((c) => c + c).join('');
    colours.set(name, value);
  }
  return value;
}
