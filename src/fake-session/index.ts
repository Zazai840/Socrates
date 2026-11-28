import type { FakeSession } from "./player";
import recorded from "./fake-session.json";

export { playFakeSession, SPEAKER } from "./player";
export type { FakeSession, FakeSessionEvent, Line, PlayOptions } from "./player";

/** The recorded demo session: "How does an LLM work, at a high level?" */
export const fakeSession = recorded as FakeSession;
