# Builder A brief: voice, calls and the diagram pipeline

Status: confirmed plan, ready to be turned into a spec. Companion brief: [Builder B](./builder-b-experience-and-learning.md).
Vocabulary: every capitalised term (Student, Persona, Help Ladder, Gap, Whiteboard...) is defined in [GLOSSARY.md](../../GLOSSARY.md).
Decisions this brief rests on: [ADR 0001](../adr/0001-app-steers-the-help-ladder.md) (the app steers the Help Ladder), [ADR 0002](../adr/0002-one-model-deterministic-diagrams.md) (one model describes diagrams, code draws them).

## The product in one paragraph

A Student says what they want to learn. Socrates, a blue egg with glasses, speaks aloud (ElevenLabs voice, Claude Sonnet 5.5 brain) and runs the Teaching Loop on each Concept: Diagnose, then the Help Ladder if needed (Challenge, Nudge, Multiple Choice, Reveal), then a Teach-back to Socrates Jr. (a small silent yellow egg that replies only in Thought Bubbles), then an ungraded Stretch Question. While they talk, the Whiteboard fills with hand-drawn diagrams of the Student's Explanation, with Gaps marked. Built for the Build Circuit hackathon (Video + Voice agents track), demo topic: "How does an LLM work, at a high level?".

## What Builder A owns

Everything between the Student's microphone and the pixels on the Whiteboard: the ElevenLabs voice agent, the voice connection in the browser, the client-tool dispatcher, the diagram renderer, the tricks that make it feel real-time, and the one sound asset. Builder B owns the Help Ladder logic, the teaching words (system prompt and per-step instructions) and the stage UI. The two meet only at the Contract below.

## Step 0, done together with Builder B first (about 30 minutes)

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

### A1. Silent Jr. turn spike (do first: riskiest)

Prove that while `active_persona` is `jr`, the agent produces no spoken audio and instead calls `jr_says` with a short line.
- Done when: in a live session, a `report_answer` reply that hands off to Jr. is followed by a `jr_says` call and zero Socrates audio, on 5 of 5 tries.
- If it cannot be made reliable, fall back in this order and tell Builder B: (a) the tool reply instructs "respond only with a jr_says call and say nothing"; (b) a small server route asks an LLM directly for the Thought Bubble text from the recent transcript, outside the voice agent (this is the only part of the plan that needs our own LLM API key; use whichever provider we hold a key for).

### A2. ElevenLabs agent setup

- One agent, LLM Claude Sonnet 5.5 as an ElevenLabs built-in model (served and billed by ElevenLabs, no Anthropic key needed; Claude Opus 5.5 or a built-in GPT model is a one-dropdown swap), one voice for Socrates.
- Connection type websocket (WebRTC does not deliver audio timing events, which A5 needs).
- Client tools defined exactly as the Contract; `set_goal`, `report_answer` and `mark_gap` wait for a response.
- The system prompt and first message are loaded from Builder B's files in the repo, so Builder B can change wording without touching agent config.
- The API key stays on the server: a Next.js route hands the browser a signed session URL.
- Done when: a session starts from the app, Socrates greets, and every tool call reaches the browser with valid arguments.

### A3. Voice bridge and dispatcher

- Start and end a session from the browser; microphone permission flow; Student interruptions allowed.
- A text box fallback for a noisy venue: typed lines go in as user messages.
- One dispatcher routes every client-tool call to its handler: the Help Ladder (Builder B), the renderer (A4), the stage store (Builder B). The fake-session player feeds the same dispatcher.
- Expose to the stage UI: whether Socrates is speaking and the live output volume level (Builder B uses it to make the Socrates egg bob in time).
- Done when: the whole fake session and a live session both drive the app through the same dispatcher.

### A4. Diagram renderer

- Turns each `Diagram` into hand-drawn Excalidraw shapes: deterministic auto-layout decides every position (the model never sends coordinates).
- Merges by id: repeated calls with the same diagram id add or update elements without moving existing ones more than needed.
- Elements appear one at a time (short draw-in or fade, staggered) so the board fills as Socrates talks.
- Tutor-authored diagrams look distinct from Student-authored ones (for example a different colour or dashed outline).
- Gaps: `mark_gap` puts a red "?" with its label next to the target; `close_gap` turns it into a green tick.
- The board keeps all content in view (zoom or pan to fit as it grows).
- Done when: every diagram in the fake session renders with no overlapping shapes or labels, and a snapshot test pins the output for a fixed input.

### A5. Feels real-time

- Between the Student finishing and Socrates' first audio, and while a drawing is pending, show a pencil "sketching" animation on the Whiteboard.
- Pace element draw-in to the speech (audio timing events from the websocket connection).
- Socrates opening a slow turn with a short natural filler ("Hmm, let's see...") is a prompt instruction: provide the timing data, Builder B writes the words.
- Done when: in a live session there is never more than about one second with no sound or visible motion after the Student stops talking.

### A6. Sound asset

- Generate the inquisitive "hm" once with ElevenLabs Sound Effects (2-3 variants) and commit them under `public/`.

## Integration (with Builder B)

Plug the Help Ladder into the dispatcher, swap the fake-session player for the live agent, then three full run-throughs of the demo topic.

## Out of scope

VEED or any video avatar, accounts or saved sessions, a second "artist" model, free-hand illustrations, mobile layouts.

## Verification

- Unit/snapshot tests for the renderer (A4).
- A Playwright run of the fake session: ends with the expected diagrams, Gaps, Thought Bubbles and Choice cards on screen.
- Three live end-to-end run-throughs before the demo.

## Open questions

1. Auto-layout library: dagre (simpler) or ELK (better for grouped diagrams)? Recommendation: dagre, switch only if diagrams look cramped.
2. Track check: the Video + Voice judge is from VEED and VEED is no longer used. Recommendation: stay in Video + Voice; ElevenLabs alone fits "voice agents".
