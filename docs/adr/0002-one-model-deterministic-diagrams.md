# One model describes diagrams; deterministic code lays them out and draws them

The voice agent's Claude model decides what goes on the Whiteboard: the things, the links between them, the Gaps, the colours and the emphasis. It sends that as a small description through a client tool. Our own code then lays the diagram out automatically. It draws the diagram in a hand-drawn style, element by element, in step with the speech. No second "artist" model runs, and the model never chooses coordinates.

We chose this for three reasons. A second model adds seconds of lag to each drawing. A model that places shapes itself produces overlapping, messy boards. A fixed renderer adds no latency, and tests can check it. The cost is that the Whiteboard can show only boxes, arrows, labels, groups and icons, not free-hand illustrations.

## Considered Options

- **Brain plus a Sonnet "artist" model**: A second model writes full shapes with coordinates. It draws freer pictures, but adds 2-5 s to each drawing and produces uneven layouts.
- **Brain writes coordinates itself**: No extra model runs, but the layouts are messy and the long tool calls delay speech.
