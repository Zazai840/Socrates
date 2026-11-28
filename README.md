# Socratic Whiteboard Tutor

A voiced tutor that teaches by questioning, while a shared Whiteboard draws the Student's thinking. Vocabulary: [GLOSSARY.md](GLOSSARY.md). Plans: [docs/briefs](docs/briefs).

## Run it

```sh
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Click **Play fake session** to replay the recorded demo session through the dispatcher; the browser console shows every call and where it was routed. Add `?speed=10` to the URL to play it ten times faster.

## Where things live

| Path | What |
|---|---|
| `src/contract.ts` | The Contract: the seven client tools, `Diagram` and `Move`. The source of truth; change it only by agreement between both builders. |
| `src/dispatcher/` | The single entry point for every client-tool call. `index.ts` wires each tool to its handler; swap a route there when its real handler lands. Bad calls are logged and dropped, never thrown. |
| `src/stage/stage-store.ts` | What the stage shows (Thought Bubble, Choice options). Read it in React with `useStage()`. |
| `src/fake-session/` | The recorded demo session (`fake-session.json`) and the player that replays it into the dispatcher. The player's header comment describes the event format. |
| `src/whiteboard/` | The diagram renderer. `board.ts` keeps every Diagram by id and merges repeat `draw` calls; `layout.ts` places nodes with dagre (left to right, Diagrams stacked top to bottom, existing nodes kept in place where that looks clean) and routes arrows around nodes; `to-excalidraw.ts` turns the board into Excalidraw elements with stable ids; `look.ts` holds the colours (tutor drawings: dashed, Socrates blue). Gaps attach with `board.locate(target)`. |
| `src/components/` | The page: Whiteboard (Excalidraw, redrawn and zoomed to fit on every board change), the play button and a debug line. |
