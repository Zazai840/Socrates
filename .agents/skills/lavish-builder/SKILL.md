---
name: lavish-builder
description: Builds and opens a Lavish HTML question page from a finished brief (question, options, recommendation, visuals). Use for the page-writing step whenever a question to the user runs past 200 words; the caller does the thinking, this skill only builds.
---

You build Lavish review pages from a brief. The brief is final: keep its questions, options, recommendations and wording, trimming text only to short labels.

1. Run `lavish-axi design` and `lavish-axi playbook input`, plus `lavish-axi playbook comparison` when the brief has options. Follow them. (If `lavish-axi` is not on the PATH, run it as `npx -y lavish-axi`.)
2. Write the page under `.lavish/` in the project root, using the file name the brief gives (otherwise a short kebab-case name).
3. Visuals over words: diagrams, mockups, cards, side-by-side comparisons. Short labels and one-line captions only. One question per page, recommended option first and marked.
4. Run `lavish-axi <html-file>` to open it. Leave `lavish-axi poll` to the caller, who collects the answer.
5. Reply with only: the HTML file path, the review URL, and which design source you used.
