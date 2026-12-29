// Searching: words fit if they begin a word of one of the texts, whether written large or small.
//   const fits = finder(words);  fits('Bored goose', 'Star 3')
export function finder(words: string) {
  const wanted = ' ' + words.trim().toLowerCase();
  return (...texts: string[]) => texts.some((text) => ` ${text.toLowerCase()}`.includes(wanted));
}
