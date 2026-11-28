# build-circuit

## Questions to the user: Lavish only for long ones

Ask questions and option choices in chat (plain text, or your agent's built-in question tool if it has one). Switch to a Lavish page only when the question, with its options and tradeoffs, would run past 200 words in chat. Interview-style skills (`grilling`, `interview-me`, `idea-refine`, `prototype`) apply the same 200-word test to each question.

When a question crosses 200 words:

- Split the work by model. You (the main model) do the thinking: decide the question, the options, the tradeoffs, the recommendation, and which visual shows each option. The HTML is the builder's job.
- Hand that brief to a subagent on a smaller, faster model that follows the `lavish-builder` skill (in Claude Code: the `lavish-builder` agent, on Sonnet). It writes the page under `.lavish/`, opens it with `lavish-axi`, and returns the file path and review URL. For a follow-up round on the same page, send the revised brief to the same subagent. If your agent has no subagents, follow the `lavish-builder` skill yourself.
- The page is visuals over words: diagrams, mockups, cards, side-by-side comparisons. Short labels and one-line captions - no paragraphs.
- One question per page, with the recommended option marked first.
- In chat, write only one line plus the review link, then collect the answer yourself with `lavish-axi poll <html-file>` (foreground; never kill it).

## Skills

All project skills live in `.agents/skills/`, the shared skills folder coding agents read. `.claude/skills` is a symlink to it, because Claude Code reads only that path. Add and edit skills in `.agents/skills/`.

Most skills are copies of two upstream collections, kept unmodified so updating is a re-copy of their `skills/` folders:

- Matt Pocock's skills v1.3.1 (github.com/mattpocock/skills): the 27 skills listed in its `.claude-plugin/plugin.json`
- Addy Osmani's agent-skills v0.6.18 (github.com/addyosmani/agent-skills)

`lavish` and `lavish-builder` belong to this project.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
