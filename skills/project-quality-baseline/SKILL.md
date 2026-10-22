---
name: project-quality-baseline
description: 'Trigger: project quality baseline, setup ESLint, JSDoc, import aliases, Husky, coding standards, calidad de codigo, arquitectura inicial. Establish stack-aware architecture and enforceable quality checks.'
license: Apache-2.0
metadata:
  version: '1.0'
---

## Activation Contract

- Use when bootstrapping project standards or explicitly improving an existing quality baseline.
- For audits, inspect and propose only; do not install or edit without authorization.
- Do not apply repository-wide cleanup during an unrelated feature or bug fix.

## Hard Rules

- Inspect manifests, lockfiles, framework configuration, source structure, tests, hooks, CI, and existing standards before editing.
- Preserve the package manager, framework conventions, naming language, and unrelated work. Ask about consequential unresolved choices.
- Configure tools to enforce rules; do not treat this skill as an executable quality gate.
- Keep architecture proportional: separate business rules from UI and external integrations where warranted; create no empty layers or speculative abstractions.
- Never copy Expo, Supabase, domain naming, or dependency versions into unrelated projects.
- Never commit, push, disable checks, or mass-format existing code implicitly.

## Decision Gates

| Situation              | Action                                                                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing tooling       | Extend compatible configuration; avoid duplicate tools.                                                                                         |
| JavaScript/TypeScript  | Align ESLint and Prettier; enable strict typing for new TS projects; assess existing errors before tightening.                                  |
| Public JS/TS contracts | Require meaningful JSDoc where useful; describe behavior, parameters, results, and actual throws; avoid trivial comments and repeated TS types. |
| Alias requested        | Align compiler, runtime/bundler, and test resolution; configure lint separately if alias usage must be mandatory.                               |
| Other stack            | Use native equivalents; do not install JS tooling solely for this skill.                                                                        |
| Git hooks available    | Use Husky/lint-staged for staged JS/TS checks and Commitlint for agreed Conventional Commits.                                                   |
| No Git or CI           | Report the gap; do not initialize Git or choose a CI provider implicitly.                                                                       |

## Execution Steps

1. Identify existing standards and gaps. Define the smallest authorized baseline and architectural boundaries before editing.
2. Add focused failing checks for each new enforceable rule before configuration changes, where deterministic checks apply. Use isolated fixtures for rejected inputs.
3. Configure lint, formatting, types, aliases, and contract documentation as applicable. Keep business terminology and documentation language consistent with the target project.
4. Separate fast staged-file hooks from full-project checks. Provide an aggregate read-only quality command; include applicable tests. Wire existing CI to the same checks so bypassed local hooks are not the only defense.
5. Verify valid and invalid examples, alias resolution, and hook rejection in isolated Git state. Never make test commits in the user's working tree. Confirm CI commands match local commands; do not claim remote CI passed without evidence.
6. Update architecture and coding standards with actual commands, boundaries, JSDoc scope, hook coverage, and manual-review limits. Run focused checks and the applicable suite; report unavailable checks without claiming success.

## Output Contract

- Return files changed, enforced versus advisory rules, verification commands and results, and remaining gaps.
- Distinguish lint-staged coverage from full-project type checking and tests; never promise hooks guarantee good architecture.

## References

- Read the target project's architecture and coding standards when present; do not assume this source project's conventions apply elsewhere.
