# Socratic Whiteboard Tutor

**A voice tutor that teaches by asking, not telling, while a shared Whiteboard sketches your thinking as you explain it.**

![A finished session: the Goal card on the left, the Whiteboard diagrams in the middle, and Socrates speaking on the right](docs/images/session.png)

Tell Socrates what you want to understand. He asks what you already know, draws your answer on the Whiteboard and flags each gap with a question mark. Each wrong answer brings a bigger hint. When you have the answer, you teach it to Socrates Jr., a curious child who follows only plain words.

## Features

- **Talk or type.** Speak to Socrates, or type whenever you like. If you block the microphone, he still answers out loud.
- **A Goal you agree on.** Socrates pins down your topic, who you want to explain it to and how deep to go. The Goal card fills in as you talk, then lists the Concepts ahead.
- **A Whiteboard that draws along.** Boxes and arrows appear in a hand-drawn style, in step with the speech. A question mark marks each Gap. A tick replaces it once you close the Gap.
- **The Help Ladder.** Each wrong answer earns a bigger hint: a Challenge ("Are you sure?"), then a Nudge with a sketch, then a Multiple Choice, then a Reveal.
- **Teach-back.** Once you have the answer, you explain it to Socrates Jr., who replies in Thought Bubbles with a small "hm".
- **A recorded demo.** A full session plays in about three minutes, with no API keys.

## Quick start

You need Node.js 20.9 or newer.

```sh
git clone https://github.com/Zazai840/Socrates.git
cd Socrates
npm install
npm run dev
```

Open <http://localhost:3000> and click **Play fake session** to watch the recorded demo. The demo needs no API keys.

To talk to Socrates yourself, set up an ElevenLabs agent and click **Start talking**. [Configuration](docs/configuration.md) lists the settings.

## Documentation

- [Usage](docs/usage.md): a session, screen by screen.
- [Controls and URL options](docs/controls.md): what each button does, and the options you can add to the URL.
- [Configuration](docs/configuration.md): the ElevenLabs agent, the environment variables and the words Socrates says.
- [How it works](docs/how-it-works.md): how the voice agent and the app split the work.
- [Project structure](docs/project-structure.md): what each folder holds.
- [Development](docs/development.md): the commands and the Socrates Jr. handoff check.
- [GLOSSARY.md](GLOSSARY.md): the project's terms, such as Gap, Help Ladder and Teach-back.
