# Builder B brief: the learning logic and the experience

Status: confirmed plan, ready to be turned into a spec. Companion brief: [Builder A](./builder-a-voice-and-diagrams.md).
Vocabulary: every capitalised term (Student, Persona, Help Ladder, Gap, Whiteboard...) is defined in [GLOSSARY.md](../../GLOSSARY.md).
Decisions this brief rests on: [ADR 0001](../adr/0001-app-steers-the-help-ladder.md) (the app steers the Help Ladder), [ADR 0002](../adr/0002-one-model-deterministic-diagrams.md) (one model describes diagrams, code draws them).

## The product in one paragraph

A Student says what they want to learn. Socrates, a blue egg with glasses, speaks aloud (ElevenLabs voice, Claude Sonnet 5.5 brain) and runs the Teaching Loop on each Concept: Diagnose, then the Help Ladder if needed (Challenge, Nudge, Multiple Choice, Reveal), then a Teach-back to Socrates Jr. (a small silent yellow egg that replies only in Thought Bubbles), then an ungraded Stretch Question. While they talk, the Whiteboard fills with hand-drawn diagrams of the Student's Explanation, with Gaps marked. Built for the Build Circuit hackathon (Video + Voice agents track), demo topic: "How does an LLM work, at a high level?".

## What Builder B owns

How the Student is questioned and what they see: the Help Ladder state machine, every word the tutor is told to say (system prompt and per-step instructions), the stage UI (Whiteboard frame, egg Personas, Thought Bubbles, Goal path, Choice cards) and the demo script. Builder A owns the voice agent, the voice connection, the dispatcher and the diagram renderer. The two meet only at the Contract below.

## Step 0, done together with Builder A first (about 30 minutes)

1. Scaffold one Next.js + TypeScript app with Excalidraw installed.
2. Write `src/contract.ts` with the types below. From then on that file, not this document, is the source of truth for the Contract.
3. Record `fake-session.json`: a timed list of client-tool calls and Student lines for the demo topic, plus a tiny player that replays it into the dispatcher. Each builder develops against the player until Integration.

## The Contract (identical in both briefs)

The voice agent calls these client tools in the browser. Calls marked "reply" wait for the app's answer; the rest are fire-and-forget.

```ts
set_goal({ goal: string, depth: string, concepts: string[] })          // reply: Move
report_answer({ concept: string, verdict: "correct" | "wrong",
                summary: string /* one-line paraphrase of the Student */ })   // reply: Move
draw({ diagram: Diagram })                                               // fire-and-forget
mark_gap({ target: string /* node or edge id */, label: string })       // reply: { gap_id }
close_gap({ gap_id: string })                                            // fire-and-forget
show_choices({ question: string, options: { id: string, label: string }[] })  // fire-and-forget
jr_says({ text: string })                                                // fire-and-forget

type Diagram = {
  id: string                       // same id = merge into that diagram; new id = new diagram
  author: "student" | "tutor"      // "tutor" only during Nudge and Reveal
  nodes: { id: string, label: string, kind: "box" | "circle" | "text" | "icon",
           icon?: string, color?: "neutral" | "blue" | "green" | "red" | "yellow",
           emphasis?: boolean }[]
  edges: { id: string, from: string, to: string, label?: string,
           style: "solid" | "dashed" }[]
}

type Move = {
  step: "goal" | "diagnose" | "challenge" | "nudge" | "multiple_choice" | "reveal"
      | "retest" | "teach_back" | "stretch" | "next_concept" | "done"
  active_persona: "socrates" | "jr"
  instruction: string              // what the agent must do next, written by Builder B
}
```

From the app to the agent: typed Student text and Multiple Choice clicks go in as user messages (a click becomes "I pick B: <label>"); state the agent should know without replying to goes in as a contextual update.

## Tasks

### B1. Help Ladder state machine

A pure TypeScript module, no voice or UI inside: `next(state, event) -> { state, move }`, driven by `set_goal` and `report_answer`.

Rules (all confirmed in the design interview):
- Session starts at `goal`. Socrates asks questions until the Goal is specific and measurable, including how deep the Student wants to go; the agent then calls `set_goal` with the Concepts, and the first Concept begins at `diagnose`.
- Wrong answers climb one rung each: `diagnose` -> `challenge` -> `nudge` -> `multiple_choice` -> `reveal` -> `retest`.
- A right answer on any rung goes to `teach_back`.
- A right answer on the first `diagnose` still gets one `challenge` ("are you sure? what about...") before `teach_back`.
- After `reveal`, `retest` asks about the same Concept from a different angle before `teach_back`.
- Failing `teach_back` goes back to `nudge`, not to the start.
- After a passed `teach_back` comes `stretch`: never graded, never blocks; whatever the verdict, the next Move is `next_concept` (or `done` after the last Concept).
- `active_persona` is `jr` only for `teach_back`; every other step is `socrates`. Each change is a Handoff.
- Done when: unit tests cover every transition above, including both Handoffs per Concept and the final `done`.

### B2. Teaching words

Files in the repo that Builder A's agent setup loads; Builder B can change them without touching agent config.
- System prompt: Socrates' character (demands depth, never gives the answer before Reveal, does not flatter), the rule to follow each Move's `instruction` exactly, the rule to call `report_answer` after every Student answer, when to call `draw` (draw the Student's Explanation as they give it; draw as "tutor" only at Nudge and Reveal), and the short natural filler line for slow turns.
- Socrates Jr.'s voice in Thought Bubbles: a curious child, very short, plain words, "but why?" questions that push the Student to first principles.
- One `instruction` template per step, including SMART Goal questions, Challenge, Nudge, Multiple Choice (call `show_choices`), Reveal, Retest and Stretch Questions (open, off-syllabus; Socrates explains it afterwards, then moves on).
- Done when: the fake session reads naturally end to end, and a live session follows every Move without skipping a rung.

### B3. Stage UI

- Whiteboard frame takes most of the screen; Builder A's renderer draws inside it.
- Egg Personas, both always on screen, animated with SVG/CSS:
  - Socrates: blue egg with round glasses.
  - Socrates Jr.: smaller pale-yellow egg, two black dot eyes, a curl of hair on top, no glasses.
  - Both drift slowly around the edges of the screen and never cover the Whiteboard. The Active Persona moves near the board; Socrates bobs in time with its voice (speaking state and volume level come from Builder A's voice bridge). Jr. does a little hop each time it plays the "hm" sound.
- Thought Bubbles: short, easy-to-read text beside Jr., with the "hm" sound and hop.
- Goal path: a slim strip at the top showing each Concept as a dot (done, current, next).
- Choice cards for Multiple Choice, on the Whiteboard; the Student answers by voice ("B") or by clicking.
- Start screen and the text box fallback placement.
- Done when: the fake session plays through with every element visible at the right moment, and nothing overlaps on a 1440x900 laptop screen and on the demo projector resolution.

### B4. Demo script and tuning

Demo topic: "How does an LLM work, at a high level?" (no implementation details).
- Draft Concepts: (1) text is split into tokens, (2) the model predicts the next token as probabilities, (3) training adjusted the model from huge amounts of text to predict better, (4) an answer is next-token prediction repeated in a loop.
- Expected wrong answers that walk the Help Ladder: "it looks the answer up in a database", "it searches the internet", "it understands like a person does".
- Record the demo version of `fake-session.json` from this script; tune instructions until a live run follows it.
- Done when: three live run-throughs hit Diagnose, at least two rungs of the Help Ladder, a Teach-back and a Stretch Question within the demo time slot.

## Integration (with Builder A)

Plug the Help Ladder into the dispatcher, swap the fake-session player for the live agent, then three full run-throughs of the demo topic.

## Out of scope

VEED or any video avatar, accounts or saved sessions, progress kept between visits, mobile layouts, tuning for topics other than the demo topic.

## Verification

- Unit tests for every Help Ladder transition (B1).
- A Playwright run of the fake session: ends with the expected eggs, Thought Bubbles, Goal path and Choice cards on screen.
- Three live end-to-end run-throughs before the demo.

## Open questions

1. A Retest failed after Reveal: loop Reveal and Retest again, or move on? Recommendation: one more Reveal and Retest, then Teach-back anyway so the demo never stalls.
2. Show live captions of Socrates' speech for a noisy venue? Recommendation: yes, a single subtitle line under the Whiteboard.
3. Demo topic: the confirm form's topic choice was left on "How does a circuit light a bulb?", but the notes asked for "How does an LLM work, at a high level?". This brief assumes the LLM topic; if circuits is wanted, only B4 changes.
