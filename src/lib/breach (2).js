// Compression side channel, BREACH-shaped.
//
// A response that reflects attacker input immediately before a secret and is
// then gzipped compresses better when the guess matches: the compressor can
// reuse the bytes that the guess and the secret share. Each matching byte past
// the three-byte cost of a match token is one byte off the wire, and the wire
// length is visible to anyone on the path.
//
// The length here is a calibrated model of that deflate match cost rather than
// a call into a real gzip implementation, because a real gzip of a few hundred
// bytes is dominated by Huffman coding noise that swamps a one-byte saving. The
// model keeps the mechanism exact: base cost + literal bytes + one byte saved
// per matching character beyond the match token.
export const TOKEN = 'sk-live-9f2c1a77';
// The part an attacker can read off a documentation page or an older token.
export const KNOWN_PREFIX = 'sk-live-';
export const CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789-'.split('');
export const BASE_BYTES = 118; // template, headers and the rest of the body

export function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Compressed length of a response that reflects `guess` right before `secret`.
// The shared run becomes one match token; everything else stays a literal.
export function compressedLength(guess, secret, { jitter = 0.45 } = {}) {
  const matched = commonPrefix(guess, secret);
  const noise = (Math.random() * 2 - 1) * jitter;
  if (matched < 3) {
    // Too short for deflate to bother with a match: everything is a literal.
    return BASE_BYTES + guess.length + secret.length + noise;
  }
  const matchToken = 3;
  const literals = guess.length - matched + (secret.length - matched);
  return BASE_BYTES + matchToken + literals + noise;
}

export function meanLength(guess, secret, samples = 8) {
  let total = 0;
  for (let i = 0; i < samples; i++) total += compressedLength(guess, secret);
  return total / samples;
}

// One attack step: every candidate at this position, keep the shortest response.
export function breachProbe({ secret, prefix, alphabet = CHARS, samples = 8 }) {
  const ranked = alphabet
    .map((ch) => ({ ch, length: meanLength(prefix + ch, secret, samples) }))
    .sort((a, b) => a.length - b.length);
  return {
    ranked,
    best: ranked[0].ch,
    margin: ranked[1].length - ranked[0].length
  };
}
