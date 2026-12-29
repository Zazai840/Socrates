# Development

```sh
npm run dev         # start the dev server on http://localhost:3000
npm run typecheck   # check types
npm run build       # production build
npm start           # serve the production build
```

During a session, the browser console logs every client-tool call and where the dispatcher sent it. Each line starts with `[dispatcher]`.

## Checking the silent Socrates Jr. handoff

This check confirms that when a `report_answer` reply hands over to Socrates Jr., the agent stays silent and speaks only through a `jr_says` Thought Bubble. It needs the live session setup in [Configuration](configuration.md).

1. Open `http://localhost:3000/?jr-handoff=1` and open the browser console. The flag makes the Help Ladder answer every `report_answer` with a Socrates Jr. Move whose instruction reads "Respond only with a jr_says call and say nothing".
2. Click **Start talking**, allow the microphone and let Socrates greet you.
3. Answer his question with something short and checkable, for example "A token is a small piece of a word."
4. Watch the console for these, in order:
   - `[dispatcher] report_answer -> help ladder` with `active_persona: "jr"` in the reply.
   - `[dispatcher] jr_says -> stage store` with a short line, then `[hm] playing /sfx/hm-N.mp3`. The Thought Bubble appears and you hear an "hm".
   - No `[voice] Socrates: ...` line and no Socrates audio between the `report_answer` and the `jr_says`.
5. A try passes only if all three hold. Give another answer for the next try, and reload the page between tries if the agent gets confused. Record pass or fail for 5 tries.
6. If any try fails, repeat steps 1 to 5 with `?jr-handoff=a`, the fallback (a) from issue #7.

If fallback (a) also fails, move to fallback (b) from issue #7: a server route that asks Claude for the Thought Bubble text. Record the outcome on issue #10.
