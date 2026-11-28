import { useStage } from "@/stage/stage-store";

/**
 * The Goal card. While Socrates probes for the Goal it fills in the topic,
 * audience and depth from what the Student says, live. When set_goal lands,
 * the topic and depth are corrected to the agreed Goal (the new value fades
 * in), and each Concept is added as a bullet when Socrates starts probing it,
 * so upcoming names (which may hold the answer) stay hidden. The Concept being
 * probed is highlighted; finished ones are ticked.
 */
export function GoalPlan() {
  const { ladder, goalNotes } = useStage();
  const agreed = ladder.concepts.length > 0;
  const rows: [string, string | undefined][] = [
    ["Topic", agreed ? ladder.goal : goalNotes.topic],
    ["Audience", goalNotes.audience],
    ["Depth", agreed ? ladder.depth : goalNotes.depth],
  ];
  if (!rows.some(([, value]) => value)) return null;

  const done = ladder.step === "done";
  const reached = agreed ? ladder.concepts.slice(0, done ? undefined : ladder.conceptIndex + 1) : [];

  return (
    <aside className="goal-plan" aria-label="Session goal">
      <p className="goal-plan-label">{agreed ? "Goal" : "Agreeing the goal…"}</p>
      <dl>
        {rows.map(([name, value]) => value && (
          <div key={name}>
            <dt>{name}</dt>
            <dd key={value}>{value}</dd>
          </div>
        ))}
      </dl>
      {reached.length > 0 && (
        <ol>
          {reached.map((concept, index) => (
            <li key={concept} data-state={done || index < ladder.conceptIndex ? "finished" : "current"}>
              {concept}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
