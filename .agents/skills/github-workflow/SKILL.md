---
name: github-workflow
description: Review and publish a coherent Git commit for Fabriek.io. Use when asked to inspect local changes before a commit, prepare a commit message, commit agreed changes, or push to GitHub.
---

# GitHub workflow for Fabriek.io

1. Read the root `AGENTS.MD` and `MEMORY.MD`. Check the current branch, upstream and remote. The normal destination is `origin/master`. Respect a different branch explicitly selected by the user.
2. Run `git status --short --branch --untracked-files=all`, `git diff` and `git diff --cached`. Read relevant untracked files too. Summarize the changes and identify which belong in the requested commit. Clarify unclear scope before staging.
3. Check the publication scope for credentials (including the VIVES school key), local configuration, dependencies and generated output. Report any suspect path and reason without displaying secret values.
4. Choose relevant existing checks from the [README](../../../README.md). Use `git diff --check` and check syntax for changed JavaScript. For changes affecting play, use the relevant scripts under `tests/`. Report passes, failures and gaps. Discuss unresolved problems before publishing.
5. Propose a short commit message that describes the outcome. When authorized to prepare the commit, stage the agreed paths explicitly and review `git diff --cached` before committing. Keep unrelated work and existing staging intact.
6. Commit or push only when the user explicitly authorizes that action. A request to commit and push authorizes both. Use the existing GitHub remote and normal push. Preserve history and report conflicts, remote divergence or unexpected staged files before taking further action.
7. Verify the resulting commit and branch status. After a push, verify the remote branch points to the intended commit. Report the short commit hash, destination and result.
