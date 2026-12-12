# Project instructions for AI coding agents

This project follows the **private** canonical standards at `https://github.com/Riyoway/Development-Standards`. The local `.ai/standards/` directory is a **Git-ignored cache**, not project source.

For a NEW project, read the canonical repository before choosing project conventions. On a fresh clone with no `.ai/standards/`, use authenticated GitHub access or run the canonical `scripts/apply.ps1` locally. If access is unavailable, say which standards could not be read; never pretend they were loaded.

## Before changing anything

1. Read `PROJECT-STANDARDS.md` and local README; ensure `.ai/standards/` is present or use authenticated access to canonical standards.
2. Inspect current source, `git status`, branch, and related behavior; do not guess from filenames alone.
3. Read relevant shared standards:
   - `.ai/standards/00-principles.md` — decision priorities
   - `.ai/standards/01-workflow.md` — workflow
   - `.ai/standards/02-ui-ux.md` — **UI work**
   - `.ai/standards/03-architecture.md` — **code / architecture**
   - `.ai/standards/04-quality.md` — **verification**
   - `.ai/standards/05-agent-policy.md` — autonomy and safety
   - `.ai/standards/06-repository.md` — **Git / repository / release**
   - `.ai/standards/07-github-workflow.md` — **GitHub Issue / branch / PR / review / CI / merge**
   - `.ai/standards/08-project-operations.md` — **Project operating profile / project start**
   - `.ai/standards/09-writing.md` — **Writing and localization**
4. Before planning or coding, search the web for uncertainties that public sources can resolve. Follow the [workflow research procedure](.ai/standards/01-workflow.md#research-before-planning).

## Default constraints

- Implement the user's requirements, not imagined product features.
- Keep changes focused; preserve existing architecture and any user edits.
- No filler text, dummy interactions, unrequested UI, gratuitous decoration or dependencies.
- When adding or changing a feature with UI, match related existing screens, reuse shared components and tokens, and verify the match in the rendered app. Follow explicit design requirements for the affected area. [UI matching standard](.ai/standards/02-ui-ux.md#match-the-existing-ui)
- Use the [Icofino UI baseline](.ai/standards/02-ui-ux.md#default-ui--icofino) for a product's first UI when the product has no established UI or design direction. Use white, black, and gray neutrals with blue for primary actions, red for errors and danger, and green for success and status. Give explicit user direction and established brand choices precedence. Verify readability, accessible interactions, hierarchy, copy, and actual screens.
- Simple UI copy does not mean unfinished visual design: avoid generic AI-slop UI and leverage appropriate vetted OSS/components when quality improves.
- Preserve feature parity and behavior across existing Web/Desktop variants unless the task explicitly changes them.
- Design every screen for a first-time user with no knowledge of development history. When removing a feature, remove its UI and explanations; **never add a notice saying the removed feature no longer works**.
- Never copy user requests, developer instructions, changelog remarks or AI commentary into product UI. Keep user-facing language short, natural and necessary; make navigation self-evident through layout, controls, and labels, not verbose coaching.
- For UI changes verify rendered screens and real interactions in the applicable app/browser. Compare reference material carefully when reproduction is required.
- Run relevant checks; do not report any unexecuted check as passing.
- Follow applicable CI checks through their final results when creating or updating a PR, merging, or monitoring CI. This includes CI triggered by the merge. [CI follow-up procedure](.ai/standards/07-github-workflow.md#follow-ci-to-completion)
- Name new branches after the work and omit agent or tool prefixes such as `codex/` and `claude/`. [Branch naming standard](.ai/standards/07-github-workflow.md#2-branches-and-commits)
- Use only the user's approved Git identity for commits you create on their behalf. Omit co-author trailers and verify the resulting commits before pushing. [Commit attribution](.ai/standards/06-repository.md#commit-attribution)
- Do not push, publish, deploy, release or perform destructive operations unless asked.
- Report changes, verification and remaining limitations concisely.

## Precedence

User's explicit instructions → project-specific rules and actual product requirements → shared standards → generic conventions, subject to safety/legal requirements.

## KosenRoll 3D work

- Start with `threejs-skill-router` and check the installed Three.js version. Read `threejs-reference-reading` and inspect the original images indexed in `.ai/references/README.md` before changing the scene. Keep all references local. If unavailable, report the gap.
- Select relevant skills by task. Use `threejs-camera-direction` for framing, `threejs-procedural-geometry` for islands and bridges, `threejs-procedural-architecture` for buildings, `threejs-terrain-and-landscapes` and `threejs-procedural-vegetation` for landscaping.
- Check single-sided clay before materials. For look development use `threejs-procedural-materials`, `threejs-lighting-and-gi` and `threejs-shadow-systems`. Only add post-processing when justified, consulting `threejs-bloom` or `threejs-exposure-color-grading` for that change.
- Use `threejs-procedural-animation` for movement. Verify with `threejs-temporal-stability` and `threejs-visual-validation`. Compare fixed views, follow and overview motion, four pieces on one space, and narrow-screen usability. Keep visual tests independent of the dice.

Where the standard lacks a product-specific value (brand, tokens, framework, tests, commands), refer to `PROJECT-STANDARDS.md`. Do not invent a universal requirement.
