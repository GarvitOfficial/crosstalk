# Architecture

The page is one document, three libraries and a small controller. There is no framework, no bundler and no build step, so what you read is what runs.

## Why three libraries and not one file

Each lab has a leaky implementation, a fixed implementation and an attacker that only sees the outside of both. Keeping the attacker in the same module as the implementation makes the boundary explicit: `probePosition` takes a secret and returns a guess, exactly like an attacker who can only time the endpoint. The tests then swap the implementation for the fixed one and assert the attacker fails, which is the property that matters.

## The timing model

`compareDuration` is a model of a real comparison, not a real network. It charges a base cost, a per-character cost for the matching prefix and uniform jitter, because the thing worth teaching is the shape of the signal: the gap between the right character and the wrong ones grows with the prefix, and jitter is what you average away. `compareDurationConstantTime` charges the full secret length regardless of the guess, which is what a constant-time comparison does.

`probePosition` runs every candidate, takes the mean and the standard deviation, and reports whether the winner is more than two standard errors clear of the runner-up. With the fixed comparison that test fails, which is why the attack stops instead of producing a wrong answer confidently.

## The oracle

`loginAttempt` is the endpoint. With `leaky: true` it distinguishes an unknown address from a wrong password; with `leaky: false` it returns one message and does the same work either way. `enumerate` is the attacker: one request per address, and it keeps the addresses that did not come back "no account". The fixed endpoint makes that filter return nothing, which is the whole point of a uniform error.

## The compression lab

The leak is real and the measurement is a model. A response that reflects attacker input immediately before a secret, then gets gzipped, compresses better when the guess matches: deflate turns the shared run into one match token and saves the bytes it covers. `compressedLength` charges a base cost, one byte per literal, and a three-byte match token for any shared run of three bytes or longer, so every matching character past the token saves two literals, one on each side.

Why not call gzip: a real gzip of a few hundred bytes is dominated by Huffman coding noise. Swapping one character changes the symbol frequencies and moves the output by several bytes, which is larger than the one-byte saving the attack depends on. Real BREACH attacks average over many requests for exactly this reason. The model keeps the mechanism and drops the noise, so the lab shows the shape of the attack without teaching a false precision. `tests/labs.test.js` covers the saving, the recovery, and the case where the reflection is too short for a match token.

The token's `sk-live-` prefix is public on purpose: deflate needs three bytes before a match is worth it, so a real attack brute-forces the first few characters or starts from a known format.

## Rendering

`src/main.js` owns the DOM and the two canvases. The charts are drawn by hand on a device-pixel-ratio-scaled canvas rather than a chart library, because the only thing they show is a ranking and a library would be larger than the page. Attacks run as async loops with a short pause between steps so the readout is legible while it happens; each step is the real computation, and the pause is only presentation.

## Tests

`tests/labs.test.js` uses `node:test` and covers:

- a matching prefix costs measurably more than a mismatching one
- the constant-time comparison does not move with the guess
- the attack recovers the next character, and the fixed comparison leaves no confident winner
- the leaky endpoint distinguishes a known account, and the fixed one does not
- compressed length shrinks when a guess matches the secret, and the probe recovers the token
- a reflection shorter than a match token leaks nothing

Run them with `npm test`.
