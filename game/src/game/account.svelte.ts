// Who is playing. Until there is a server this is only pretended: no email is sent, and nothing leaves this browser.
// A server later takes the place of sendLink, openLink and isTaken; the pages don't have to change.
// There is one game per browser for now, whichever address is used.
import { World } from 'virtual:engine';
import { startAgain } from './game.svelte.ts';
import { starHere } from './journey.ts';
import { SLOW } from './mode.ts';
import { say } from '../texts.ts';

const SAVE = SLOW ? 'cosmic-garden-slow-account' : 'cosmic-garden-account';
interface Account {
  email: string;
  username: string;
  /** The link was opened, and there is a username */
  signedIn: boolean;
  /** One email when a new star system arrives, nothing else */
  reminder: boolean;
}
export const account: Account & { visiting: boolean } = $state({ email: '', username: '', signedIn: false, reminder: false, visiting: false, ...read() });

function read(): Partial<Account> {
  try {
    return JSON.parse(localStorage.getItem(SAVE) ?? '{}');
  } catch {
    return {}; // Not readable: signing in again
  }
}
function save() {
  const { email, username, signedIn, reminder } = account;
  try {
    localStorage.setItem(SAVE, JSON.stringify({ email, username, signedIn, reminder }));
  } catch {
    // Full or forbidden: next time the player signs in again
  }
}

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
/** Pretended: this is where the server sends the email */
export function sendLink(_email: string) {}
/** The link in the email was opened. True: this address has an account, and the player is signed in. False: it still needs a username */
export function openLink(email: string): boolean {
  const same = email.trim().toLowerCase() === account.email.toLowerCase();
  if (!same || !account.username) return false;
  enter(account.email, account.username);
  return true;
}
export function enter(email: string, username: string) {
  const reminder = account.reminder && username === account.username;
  Object.assign(account, { email: email.trim(), username, signedIn: true, reminder, visiting: false });
  save();
}
export function signOut() {
  account.signedIn = false;
  save();
}
export function remind(on: boolean) {
  account.reminder = on;
  save();
}
/** For good, with everything the player had. The other players here are made up and belong to the same game, so a new one begins */
export function deleteAccount() {
  Object.assign(account, { email: '', username: '', signedIn: false, reminder: false });
  try {
    localStorage.removeItem(SAVE);
  } catch {
    // It was never remembered
  }
  startAgain();
}

// ---- usernames, the only typed text in the game that others see
export const [SHORTEST, LONGEST] = [3, 14];
/** What is wrong with a username, in words. Nothing if it is fine */
export function problemWith(name: string): string | undefined {
  if (/[^a-z0-9._]/i.test(name)) return say('signIn.letters');
  if (!/[a-z0-9]/i.test(name)) return say('signIn.oneLetter');
  if (name.length < SHORTEST) return say('signIn.short', { count: SHORTEST });
  if (name.length > LONGEST) return say('signIn.long', { count: LONGEST });
  if (isTaken(name)) return say('signIn.taken');
}
function isTaken(name: string): boolean {
  const wanted = name.toLowerCase();
  if (wanted === 'you') return true; // that is what the game calls the player
  for (let star = 1; star <= starHere(); star++)
    for (const key of World.planets(star).flatMap((p) => World.known(star, p)))
      if ([...World.finders(key), ...World.growers(key).map((x) => x.who)].some((who) => who.toLowerCase() === wanted)) return true;
  return false;
}
