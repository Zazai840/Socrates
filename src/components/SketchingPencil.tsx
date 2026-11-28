"use client";

import { useSketching } from "@/pacing/sketching";
import styles from "./SketchingPencil.module.css";

/** The scribble the pencil traces, in the component's 64 x 40 px box. */
const SCRIBBLE = "M6 30 q 5 -9 10 0 t 10 0 t 10 0 t 10 0 t 10 0";

/**
 * The sketching pencil: a small pencil scribbling in the Whiteboard's top
 * right corner while Socrates is about to answer or a drawing is still coming
 * in (see `@/pacing/sketching`). Its whole look lives in
 * SketchingPencil.module.css.
 */
export function SketchingPencil() {
  const visible = useSketching();
  return (
    <div className={styles.pencil} data-visible={visible} data-testid="sketching-pencil">
      <span className={styles.srOnly} role="status">
        {visible ? "Sketching" : ""}
      </span>
      <svg className={styles.scribble} viewBox="0 0 64 40" aria-hidden="true">
        <path d={SCRIBBLE} pathLength={1} />
      </svg>
      <svg
        className={styles.tool}
        style={{ offsetPath: `path("${SCRIBBLE}")` }}
        viewBox="0 0 32 32"
        aria-hidden="true"
      >
        {/* A pencil pointing left, tip at (0, 5), turned to point down-left with the tip at (2, 30). */}
        <g transform="translate(2 30) rotate(-45) translate(0 -5)">
          <path className={styles.wood} d="M0 5 L8 0.5 L8 9.5 Z" />
          <path className={styles.lead} d="M0 5 L3 3.3 L3 6.7 Z" />
          <rect className={styles.body} x="8" y="0.5" width="15" height="9" />
          <rect className={styles.ferrule} x="23" y="0.5" width="3" height="9" />
          <rect className={styles.eraser} x="26" y="0.5" width="4.5" height="9" rx="1.5" />
        </g>
      </svg>
    </div>
  );
}
