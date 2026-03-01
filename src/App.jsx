import React, { useMemo, useState } from "react";

/**
 * ElderPath – Care Roadmap Generator (Improved)
 *
 * What this version fixes vs the Gemini one:
 * - Actually collects the inputs you defined (condition, living situation, state, distance)
 * - Outputs the exact deliverables (3 actions, 3 questions, 3 risks, reassessment timeline)
 * - Adds sequencing + "why" behind each item (reduces decision paralysis)
 * - Adds caregiver-distance logic and state-specific placeholders
 * - Provides a 90‑day plan framing (Week 1 / Weeks 2–4 / Weeks 5–12)
 *
 * NOTE: This is a lightweight rules engine for demo/pitch.
 * You can later replace `buildRoadmap()` with your backend/LLM or a more robust ruleset.
 */

const STATES = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
];

const CONDITIONS = [
  {
    id: "mobility_falls",
    label: "Mobility / Falls",
    description: "Recent fall, unsteady gait, balance issues, weakness",
  },
  {
    id: "cognitive_memory",
    label: "Cognitive / Memory",
    description: "Forgetfulness, confusion, missed meds, getting lost",
  },
  {
    id: "post_hospitalization",
    label: "After ER/Hospital",
    description: "Discharge confusion, new meds, follow-ups, rehab needs",
  },
  {
    id: "new_diagnosis",
    label: "New Diagnosis",
    description: "New chronic condition (diabetes, CHF, COPD, etc.)",
  },
];

const LIVING = [
  { id: "alone", label: "Lives alone" },
  { id: "with_spouse", label: "Lives with spouse/partner" },
  { id: "with_family", label: "Lives with family" },
  { id: "assisted", label: "Assisted living (not nursing home)" },
];

const DISTANCE = [
  { id: "local", label: "Same city (0–30 min)" },
  { id: "regional", label: "Same region (30–180 min)" },
  { id: "remote", label: "Long distance (3+ hours / flights)" },
];

const URGENCY = [
  { id: "today", label: "Incident happened today / this week" },
  { id: "month", label: "Changes building over last month" },
  { id: "subtle", label: "Subtle early changes (3+ months)" },
];

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

function Pill({ children }) {
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
      {children}
    </span>
  );
}

function SectionTitle({ title, subtitle }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-black uppercase tracking-widest text-indigo-600">
        {title}
      </div>
      {subtitle ? <div className="text-sm text-slate-600">{subtitle}</div> : null}
    </div>
  );
}

function Card({ children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {children}
    </div>
  );
}

function InfoBox({ icon, title, children }) {
  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 text-lg">{icon}</div>
        <div className="space-y-1">
          <div className="text-sm font-extrabold text-indigo-900">{title}</div>
          <div className="text-sm text-indigo-800/90">{children}</div>
        </div>
      </div>
    </div>
  );
}

function WarningBox({ title, items }) {
  return (
    <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4">
      <div className="text-xs font-black uppercase tracking-widest text-rose-700">
        {title}
      </div>
      <div className="mt-3 space-y-2">
        {items.map((r, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="mt-0.5">⚠️</div>
            <div className="text-sm font-semibold text-rose-900">{r}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ActionList({ title, items }) {
  return (
    <div className="space-y-3">
      <div className="text-sm font-extrabold text-slate-900">{title}</div>
      <div className="space-y-2">
        {items.map((it, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                {idx + 1}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900">{it.title}</div>
                {it.why ? (
                  <div className="mt-1 text-sm text-slate-600">{it.why}</div>
                ) : null}
                {it.when ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Pill>{it.when}</Pill>
                    {it.owner ? <Pill>Owner: {it.owner}</Pill> : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Questions({ items }) {
  return (
    <div className="space-y-3">
      <div className="text-sm font-extrabold text-slate-900">
        3 questions to ask (doctor / Medicare / discharge)
      </div>
      <div className="space-y-2">
        {items.map((q, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-black text-slate-700">
                {idx + 1}
              </div>
              <div className="text-sm font-semibold text-slate-800">{q}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Timeline({ items }) {
  return (
    <div className="space-y-3">
      <div className="text-sm font-extrabold text-slate-900">
        Suggested reassessment timeline
      </div>
      <div className="space-y-2">
        {items.map((t, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="text-sm font-bold text-slate-900">{t.when}</div>
              <Pill>{t.trigger}</Pill>
            </div>
            <div className="mt-1 text-sm text-slate-600">{t.what}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function buildRoadmap(input) {
  // Lightweight personalization helpers
  const isRemote = input.distance === "remote";
  const livesAlone = input.living === "alone";
  const incidentRecent = input.urgency === "today";

  const stateNote =
    input.state
      ? `State-specific coverage and resources vary. This plan will reference ${input.state} programs where applicable.`
      : "State-specific coverage and resources vary. Select a state to tailor Medicare/Medicaid pointers.";

  // Core templates by condition
  const templates = {
    mobility_falls: {
      tip: "Focus on fall-risk reduction first; one additional fall can rapidly accelerate decline and costs.",
      actions: [
        {
          title: "Book a same-week PCP/urgent follow-up and request a falls evaluation",
          why: "Falls can be caused by meds, dehydration, infection, blood pressure changes, vision issues, or weakness. A quick evaluation helps prevent a repeat incident.",
          when: incidentRecent ? "Next 72 hours" : "This week",
          owner: "You",
        },
        {
          title: "Do a 20-minute home safety sweep (floors, lighting, bathroom, stairs)",
          why: "Removing trip hazards + improving lighting is the fastest, cheapest reduction in fall risk.",
          when: "Week 1",
          owner: isRemote ? "Local helper" : "You",
        },
        {
          title: "Medication review: ask pharmacist/doctor about dizziness, sedation, BP drops",
          why: "Medication side effects and interactions are a common driver of falls and confusion.",
          when: "Week 1",
          owner: "You",
        },
      ],
      questions: [
        "What was the likely cause of the fall (meds, BP, dehydration, infection, vision, strength) and what are we ruling out?",
        "Should we refer to PT/OT for gait training or a home safety assessment?",
        "Which medications increase fall risk, and can we adjust dose/timing or deprescribe any?",
      ],
      risks: [
        livesAlone
          ? "Delayed help after a fall (long-lie time)"
          : "Repeat falls during routine activities",
        "Rapid deconditioning (muscle loss) from reduced activity",
        "Medication side effects (dizziness, low BP, sedation)",
      ],
      timeline: [
        {
          when: "48–72 hours",
          trigger: "After incident",
          what: "Confirm follow-up appointment and reconcile meds (what changed, what started, what stopped).",
        },
        {
          when: "2 weeks",
          trigger: "After home changes",
          what: "Re-check fall hazards, pain levels, mobility confidence; decide on PT/OT next steps.",
        },
        {
          when: "6–8 weeks",
          trigger: "New baseline",
          what: "Assess whether supports are sufficient (grab bars, walker, supervision, emergency response).",
        },
      ],
    },

    cognitive_memory: {
      tip: "Sequence matters: stabilize safety first, then legal/financial access, then ongoing monitoring.",
      actions: [
        {
          title: "Establish ‘safety rails’ at home (meds, stove, driving, wandering)",
          why: "Early cognitive changes create hidden risk (missed meds, leaving appliances on, unsafe driving).",
          when: "Week 1",
          owner: isRemote ? "Local helper" : "You",
        },
        {
          title: "Start ‘access prep’: list accounts + discuss Power of Attorney and HIPAA release",
          why: "Without legal/medical access, you’ll get blocked in emergencies when decisions must be made fast.",
          when: "Weeks 2–4",
          owner: "You",
        },
        {
          title: "Create a simple monitoring routine (weekly check-in + red-flag tracker)",
          why: "You need a repeatable way to notice change and decide when to escalate care.",
          when: "Weeks 2–4",
          owner: "You",
        },
      ],
      questions: [
        "What reversible causes are we ruling out (UTI, thyroid, B12, meds, depression, sleep)?",
        "What’s the expected progression and what signs indicate we should escalate support?",
        "How do we document incapacity and what paperwork should we have in place now (HIPAA, POA)?",
      ],
      risks: [
        "Financial scams / unusual spending",
        "Medication errors (double dosing, missed meds)",
        livesAlone ? "Wandering / getting locked out" : "Driving safety (near-misses)",
      ],
      timeline: [
        {
          when: "1 week",
          trigger: "Start monitoring",
          what: "Confirm safety interventions (meds system, keys, stove plan, check-in cadence).",
        },
        {
          when: "4 weeks",
          trigger: "After initial doctor visit",
          what: "Review workup results, adjust supports, decide on neuro/geriatric referral.",
        },
        {
          when: "Every 8–12 weeks",
          trigger: "Ongoing",
          what: "Reassess independence: meds, driving, cooking, finances, hygiene, falls.",
        },
      ],
    },

    post_hospitalization: {
      tip: "Most readmissions happen because discharge instructions weren’t converted into a practical plan.",
      actions: [
        {
          title: "Do a ‘discharge reality check’ (med list, symptoms to watch, follow-up dates)",
          why: "Discharge packets are dense; turning them into 3 actions prevents missed follow-ups and med errors.",
          when: "Next 48 hours",
          owner: "You",
        },
        {
          title: "Schedule follow-ups before life gets busy (PCP + any specialists)",
          why: "Appointments fill fast and delays increase risk of complications and readmission.",
          when: "Week 1",
          owner: "You",
        },
        {
          title: "Set up in-home support for the transition (meals, rides, med management)",
          why: "The first 2–3 weeks post-discharge are high-risk for falls, confusion, and weakness.",
          when: "Weeks 1–2",
          owner: isRemote ? "Local helper" : "You",
        },
      ],
      questions: [
        "What are the top 3 reasons patients like them come back to the hospital, and how do we prevent each?",
        "What symptoms mean ‘call the doctor’ vs ‘go to ER’ and who do we call after hours?",
        "Which meds are new/changed and what side effects should we watch for?",
      ],
      risks: [
        "Medication reconciliation errors",
        "Falls due to weakness / dizziness",
        "Missed follow-up appointments or delayed rehab",
      ],
      timeline: [
        {
          when: "48–72 hours",
          trigger: "Post-discharge",
          what: "Confirm meds match what they’re taking; verify follow-up appointments are booked.",
        },
        {
          when: "2 weeks",
          trigger: "Recovery phase",
          what: "Assess functional recovery (walking, bathing, cooking) and decide on PT/OT or more help.",
        },
        {
          when: "6 weeks",
          trigger: "New baseline",
          what: "Decide if supports remain temporary or need to become ongoing.",
        },
      ],
    },

    new_diagnosis: {
      tip: "Avoid overwhelm by converting the diagnosis into a routine: meds, monitoring, and follow-ups.",
      actions: [
        {
          title: "Clarify the care plan in plain language (goals, meds, monitoring)",
          why: "People leave visits unsure what to do day-to-day; this is where adherence breaks.",
          when: "Week 1",
          owner: "You",
        },
        {
          title: "Set up one simple tracking system (symptoms + vitals if relevant)",
          why: "Tracking creates early warning signals and better doctor conversations.",
          when: "Weeks 2–4",
          owner: "You",
        },
        {
          title: "Confirm coverage and support options (Medicare plan, home health eligibility)",
          why: "Coverage determines what help you can actually get; uncertainty here causes wasted time.",
          when: "Weeks 2–4",
          owner: "You",
        },
      ],
      questions: [
        "What is the single most important thing to do in the next 2 weeks to prevent complications?",
        "What changes in symptoms/vitals should prompt an urgent call?",
        "What services are covered (education, home health, rehab, care coordination) and how do we access them?",
      ],
      risks: [
        "Poor adherence due to confusion or side effects",
        "Delayed follow-up and missed labs",
        "Caregiver burnout from unclear routines",
      ],
      timeline: [
        {
          when: "2 weeks",
          trigger: "After initial changes",
          what: "Review what’s working, side effects, confusion points; adjust the routine.",
        },
        {
          when: "6–8 weeks",
          trigger: "Stability check",
          what: "Reassess symptom control and whether additional services are needed.",
        },
        {
          when: "Every 3 months",
          trigger: "Ongoing",
          what: "Reassess progression, supports, and coverage.",
        },
      ],
    },
  };

  const base = templates[input.condition] || templates.mobility_falls;

  // Distance-based personalization additions
  const distanceAddOns = [];
  if (isRemote) {
    distanceAddOns.push({
      title: "Name a local ‘boots-on-the-ground’ contact (neighbor/friend/relative) and set a check-in plan",
      why: "Long-distance caregiving fails when there’s no local responder for sudden changes.",
      when: "Week 1",
      owner: "You",
    });
  }

  // Living alone add-on
  const safetyAddOns = [];
  if (livesAlone) {
    safetyAddOns.push({
      title: "Add an emergency response plan (phone contacts + optional medical alert)",
      why: "If something happens and they can’t reach you, response time matters.",
      when: "Week 1",
      owner: isRemote ? "Local helper" : "You",
    });
  }

  // Ensure we only output 3 immediate actions (as required). We choose the best 3 by priority.
  const actionCandidates = [
    ...base.actions,
    ...distanceAddOns,
    ...safetyAddOns,
  ];

  // Simple priority heuristics
  const score = (a) => {
    let s = 0;
    if (a.when?.includes("48") || a.when?.includes("72") || a.when?.includes("Next")) s += 4;
    if (a.when?.includes("Week 1")) s += 3;
    if (a.title.toLowerCase().includes("schedule") || a.title.toLowerCase().includes("book")) s += 2;
    if (a.title.toLowerCase().includes("safety")) s += 2;
    if (isRemote && a.title.toLowerCase().includes("local")) s += 2;
    if (livesAlone && a.title.toLowerCase().includes("emergency")) s += 2;
    return s;
  };

  const immediateActions = actionCandidates
    .slice()
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3);

  // Medicare/State personalization note (placeholder you can later expand)
  const coverageNudge =
    input.coverage === "medicare"
      ? `Medicare next steps will depend on plan type (Original Medicare vs Medicare Advantage). ${stateNote}`
      : input.coverage === "medicaid"
      ? `Medicaid programs are state-run and vary widely. ${stateNote}`
      : `If you’re unsure about coverage, start by identifying plan type and benefits. ${stateNote}`;

  const employerTip =
    input.employerBenefit === true
      ? "Employer tip: caregivers do better with clear sequencing — tackle safety and access first, then routines."
      : base.tip;

  return {
    meta: {
      conditionLabel: CONDITIONS.find((c) => c.id === input.condition)?.label || "",
      livingLabel: LIVING.find((l) => l.id === input.living)?.label || "",
      distanceLabel: DISTANCE.find((d) => d.id === input.distance)?.label || "",
      urgencyLabel: URGENCY.find((u) => u.id === input.urgency)?.label || "",
      state: input.state || "",
      coverage: input.coverage || "",
    },
    tip: employerTip,
    coverageNudge,
    immediateActions,
    questions: base.questions.slice(0, 3),
    risks: base.risks.slice(0, 3),
    timeline: base.timeline,
    disclaimer:
      "This tool provides structured planning support, not medical advice. For urgent symptoms or safety concerns, contact a clinician or emergency services.",
  };
}

export default function CareRoadmapImproved() {
  const [step, setStep] = useState("intake");
  const [form, setForm] = useState({
    condition: "mobility_falls",
    living: "alone",
    state: "CA",
    distance: "remote",
    urgency: "today",
    coverage: "medicare",
    employerBenefit: true,
  });

  const roadmap = useMemo(() => buildRoadmap(form), [form]);

  const progress = step === "intake" ? 33 : step === "review" ? 66 : 100;

  const IntakeRow = ({ label, children }) => (
    <div className="space-y-2">
      <div className="text-sm font-bold text-slate-800">{label}</div>
      {children}
    </div>
  );

  const Select = ({ value, onChange, children }) => (
    <select
      value={value}
      onChange={onChange}
      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
    >
      {children}
    </select>
  );

  const PrimaryBtn = ({ children, onClick }) => (
    <button
      onClick={onClick}
      className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-200/60 transition hover:bg-indigo-700"
    >
      {children}
    </button>
  );

  const GhostBtn = ({ children, onClick }) => (
    <button
      onClick={onClick}
      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
    >
      {children}
    </button>
  );

  const copyRoadmap = async () => {
    const text = `ElderPath Care Roadmap\n\nSituation\n- Condition: ${roadmap.meta.conditionLabel}\n- Living: ${roadmap.meta.livingLabel}\n- Distance: ${roadmap.meta.distanceLabel}\n- State: ${roadmap.meta.state || "(not selected)"}\n- Coverage: ${roadmap.meta.coverage || "(unknown)"}\n\nNext 3 Actions\n${roadmap.immediateActions
      .map((a, i) => `${i + 1}. ${a.title} — ${a.why}`)
      .join("\n")}\n\nQuestions to Ask\n${roadmap.questions
      .map((q, i) => `${i + 1}. ${q}`)
      .join("\n")}\n\nRisks to Monitor\n${roadmap.risks.map((r, i) => `${i + 1}. ${r}`).join("\n")}\n\nReassessment Timeline\n${roadmap.timeline
      .map((t) => `- ${t.when} (${t.trigger}): ${t.what}`)
      .join("\n")}\n\nNote\n${roadmap.coverageNudge}\n\nDisclaimer\n${roadmap.disclaimer}`;

    try {
      await navigator.clipboard.writeText(text);
      alert("Copied roadmap to clipboard");
    } catch {
      alert("Could not copy. Your browser may block clipboard access.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
      <div className="mx-auto w-full max-w-3xl">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="bg-indigo-700 px-8 py-7 text-white">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-2xl font-black italic tracking-tight">
                  ElderPath
                </div>
                <div className="text-sm text-indigo-100">
                  Care Roadmap Generator • first 90 days
                </div>
              </div>
              <div className="flex gap-2">
                <Pill>Employee Benefit</Pill>
                <Pill>Not medical advice</Pill>
              </div>
            </div>

            {/* Progress */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-100">
                <span>Intake</span>
                <span>Review</span>
                <span>Roadmap</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-indigo-500/40">
                <div
                  className="h-2 rounded-full bg-white/90 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-8">
            {step === "intake" ? (
              <div className="space-y-7">
                <SectionTitle
                  title="Tell us your situation"
                  subtitle="Answering 6 quick questions produces a personalized 90‑day sequence."
                />

                <div className="grid gap-6 md:grid-cols-2">
                  <IntakeRow label="Primary concern">
                    <Select
                      value={form.condition}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, condition: e.target.value }))
                      }
                    >
                      {CONDITIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                    <div className="mt-2 text-xs text-slate-500">
                      {
                        CONDITIONS.find((c) => c.id === form.condition)
                          ?.description
                      }
                    </div>
                  </IntakeRow>

                  <IntakeRow label="Living situation">
                    <Select
                      value={form.living}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, living: e.target.value }))
                      }
                    >
                      {LIVING.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </Select>
                  </IntakeRow>

                  <IntakeRow label="State">
                    <Select
                      value={form.state}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, state: e.target.value }))
                      }
                    >
                      {STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                    <div className="mt-2 text-xs text-slate-500">
                      Used to tailor Medicare/Medicaid resource prompts.
                    </div>
                  </IntakeRow>

                  <IntakeRow label="How far are you from your parent?">
                    <Select
                      value={form.distance}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, distance: e.target.value }))
                      }
                    >
                      {DISTANCE.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </IntakeRow>

                  <IntakeRow label="How recent is the change?">
                    <Select
                      value={form.urgency}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, urgency: e.target.value }))
                      }
                    >
                      {URGENCY.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </Select>
                  </IntakeRow>

                  <IntakeRow label="Coverage (best guess)">
                    <Select
                      value={form.coverage}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, coverage: e.target.value }))
                      }
                    >
                      <option value="medicare">Medicare</option>
                      <option value="medicaid">Medicaid</option>
                      <option value="private">Private insurance</option>
                      <option value="unknown">Not sure</option>
                    </Select>
                  </IntakeRow>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.employerBenefit}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, employerBenefit: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    This is through an employer benefit
                  </label>

                  <div className="text-xs text-slate-500">
                    ~30 seconds
                  </div>
                </div>

                <PrimaryBtn onClick={() => setStep("review")}>
                  Continue
                </PrimaryBtn>
              </div>
            ) : step === "review" ? (
              <div className="space-y-6">
                <SectionTitle
                  title="Review"
                  subtitle="This is the input ElderPath will use to generate your next steps."
                />

                <Card>
                  <div className="p-5">
                    <div className="flex flex-wrap gap-2">
                      <Pill>{roadmap.meta.conditionLabel}</Pill>
                      <Pill>{roadmap.meta.livingLabel}</Pill>
                      <Pill>{roadmap.meta.distanceLabel}</Pill>
                      <Pill>State: {roadmap.meta.state}</Pill>
                      <Pill>Coverage: {roadmap.meta.coverage}</Pill>
                    </div>
                    <div className="mt-4 text-sm text-slate-600">
                      The roadmap will prioritize: <b>safety</b> → <b>access</b> →
                      <b> routine</b>. You’ll get exactly 3 actions, 3 questions, 3
                      risks, and a reassessment timeline.
                    </div>
                  </div>
                </Card>

                <div className="flex gap-3">
                  <GhostBtn onClick={() => setStep("intake")}>Back</GhostBtn>
                  <PrimaryBtn onClick={() => setStep("roadmap")}>
                    Generate roadmap
                  </PrimaryBtn>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                <InfoBox icon="💡" title="Sequencing Tip">
                  {roadmap.tip}
                </InfoBox>

                <div className="flex flex-wrap gap-2">
                  <Pill>{roadmap.meta.conditionLabel}</Pill>
                  <Pill>{roadmap.meta.livingLabel}</Pill>
                  <Pill>{roadmap.meta.distanceLabel}</Pill>
                  <Pill>State: {roadmap.meta.state}</Pill>
                </div>

                <ActionList
                  title="3 immediate recommended actions"
                  items={roadmap.immediateActions}
                />

                <Questions items={roadmap.questions} />

                <WarningBox title="3 risks to monitor over the next 6 months" items={roadmap.risks} />

                <Timeline items={roadmap.timeline} />

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-sm font-bold text-slate-900">
                    Coverage note
                  </div>
                  <div className="mt-1 text-sm text-slate-600">
                    {roadmap.coverageNudge}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-black uppercase tracking-widest text-slate-600">
                    Disclaimer
                  </div>
                  <div className="mt-1 text-sm text-slate-600">
                    {roadmap.disclaimer}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    onClick={copyRoadmap}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
                  >
                    Copy roadmap
                  </button>
                  <button
                    onClick={() => setStep("intake")}
                    className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white hover:bg-black"
                  >
                    Start over
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500">
          ElderPath prototype • roadmap logic is rules-based for demo; can be upgraded
          to deeper personalization.
        </div>
      </div>
    </div>
  );
}
