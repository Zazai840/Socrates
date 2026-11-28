import { useStage } from "@/stage/stage-store";

/** Gap between bullets appearing, roughly the pace Socrates names them. */
const BULLET_DELAY_MS = 700;

/**
 * The agreed Goal and its Concepts, shown once set_goal lands. The bullets
 * fade in one by one while Socrates introduces the path; the current Concept
 * is highlighted and finished ones are ticked.
 */
export function GoalPlan() {
  const { ladder } = useStage();
  if (!ladder.concepts.length) return null;
  const done = ladder.step === "done";

  return (
    <aside className="goal-plan" aria-label="Session goal" key={ladder.goal}>
      <p className="goal-plan-label">Goal</p>
      <p className="goal-plan-goal">{ladder.goal}</p>
      <ol>
        {ladder.concepts.map((concept, index) => {
          const state = done || index < ladder.conceptIndex ? "finished" : index === ladder.conceptIndex ? "current" : "upcoming";
          return (
            <li key={concept} data-state={state} style={{ animationDelay: `${(index + 1) * BULLET_DELAY_MS}ms` }}>
              {concept}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
