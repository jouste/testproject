# Pigs: Copilot instructions

Read [AGENTS.md](../AGENTS.md) for the full project context, rules, deck
composition, and design decisions. Update AGENTS.md as needed whenever rules,
decisions, deck contents, or persistence behavior change.

- Pigs is a dependency-free HTML, CSS, and JavaScript card game; open `index.html` directly.
- `game.js` owns rules and state; keep it compatible with the Windows JScript test runner.
- Run rule tests with `cscript //nologo tests\game.test.js`.
- Preserve the user's artwork in `cards\` and existing local saves.
