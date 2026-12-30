# Crosstalk

A side-channel lab you can run in the browser. Three attacks on code that passes its tests and looks fine in review: a password recovered from how long a comparison takes, accounts enumerated from which error message comes back, and a token read out of how well a response compresses. Each lab has a switch that applies the fix, and the same attack then gets nothing.

**[Open the lab](https://garvitofficial.github.io/starter-hackathon-project/)**

![The three labs on one page](assets/screenshot.png)

## The three labs

**01 · Timing.** A check that returns at the first wrong character takes longer the more characters you get right. The lab measures 24 logins per candidate, takes the mean, keeps the slowest, and appends it. Eight characters fall out in about 7,000 logins with no guessing. Apply the fix and the comparison loops over the whole secret, so the ranking becomes noise and the attack stops.

**02 · Error-message oracle.** "No account with that email" and "wrong password" are two different answers to the same question, so one request per address tells you which accounts exist. The lab walks a list of nine addresses and marks the four real ones. The fix returns one message for both cases, and every row comes back identical.

**03 · Compression.** When a page reflects your input immediately before a secret and gzips the response, a correct guess compresses better, and the wire length is visible to anyone on the path. Starting from the token's known `sk-live-` prefix, the lab recovers the remaining nine characters from length alone. It measures a calibrated model of the deflate match cost rather than a real gzip call, because a real gzip of a few hundred bytes is dominated by Huffman coding noise that hides a one-byte saving. The fix keeps the secret out of the compressed body.

## Run it

```bash
git clone https://github.com/GarvitOfficial/starter-hackathon-project
cd starter-hackathon-project
python3 -m http.server 8000     # or: npx serve .
```

Open `http://localhost:8000`. There is no build step and nothing to install: the page is plain ES modules, the fonts are local, and every number on it is computed in the tab. It works straight from the filesystem too: open `index.html` and the labs run.

## Test it

```bash
npm test
```

`node:test`, no dependencies. The suite asserts both halves of each claim: that the attack works against the naive code, and that it fails against the fixed code, for all three labs.

## Layout

```
index.html            the page
src/main.js           wires the three labs and draws the charts
src/lib/timing.js     the leaky comparison, the constant-time one, the attack
src/lib/oracle.js     the login endpoint and the enumeration pass
src/lib/breach.js     the compressed-length model and the compression probe
styles/main.css       one stylesheet, no framework
assets/               fonts, mark, screenshot
tests/                node:test suite
docs/ARCHITECTURE.md  why the code is shaped this way
```

## Reading

- Paul Kocher, *Timing Attacks on Implementations of Diffie-Hellman, RSA, DSS, and Other Systems* (1996).
- Scott Crosby, Dan Wallach, *Opportunistic Timing Attacks* (2003), on network jitter and how many samples an attack really needs.
- Angelo Prado, Neal Harris, Yoel Gluck, *SSL, gone in 30 seconds* (2013), on BREACH.
- Troy Hunt, *Have I Been Pwned*, and the enumeration disclosures that made "one error message" standard advice.

## Licence

MIT.
