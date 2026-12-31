import { arrived, heroOf, supabase } from './cloud';
import { asked, copyOf, guestHero, playAs, remember, remembered, deviceId } from './store';
import { plan } from './sync';
import { CLASSES, CLASS_IDS } from '../shared/classes';
import type { Save } from '../shared/save';

/** The account part of the title screen: log in, sign up, log out, and choosing between two heroes. */
const $ = (id: string) => document.getElementById(id)!;
const show = (id: string, on: boolean) => { $(id).hidden = !on; };
const say = (message: string, bad = false) => { $('note').textContent = message; $('note').classList.toggle('bad', bad); };
const value = (id: string) => ($(id) as HTMLInputElement).value;
const here = () => location.origin + location.pathname;

function reason(e: { code?: string; message: string; status?: number }): string {
  if (e.code === 'invalid_credentials') return 'That email and password do not match an account.';
  if (e.code === 'email_not_confirmed') return 'Please open the link in the email we sent you first.';
  if (e.code === 'user_already_exists' || e.code === 'email_exists') return 'That email already has an account. Log in instead.';
  if (e.code === 'weak_password') return 'Please choose a stronger password.';
  if (e.code === 'same_password') return 'That is already your password. Choose a different one.';
  if (e.code === 'email_address_invalid') return 'That email address does not look right.';
  if (e.code === 'over_email_send_rate_limit' || e.status === 429) return 'Too many tries. Please wait a while and try again.';
  return e.status ? `That did not work: ${e.message}` : 'Could not reach the server. Check your connection and try again.';
}
/** Runs one request with the buttons off, so it cannot be sent twice. */
async function busy(message: string, act: () => Promise<void>) {
  const all = [...document.querySelectorAll<HTMLButtonElement>('#account button, #play')].filter(b => !b.disabled); for (const b of all) b.disabled = true; say(message);
  try { await act(); } catch (e) { say(reason(e as Error), true); } finally { for (const b of all) b.disabled = false; }
}
function pick<T>(question: string, options: { label: string; value: T }[]): Promise<T> {
  return new Promise(done => {
    $('question').textContent = question; $('answers').replaceChildren(...options.map((o, k) => { const b = document.createElement('button'); b.id = `answer-${k}`; b.textContent = o.label; b.addEventListener('click', () => { show('choice', false); show('play', true); show('account', true); show('tips', true); done(o.value); }); return b; }));
    show('choice', true); show('tips', false); show('play', false); show('account', false);
  });
}
const about = (s: Save) => `${CLASS_IDS.flatMap(k => s.heroes[k] ? [`${s.heroes[k].name ? `${s.heroes[k].name}, ` : ''}level ${s.heroes[k].level} ${CLASSES[k].name}`] : []).join(' and ')}, ${s.gold} gold`;

function setup() {
  const form = (on: boolean) => { show('login', on); show('tips', !on); show('showLogin', !on); say(''); if (on) $('email').focus(); };
  $('showLogin').addEventListener('click', () => form(true)); $('closeLogin').addEventListener('click', () => form(false));
  $('login').addEventListener('submit', e => { e.preventDefault(); void busy('Logging in...', async () => { const { error } = await supabase.auth.signInWithPassword({ email: value('email').trim(), password: value('password') }); if (error) throw error; location.reload(); }); });
  $('signup').addEventListener('click', () => {
    if (!($('login') as HTMLFormElement).reportValidity()) return;
    void busy('Creating your account...', async () => {
      const { data, error } = await supabase.auth.signUp({ email: value('email').trim(), password: value('password'), options: { emailRedirectTo: here() } }); if (error) throw error;
      if (data.session) location.reload(); else say('Check your email and open the link to finish. If you already have an account, log in instead.');
    });
  });
  $('forgot').addEventListener('click', () => { if (!($('email') as HTMLInputElement).reportValidity()) return; void busy('Sending...', async () => { const { error } = await supabase.auth.resetPasswordForEmail(value('email').trim(), { redirectTo: here() }); if (error) throw error; say('If that email has an account, a link to set a new password is on its way.'); }); });
  $('logout').addEventListener('click', () => void busy('Logging out...', async () => { await supabase.auth.signOut({ scope: 'local' }); remember(null); location.reload(); }));
}
/** After a "forgot password" link: ask for the new one before going on. */
const newPassword = () => new Promise<void>(done => {
  show('newPassword', true); show('play', false); show('account', false); show('tips', false);
  $('newPassword').addEventListener('submit', e => { e.preventDefault(); void busy('Saving...', async () => { const { error } = await supabase.auth.updateUser({ password: value('password2') }); if (error) throw error; show('newPassword', false); show('play', true); show('account', true); show('tips', true); done(); say('Your new password is set.'); }); });
});

/** Find out who is playing and which hero to open. The game waits for this. */
export async function openHero(): Promise<Save | null> {
  setup();
  const { data, error } = await supabase.auth.getSession().catch(e => ({ data: { session: null }, error: e as Error }));
  const known = remembered(), lost = !!error && !!known, user = data.session ? { id: data.session.user.id, email: data.session.user.email ?? 'your account' } : lost ? known : null;
  if (!user) {
    if (known) { remember(null); say('Please log in again to reach your account.', true); }
    if (arrived.error) say('That email link has expired or was already used. Please try again.', true);
    return guestHero();
  }
  remember(user); show('showLogin', false); show('logout', true); $('who').textContent = `Logged in as ${user.email}`;
  if (arrived.recovery && !lost) await newPassword();
  const remote = heroOf(user.id), copy = copyOf(user.id);
  for (;;) {
    let row; say('Opening your hero...');
    try { if (lost) throw error; row = await remote.read(); } catch (e) {
      console.warn('Could not read the cloud hero:', (e as Error).message);
      if (copy) { say('You are offline. Your progress is kept here and saved to your account later.'); return playAs(user.id, remote, copy.save, copy.revision, true); }
      say('');
      if (await pick('Could not reach your account, so your hero cannot be opened right now.', [{ label: 'Try again', value: true }, { label: 'Play as a guest for now', value: false }])) { if (lost) { location.reload(); return new Promise(() => {}); } continue; }
      say('Playing as a guest. This hero stays in this browser.'); return guestHero();
    }
    say('');
    const p = plan(row, copy, asked(user.id) ? null : guestHero(), deviceId());
    if (p.kind === 'unreadable') { await pick('Your hero was saved by a newer version of the game. Reload the page to update.', [{ label: 'Reload', value: true }]); location.reload(); return new Promise(() => {}); }
    if (p.kind === 'bring') { const bring = await pick(`Bring the hero from this browser to your account? (${about(p.guest)})`, [{ label: 'Yes, bring my hero', value: true }, { label: 'No, start a new hero', value: false }]); asked(user.id, true); return playAs(user.id, remote, bring ? p.guest : null, null, bring); }
    if (p.kind === 'choose') { const cloud = await pick('Your hero was played on two devices. Which one do you want to keep? The other is lost.', [{ label: `Your account's hero: ${about(p.cloud)}`, value: true }, { label: `This device's hero: ${about(p.here)}`, value: false }]); return playAs(user.id, remote, cloud ? p.cloud : p.here, p.revision, !cloud); }
    return playAs(user.id, remote, p.save, p.revision, p.push);
  }
}
