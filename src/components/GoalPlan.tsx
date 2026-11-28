import { useStage } from "@/stage/stage-store";

/**
 * The Goal card. While Socrates is still probing for the Goal, each part
 * agreed so far appears as a bullet. Once set_goal lands it shows the Goal,
 * with one bullet per Concept reached so far: each fades in as Socrates starts
 * probing that Concept, so upcoming names (which may hold the answer) stay
 * hidden. The Concept being probed is highlighted; finished ones are ticked.
 */
export function GoalPlan() {
  const { ladder, goalPoints } = useStage();

  if (!ladder.concepts.length) {
    if (!goalPoints.length) return null;
    return (
      <aside className="goal-plan" aria-label="Session goal">
        <p className="goal-plan-label">Goal</p>
        <ol>
          {goalPoints.map((point) => <li key={point} data-state="finished">{point}</li>)}
        </ol>
      </aside>
    );
  }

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
