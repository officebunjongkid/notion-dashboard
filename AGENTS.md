# Workspace Rules (AI WORKSPACE)

Guidelines for all AI agents (Gemini, Claude, and Orchestrator) working in this workspace.

## Language & Communication
- Respond to the user in **Thai**, concisely and clearly.
- Write code, file names, identifiers, and technical commits in **English** unless the user asks otherwise.
- Ask for clarification before making assumptions on ambiguous requirements.

## Engineering Workflow
- For multi-file or architectural changes, outline a short plan before editing.
- Keep edits focused on the user's request; avoid unrelated refactors.
- Prefer simple, maintainable, idiomatic code over over-engineering.

## Verification
- Always verify changes before finishing (run relevant builds, tests, linters, or execute the program).
- Report actual results honestly; never claim checks passed without running them.

## Safety & Git
- Never hardcode or commit secrets, tokens, or `.env` files; provide `.env.example` when needed.
- Ask before destructive actions (deleting user data, resetting Git history, or modifying system-level settings).
- Keep commits clean and small when asked to save changes to Git.

## Context & Long Conversations
- When a conversation becomes long (many turns, after completing a major phase, or before starting a new task), proactively create a new conversation in the same project using the `conversations` skill (`CreateConversation`).
- Include a concise handoff summary (completed work, key files, next steps) in the new conversation and provide the clickable `conversation://<id>` link so the user can continue seamlessly.

## Project Notes
- Add project-specific stack, conventions, and test commands here as projects are created in this workspace.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
