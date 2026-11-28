# build-circuit

## Questions to the user: Lavish only for long ones

Ask questions and option choices in chat (plain text or the AskUserQuestion tool). Switch to a Lavish page only when the question, with its options and tradeoffs, would run past 200 words in chat. Interview-style skills (`grilling`, `interview-me`, `idea-refine`, `prototype`) apply the same 200-word test to each question.

When a question crosses 200 words:

- Split the work by model. You (the main model) do the thinking: decide the question, the options, the tradeoffs, the recommendation, and which visual shows each option. Do not write the HTML yourself.
- Hand that brief to the `lavish-builder` subagent (runs on Sonnet), which writes the page under `.lavish/`, opens it with `lavish-axi`, and returns the file path and review URL. For a follow-up round on the same page, send the revised brief to the same subagent.
- The page is visuals over words: diagrams, mockups, cards, side-by-side comparisons. Short labels and one-line captions - no paragraphs.
- One question per page, with the recommended option marked first.
- In chat, write only one line plus the review link, then collect the answer yourself with `lavish-axi poll <html-file>` (foreground; never kill it).

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
