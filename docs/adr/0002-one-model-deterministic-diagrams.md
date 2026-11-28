# One model describes diagrams; deterministic code lays them out and draws them

The voice agent's Claude model decides what goes on the Whiteboard (the things, the links between them, Gaps, colours, emphasis) and sends that as a small description through a client tool; our own code then auto-lays it out and draws it in a hand-drawn style, element by element, in step with speech. There is no second "artist" model, and the model never chooses coordinates. We chose this because a second model adds seconds of lag per drawing and a model placing shapes itself produces overlapping, messy boards, while a fixed renderer adds no latency and is testable. The cost is that the Whiteboard can only show boxes, arrows, labels, groups and icons, not free-hand illustrations.

## Considered Options

- **Brain plus a Sonnet "artist" model** writing full shapes with coordinates: freer pictures, but 2-5 s extra per drawing and uneven layouts.
- **Brain writes coordinates itself**: no extra model, but messy layouts and long tool calls that delay speech.
