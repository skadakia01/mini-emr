// PHQ-9 and GAD-7 (Pfizer; free to use, no permission required). Scoring per the published instruments.

export const FREQUENCY = ["Not at all", "Several days", "More than half the days", "Nearly every day"] as const

export const SCREENINGS = {
  PHQ9: {
    name: "PHQ-9",
    title: "Depression screening (PHQ-9)",
    prompt: "Over the last 2 weeks, how often have you been bothered by any of the following problems?",
    questions: [
      "Little interest or pleasure in doing things",
      "Feeling down, depressed, or hopeless",
      "Trouble falling or staying asleep, or sleeping too much",
      "Feeling tired or having little energy",
      "Poor appetite or overeating",
      "Feeling bad about yourself — or that you are a failure or have let yourself or your family down",
      "Trouble concentrating on things, such as reading the newspaper or watching television",
      "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual",
      "Thoughts that you would be better off dead or of hurting yourself in some way",
    ],
    // [min score, label]
    bands: [[0, "Minimal"], [5, "Mild"], [10, "Moderate"], [15, "Moderately severe"], [20, "Severe"]] as [number, string][],
    max: 27,
  },
  GAD7: {
    name: "GAD-7",
    title: "Anxiety screening (GAD-7)",
    prompt: "Over the last 2 weeks, how often have you been bothered by the following problems?",
    questions: [
      "Feeling nervous, anxious, or on edge",
      "Not being able to stop or control worrying",
      "Worrying too much about different things",
      "Trouble relaxing",
      "Being so restless that it is hard to sit still",
      "Becoming easily annoyed or irritable",
      "Feeling afraid as if something awful might happen",
    ],
    bands: [[0, "Minimal"], [5, "Mild"], [10, "Moderate"], [15, "Severe"]] as [number, string][],
    max: 21,
  },
} as const

export type ScreeningKind = keyof typeof SCREENINGS

export function scoreScreening(type: ScreeningKind, answers: number[]) {
  const def = SCREENINGS[type]
  if (answers.length !== def.questions.length || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) {
    throw new Error("Invalid answers")
  }
  const score = answers.reduce((s, a) => s + a, 0)
  const severity = [...def.bands].reverse().find(([min]) => score >= min)![1]
  // PHQ-9 item 9 (self-harm) is a safety flag at ANY non-zero answer, regardless of total score.
  const safetyFlag = type === "PHQ9" && answers[8] > 0
  return { score, severity, safetyFlag }
}
