export type AppRole = "inspecting_officer" | "institute_head" | "trainer";
export type FlagColor = "green" | "yellow" | "red";

export const ROLE_LABEL: Record<AppRole, string> = {
  inspecting_officer: "Inspecting Officer",
  institute_head: "Institute Head",
  trainer: "Trainer",
};

export const TOTAL_CAPTURES = 7;
export const CAPTURE_INTERVAL_MINUTES = 10;
export const SESSION_DURATION_MINUTES = 60;

export const REQUIRED_OBJECTS = ["chairs", "desks", "whiteboard"] as const;
export const BONUS_OBJECTS = ["computers", "projector"] as const;

export const DEMO_PASSWORD = "Demo@12345";

export const DEMO_ACCOUNTS: Array<{
  role: AppRole;
  email: string;
  name: string;
  hint: string;
}> = [
  {
    role: "inspecting_officer",
    email: "officer@monitor.gov",
    name: "Arjun Mehta",
    hint: "Monitors both institutes",
  },
  {
    role: "institute_head",
    email: "head.hyd@monitor.gov",
    name: "Dr. Lakshmi Rao",
    hint: "Hyderabad Training Institute",
  },
  {
    role: "trainer",
    email: "trainer.hyd.cse@monitor.gov",
    name: "Ravi Kumar",
    hint: "Hyderabad · CSE Lab 1",
  },
];

export const OFFICER_ACCOUNT = {
  email: "officer@monitor.gov",
  name: "Arjun Mehta",
  hint: "National view · monitors both institutes",
};

export type DemoTrainer = { department: string; classroom: string; email: string; name: string };
export type DemoInstitute = {
  id: string;
  name: string;
  city: string;
  head: { email: string; name: string };
  trainers: DemoTrainer[];
};

export const DEMO_INSTITUTES: DemoInstitute[] = [
  {
    id: "10000000-0000-0000-0000-000000000001",
    name: "Hyderabad Training Institute",
    city: "Hyderabad",
    head: { email: "head.hyd@monitor.gov", name: "Dr. Lakshmi Rao" },
    trainers: [
      {
        department: "Computer Science and Engineering Department",
        classroom: "CSE Lab 1",
        email: "trainer.hyd.cse@monitor.gov",
        name: "Ravi Kumar",
      },
      {
        department: "Civil Department",
        classroom: "Civil Studio A",
        email: "trainer.hyd.civil@monitor.gov",
        name: "Sneha Iyer",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000002",
    name: "Delhi Training Institute",
    city: "New Delhi",
    head: { email: "head.del@monitor.gov", name: "Dr. Neha Bansal" },
    trainers: [
      {
        department: "Computer Science and Engineering Department",
        classroom: "CSE Lab 2",
        email: "trainer.del.cse@monitor.gov",
        name: "Imran Sheikh",
      },
      {
        department: "Electronics Department",
        classroom: "Electronics Lab",
        email: "trainer.del.ece@monitor.gov",
        name: "Priya Nair",
      },
    ],
  },
];

export function flagLabel(flag: FlagColor) {
  return flag.charAt(0).toUpperCase() + flag.slice(1);
}

export function flagFromScore(score: number): FlagColor {
  if (score >= 85) return "green";
  if (score >= 60) return "yellow";
  return "red";
}

export function homePathFor(role: AppRole | null, instituteId?: string | null) {
  if (role === "inspecting_officer") return "/dashboard";
  if (role === "institute_head" && instituteId) return `/institutes/${instituteId}`;
  if (role === "trainer") return "/trainer";
  return "/dashboard";
}

export type FrameAnalysis = {
  sequence: number;
  trainer_present: boolean;
  student_count: number;
  objects: string[];
  activity_note: string;
};

export type ComputedReport = {
  trainerPresencePct: number;
  avgAttendance: number;
  maxAttendance: number;
  minAttendance: number;
  objectsDetected: string[];
  activitySummary: string;
  performanceScore: number;
  flag: FlagColor;
  aiRemarks: string;
  reasons: string[];
};

const TITLE_CASE = (value: string) =>
  value
    .split(/[\s_-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/**
 * Rule-based classroom scoring. Deterministic — the AI only supplies raw
 * detections (trainer present, student count, objects) per frame.
 */
export function computeReport(
  frames: FrameAnalysis[],
  capacity: number,
  expectedCaptures = TOTAL_CAPTURES,
): ComputedReport {
  const total = Math.max(frames.length, 1);
  const presentFrames = frames.filter((f) => f.trainer_present).length;
  const counts = frames.map((f) => f.student_count);
  const trainerPresencePct = Math.round((presentFrames / total) * 1000) / 10;
  const avgAttendance =
    Math.round((counts.reduce((sum, n) => sum + n, 0) / total) * 10) / 10;
  const maxAttendance = counts.length ? Math.max(...counts) : 0;
  const minAttendance = counts.length ? Math.min(...counts) : 0;

  const detected = new Set<string>();
  const ALIAS: Record<string, string> = {
    tables: "desks",
    table: "desks",
    desk: "desks",
    chair: "chairs",
    blackboard: "whiteboard",
    board: "whiteboard",
    laptops: "computers",
    laptop: "computers",
    computer: "computers",
    screen: "projector",
    tv: "projector",
  };
  frames.forEach((f) =>
    f.objects.forEach((o) => {
      const key = o.toLowerCase().trim();
      detected.add(ALIAS[key] ?? key);
    }),
  );
  if (presentFrames > 0) detected.add("trainer");
  if (avgAttendance > 0) detected.add("students");

  const requiredFound = REQUIRED_OBJECTS.filter((o) => detected.has(o)).length;
  const bonusFound = BONUS_OBJECTS.filter((o) => detected.has(o)).length;
  const objectScore = Math.min(
    100,
    (requiredFound / REQUIRED_OBJECTS.length) * 85 + (bonusFound / BONUS_OBJECTS.length) * 15,
  );

  const attendanceScore = Math.min(100, (avgAttendance / Math.max(capacity, 1) / 0.75) * 100);
  const continuityScore = Math.min(100, (frames.length / Math.max(expectedCaptures, 1)) * 100);

  let score = Math.round(
    0.35 * trainerPresencePct +
      0.3 * attendanceScore +
      0.15 * objectScore +
      0.2 * continuityScore,
  );

  const swing = (maxAttendance - minAttendance) / Math.max(avgAttendance, 1);
  const unstable = swing > 0.4;
  if (unstable) score -= 8;
  score = Math.max(0, Math.min(100, score));

  const flag = flagFromScore(score);

  const reasons: string[] = [];
  if (trainerPresencePct >= 85) reasons.push("Trainer present throughout the session");
  else if (trainerPresencePct >= 60) reasons.push("Trainer absent during some captures");
  else reasons.push("Trainer absent for most of the session");

  if (attendanceScore >= 85 && !unstable) reasons.push("Stable and healthy student attendance");
  else if (attendanceScore >= 60) reasons.push("Attendance fluctuated during the session");
  else reasons.push("Very low student attendance");

  if (requiredFound === REQUIRED_OBJECTS.length && bonusFound > 0)
    reasons.push("All required classroom objects detected");
  else if (requiredFound === REQUIRED_OBJECTS.length)
    reasons.push("Core classroom objects detected; computers or projector missing");
  else reasons.push("Some required classroom objects were not detected");

  if (continuityScore >= 100)
    reasons.push(`All ${expectedCaptures} scheduled captures completed without interruption`);
  else
    reasons.push(
      `Only ${frames.length} of ${expectedCaptures} scheduled captures were completed`,
    );

  const activityLevel =
    score >= 85 ? "consistently active" : score >= 60 ? "moderately active" : "largely inactive";

  return {
    trainerPresencePct,
    avgAttendance,
    maxAttendance,
    minAttendance,
    objectsDetected: Array.from(detected).map(TITLE_CASE),
    activitySummary: `Classroom remained ${activityLevel} across ${frames.length} captures with an average of ${avgAttendance} students present.`,
    performanceScore: score,
    flag,
    aiRemarks: `AI analysis of ${frames.length} captured frames shows trainer presence of ${trainerPresencePct}% and attendance between ${minAttendance} and ${maxAttendance} students. Overall classroom performance is rated ${flag.toUpperCase()}.`,
    reasons,
  };
}
