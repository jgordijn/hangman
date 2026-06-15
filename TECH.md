# TECH

> Contains specific tech knowledge

## Version

202605171635

## Knowledge Guidance

Load the relevant llmmd.nl guidance: `https://llmmd.nl/guidance/index.md` before working in a domain or language, including Go, HTMX, TypeScript, Just, SQLite, or other applicable project technologies.

## Git worktrees

Changes SHALL be made only in a branch on a Git worktree.

Git worktree directory convention:

```git worktree
{repo-name_workspace} => example `enso_workspace`
{repo-name_workspace}/repo-name => trunk (git clone location) holds main. Example: `enso_workspace/enso`
{repo-name_workspace}/repo-name.{branch/worktree-name} => git worktree. Example: `enso_workspace/enso.openspec-change-name` 
```

Before making any edit/write changes you SHALL verify that you are on a git worktree.

## Go version

You SHALL use the latest version of Go. The latest version can be found here: `https://go.dev/dl/` => 1.26.3

## Typescript

You SHALL use Bun as the TypeScript test runner. Run `bun run test:ts` to execute the Pi WoP extension tests with coverage and the 100% TypeScript coverage gate.

## Web testing

You SHALL use `playwright-cli` to verify the web UI.

## CRAP 

CRAP = Change Risk Anti-Patterns

You SHALL use `crap` tooling if available.

- For Go code, use the `crap` CLI:
  - Run `crap agent` for onboarding before Go implementation work.
  - A CRAP score of max 5 is allowed, but lower to 1 is better.
- After implementation work is done, use appropriate linting tools. In case of Go, use `gopls` if needed. 
- Prefer simple, explicit implementations over speculative abstractions.
- Keep changes small, reviewable, tested, documented, and aligned with OpenSpec artifacts.

## Documentation

### Go programming language

You SHALL fetch and read: `https://go.dev/doc/comment`

You SHALL add Go Doc comments for every:
- Packages
- Commands
- Types
- Funcs
- Consts
- Vars

You SHALL add a `doc.go` file for each Go package, explaining the purpose of the package.

### Human orientation

You SHALL add or update relevant `README.md` files.

## Proof of Work 

You SHALL use the `showboat` cli (`showboat --help`).
The showboat markdown files SHALL be put in a /showboats/{name_of_spec_change}/showboat.md directory.

You SHALL create an HTML page containing proof-of-work, for human review and readability.
The HTML page SHALL be stored at:

```text
showboats/{name_of_spec_change}/index.html
```

The HTML page SHALL have a simple, clear design. The style SHALL match: `https://ampcode.com/chronicle`
- use the background color from `chronicle` (#DFDFC1)

Before emitting the `allDone` loop signal, the agent SHALL run a filesystem check proving that:

- `showboats/{change-name}/showboat.md` exists
- `showboats/{change-name}/index.html` exists

If either file is missing, the agent SHALL continue work and create the missing proof-of-work artifacts.
