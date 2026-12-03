// Visit note templates. Every structured note uses the same four SOAP sections; templates only
// change the prompts. QUICK is a single free-text body.
export type NoteTemplate = "SOAP" | "PROGRESS" | "PHONE" | "PROCEDURE" | "QUICK"
export type NoteSection = "subjective" | "objective" | "assessment" | "plan"

export const NOTE_TEMPLATES: Record<NoteTemplate, { label: string; sections: Partial<Record<NoteSection, string>> }> = {
  SOAP: {
    label: "Visit note (SOAP)",
    sections: {
      subjective: "Chief complaint, history of present illness, review of systems",
      objective: "Vitals, exam findings, results reviewed",
      assessment: "Diagnoses / differential",
      plan: "Treatment, orders, education, follow-up",
    },
  },
  PROGRESS: {
    label: "Follow-up / progress note",
    sections: {
      subjective: "Interval history since last visit, adherence, side effects",
      objective: "Vitals, focused exam",
      assessment: "Status of each problem (improved / stable / worse)",
      plan: "Changes to treatment, next follow-up",
    },
  },
  PHONE: {
    label: "Telephone encounter",
    sections: {
      subjective: "Who called and why",
      assessment: "Clinical impression / triage level",
      plan: "Advice given, callback or visit arranged",
    },
  },
  PROCEDURE: {
    label: "Procedure note",
    sections: {
      subjective: "Indication, consent obtained",
      objective: "Procedure details, anesthesia, findings, specimens, complications",
      assessment: "Outcome",
      plan: "Aftercare instructions, follow-up",
    },
  },
  QUICK: { label: "Quick note", sections: {} },
}

export const SECTION_LABEL: Record<NoteSection, string> = { subjective: "Subjective", objective: "Objective", assessment: "Assessment", plan: "Plan" }
