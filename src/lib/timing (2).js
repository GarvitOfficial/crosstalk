// Timing side channel: a comparison that exits on the first mismatch leaks
// the length of the matching prefix through how long it takes.
const DEFAULT = { baseMs: 0.8, perCharMs: 1.1, jitterMs: 0.35 };

export function compareDuration(guess, secret, opts = {}) {
  const { baseMs, perCharMs, jitterMs } = { ...DEFAULT, ...opts };
  let matched = 0;
  const n = Math.min(guess.length, secret.length);
  while (matched < n && guess[matched] === secret[matched]) matched++;
  const jitter = (Math.random() * 2 - 1) * jitterMs;
  return baseMs + matched * perCharMs + jitter;
}

// Constant-time comparison: the loop always runs over the full secret.
export function compareDurationConstantTime(guess, secret, opts = {}) {
  const { baseMs, perCharMs, jitterMs } = { ...DEFAULT, ...opts };
  let diff = 0;
  for (let i = 0; i < secret.length; i++) {
    diff |= (secret.charCodeAt(i) || 0) ^ (guess.charCodeAt(i) || 0);
  }
  const jitter = (Math.random() * 2 - 1) * jitterMs;
  return baseMs + secret.length * perCharMs + jitter;
}

export function mean(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function stdev(xs) {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1));
}

// One attack step: try every candidate at this position, keep the slowest.
// Returns the ranked candidates and the winner, exactly as the attack would.
export function probePosition({ secret, prefix, alphabet, samples = 24, constantTime = false }) {
  const results = [];
  for (const ch of alphabet) {
    const guess = prefix + ch;
    const times = [];
    for (let i = 0; i < samples; i++) {
      times.push(constantTime
        ? compareDurationConstantTime(guess, secret)
        : compareDuration(guess, secret));
    }
    results.push({ ch, meanMs: mean(times), sdMs: stdev(times) });
  }
  results.sort((a, b) => b.meanMs - a.meanMs);
  const margin = results[0].meanMs - results[1].meanMs;
  const noise = (results[0].sdMs + results[1].sdMs) / 2 / Math.sqrt(samples);
  return { ranked: results, best: results[0].ch, margin, noise, confident: margin > 2 * noise };
}

export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
