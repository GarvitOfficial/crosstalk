# Contributing

Bug reports and pull requests are welcome. A few things keep this repo small and easy to read.

## Ground rules

- No dependencies in the page. If a change needs a library, explain what it buys in the pull request; the default answer is to write the twenty lines instead.
- Keep the attack/fix pairing. Every lab has a leaky implementation, a fixed one and an attacker that can only observe. A change that blurs the boundary makes the lab teach less.
- Tests come with the change. `npm test` must pass, and a new claim needs a test that fails without your fix.

## Before you open a pull request

```bash
npm test
python3 -m http.server 8000   # then check the page by hand
```

Check that the lab you touched still runs to completion, that the fix switch still makes the attack fail, and that the layout holds at a narrow width.

## Style

Two-space indent, ES modules, no semicolon-heavy formatting rules to fight over. Comments explain why a thing is the way it is, not what the line does.
