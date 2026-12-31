// A login form that answers "no such user" and "wrong password" differently
// is a user-enumeration oracle: the error tells the attacker whether to keep
// guessing the password at all.
export const USERS = [
  'anita@acme.example', 'rahul@acme.example', 'j.moreau@acme.example',
  'd.okafor@acme.example', 'support@acme.example', 'priya@acme.example',
  'k.tanaka@acme.example', 'm.silva@acme.example', 'ops@acme.example'
];
export const REAL_USERS = new Set([
  'anita@acme.example', 'rahul@acme.example', 'priya@acme.example', 'ops@acme.example'
]);

export function loginAttempt(email, password, { leaky = true } = {}) {
  const known = REAL_USERS.has(email);
  const correct = password === 'correct-horse-battery';
  if (leaky) {
    if (!known) return { ok: false, message: 'No account with that email address.', requests: 1 };
    if (!correct) return { ok: false, message: 'Wrong password for this account.', requests: 1 };
    return { ok: true, message: 'Signed in.', requests: 1 };
  }
  return { ok: known && correct, message: 'Email or password is incorrect.', requests: 1 };
}

// Attacker's pass over a candidate list: with a leaky oracle, one request per
// address tells you which accounts exist, which is the whole point.
export function enumerate(emails, opts = {}) {
  const found = [];
  let requests = 0;
  for (const email of emails) {
    const r = loginAttempt(email, 'guess-one', opts);
    requests += r.requests;
    if (opts.leaky === false) {
      // uniform error: nothing to learn from a single request
      continue;
    }
    if (!/No account/.test(r.message)) found.push(email);
  }
  return { found, requests };
}
