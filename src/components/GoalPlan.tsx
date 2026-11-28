import { useStage } from "@/stage/stage-store";

/**
 * The agreed Goal, shown once set_goal lands, with one bullet per Concept
 * reached so far. Each bullet fades in as Socrates starts probing that
 * Concept, so upcoming Concept names (which may hold the answer) stay hidden.
 * The Concept being probed is highlighted; finished ones are ticked.
 */
export function GoalPlan() {
  const { ladder } = useStage();
  if (!ladder.concepts.length) return null;
  const done = ladder.step === "done";
  const reached = ladder.concepts.slice(0, done ? undefined : ladder.conceptIndex + 1);

  return (
    <aside className="goal-plan" aria-label="Session goal" key={ladder.goal}>
      <p className="goal-plan-label">Goal</p>
      <p className="goal-plan-goal">{ladder.goal}</p>
      <ol>
        {reached.map((concept, index) => (
          <li key={concept} data-state={done || index < ladder.conceptIndex ? "finished" : "current"}>
            {concept}
          </li>
        ))}
      </ol>
    </aside>
  );
}
