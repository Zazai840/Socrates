"use client";

import { useSketching } from "@/pacing/sketching";
import styles from "./SketchingPencil.module.css";

export function SketchingPencil() {
  const visible = useSketching();
  return (
    <div className={styles.indicator} data-visible={visible} data-testid="sketching-pencil" role="status">
      {visible && <><span className={styles.dots} aria-hidden="true"><i /><i /><i /></span> Drawing</>}
    </div>
  );
}
