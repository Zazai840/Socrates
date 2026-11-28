/**
 * The reveal queue: sits between the converted board and Excalidraw, so new
 * Whiteboard elements appear one at a time with a short fade instead of all at
 * once.
 *
 *   const queue = createRevealQueue({ render, onBusyChange })
 *   queue.setTarget(elements)   after every redraw: the whole board as it
 *                               should end up
 *   queue.dispose()
 *
 * Elements are diffed by id against what is already on the board:
 * - an element seen before updates in place (moved, relabelled), no fade;
 * - a new element waits in the queue (in the scene at opacity 0, so the board
 *   can be zoomed to fit its final size) and then fades in.
 *
 * New elements reveal in groups: a shape with its bound label and its
 * `:caption`, an arrow with its label, or a Gap mark (glyph, label and
 * leader line). An arrow waits until both shapes
 * it connects have started to appear, and is revealed as soon as they have, so
 * a diagram builds as "A, B, A -> B, C, B -> C".
 *
 * Pacing: while Socrates speaks, each reveal lands on the start of one of his
 * words (from the voice bridge's audio timing events), at least MIN_GAP_MS and
 * at most MAX_GAP_MS after the previous one. When he is silent (or in the fake
 * session) the reveals are SILENT_GAP_MS apart.
 */
import type { BoardElements } from "@/whiteboard";
import { voiceBridge, type AudioTiming } from "@/voice/voice-bridge";

type Element = BoardElements[number];

/** How long one element takes to fade in. */
const FADE_MS = 220;
/** Gap between reveals when Socrates is silent. */
const SILENT_GAP_MS = 150;
/** While he speaks: never closer than this... */
const MIN_GAP_MS = 120;
/** ...and never further apart than this, even if no word starts in between. */
const MAX_GAP_MS = 450;

export type RevealQueueOptions = {
  /** Put these elements on the canvas. Called on every change and fade frame. */
  render: (elements: BoardElements) => void;
  /** True while elements are waiting or fading in, false once all are shown. */
  onBusyChange?: (busy: boolean) => void;
};

export type RevealQueue = {
  setTarget(elements: BoardElements): void;
  dispose(): void;
};

type Group = { ids: string[]; after: string[] };

/** A piece of a Gap mark (see `to-excalidraw.ts`); group 1 is the whole mark. */
const GAP_PART = /^(.+:gap:[^:]+):(open|closed|label|leader)$/;

/** Group new elements and note which elements each group waits for. */
function groupNew(target: BoardElements, isNew: (id: string) => boolean): Group[] {
  const byLeader = new Map<string, Group>();
  const groups: Group[] = [];
  const ids = new Set(target.map((el) => el.id));

  function leaderOf(el: Element): string {
    if (el.type === "text" && el.containerId && ids.has(el.containerId) && isNew(el.containerId)) {
      return el.containerId;
    }
    if (el.id.endsWith(":caption")) {
      const owner = el.id.slice(0, -":caption".length);
      if (ids.has(owner) && isNew(owner)) return owner;
    }
    // A Gap mark's glyph, label and leader appear together.
    const gap = GAP_PART.exec(el.id);
    if (gap) return gap[1];
    return el.id;
  }

  for (const el of target) {
    if (!isNew(el.id)) continue;
    const leader = leaderOf(el);
    let group = byLeader.get(leader);
    if (!group) {
      group = { ids: [], after: [] };
      byLeader.set(leader, group);
      groups.push(group);
    }
    group.ids.push(el.id);
    if (el.type === "arrow") {
      for (const end of [el.startBinding?.elementId, el.endBinding?.elementId]) {
        if (end && ids.has(end)) group.after.push(end);
      }
    }
  }
  return groups;
}

export function createRevealQueue({ render, onBusyChange }: RevealQueueOptions): RevealQueue {
  let target: BoardElements = [];
  /** id -> when its fade started (performance.now()). Absent = not yet revealed. */
  const revealedAt = new Map<string, number>();
  let pending: Group[] = [];
  /** Start times of Socrates' upcoming words, ascending. */
  let beats: number[] = [];
  let lastRevealAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frame: number | null = null;
  let busy = false;
  let disposed = false;
  /** Opacity-0 copies of waiting elements, kept per element so Excalidraw's shape cache holds. */
  const hidden = new WeakMap<Element, Element>();

  function isFading(now: number): boolean {
    for (const at of revealedAt.values()) if (now - at < FADE_MS) return true;
    return false;
  }

  function setBusy(next: boolean) {
    if (next === busy) return;
    busy = next;
    onBusyChange?.(busy);
  }

  function paint() {
    const now = performance.now();
    const scene = target.map((el) => {
      const at = revealedAt.get(el.id);
      if (at === undefined) {
        let copy = hidden.get(el);
        if (!copy) {
          copy = { ...el, opacity: 0 };
          hidden.set(el, copy);
        }
        return copy;
      }
      const t = (now - at) / FADE_MS;
      if (t >= 1) return el;
      const eased = 1 - (1 - Math.max(0, t)) ** 2;
      return { ...el, opacity: Math.round(el.opacity * eased) };
    });
    render(scene);
    const fading = isFading(now);
    setBusy(pending.length > 0 || fading);
    if (fading && frame === null) {
      frame = requestAnimationFrame(() => {
        frame = null;
        if (!disposed) paint();
      });
    }
  }

  /** The next group allowed to appear: a ready arrow first, else the first ready group. */
  function nextReady(): Group | undefined {
    const ready = (g: Group) => g.after.every((id) => revealedAt.has(id) || g.ids.includes(id));
    const isArrowGroup = (g: Group) =>
      target.some((el) => el.id === g.ids[0] && el.type === "arrow");
    return (
      pending.find((g) => isArrowGroup(g) && ready(g)) ??
      pending.find(ready) ??
      // Nothing is ready (a dependency cycle should not happen): avoid a stall.
      pending[0]
    );
  }

  function revealNext() {
    const group = nextReady();
    if (!group) return;
    pending = pending.filter((g) => g !== group);
    const now = performance.now();
    for (const id of group.ids) revealedAt.set(id, now);
    lastRevealAt = now;
    paint();
  }

  function schedule() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (disposed || pending.length === 0) return;
    const now = performance.now();
    beats = beats.filter((b) => b > now - 50);
    let at: number;
    if (voiceBridge.getState().isSpeaking) {
      const earliest = lastRevealAt + MIN_GAP_MS;
      const beat = beats.find((b) => b >= earliest);
      at = Math.min(beat ?? Infinity, lastRevealAt + MAX_GAP_MS);
      at = Math.max(at, earliest);
    } else {
      at = lastRevealAt + SILENT_GAP_MS;
    }
    timer = setTimeout(() => {
      timer = null;
      revealNext();
      schedule();
    }, Math.max(0, at - now));
  }

  function onAudioTiming({ startedAt, alignment }: AudioTiming) {
    const { chars, char_start_times_ms: starts } = alignment;
    for (let i = 0; i < chars.length; i += 1) {
      const wordStart = /\S/.test(chars[i]) && (i === 0 || /\s/.test(chars[i - 1]));
      if (wordStart) beats.push(startedAt + starts[i]);
    }
    beats.sort((a, b) => a - b);
    schedule();
  }

  const unsubscribe = [
    voiceBridge.onAudioTiming(onAudioTiming),
    voiceBridge.onInterruption(() => {
      beats = [];
      schedule();
    }),
    // Speaking started or stopped: switch between word beats and the fixed gap.
    voiceBridge.subscribe(schedule),
  ];

  return {
    setTarget(elements) {
      const ids = new Set(elements.map((el) => el.id));
      for (const id of [...revealedAt.keys()]) if (!ids.has(id)) revealedAt.delete(id);
      // Re-group everything still waiting, so a group follows the latest board.
      target = elements;
      pending = groupNew(target, (id) => !revealedAt.has(id));
      paint();
      schedule();
    },
    dispose() {
      disposed = true;
      if (timer !== null) clearTimeout(timer);
      if (frame !== null) cancelAnimationFrame(frame);
      for (const off of unsubscribe) off();
      setBusy(false);
    },
  };
}
