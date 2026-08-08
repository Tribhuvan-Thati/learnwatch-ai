import * as XLSX from "xlsx";

import { supabase } from "@/integrations/supabase/client";
import { DEMO_INSTITUTES } from "@/lib/domain";

export type WorkbookRow = {
  trainerName: string;
  reportId: string;
  reportDate: string;
  institute: string;
  classroom: string;
  topic: string;
  trainerPresencePct: number;
  avgAttendance: number;
  maxAttendance: number;
  minAttendance: number;
  score: number;
  flag: string;
  objects: string;
  activitySummary: string;
  aiRemarks: string;
  reasons: string;
};

const HEADERS = [
  "Report date",
  "Institute",
  "Classroom",
  "Topic",
  "Trainer presence %",
  "Avg attendance",
  "Max attendance",
  "Min attendance",
  "Score /100",
  "Flag",
  "Objects detected",
  "Activity summary",
  "AI remarks",
  "Assessment reasons",
  "PDF report",
];

/** All trainers get a dedicated sheet, even if they have no reports yet. */
export const WORKBOOK_TRAINERS = DEMO_INSTITUTES.flatMap((institute) =>
  institute.trainers.map((trainer) => trainer.name),
);

/** Trainers belonging to a single institute (used for institute-head exports). */
export function trainersForInstitute(instituteId: string | null) {
  if (!instituteId) return WORKBOOK_TRAINERS;
  const institute = DEMO_INSTITUTES.find((i) => i.id === instituteId);
  return institute ? institute.trainers.map((t) => t.name) : [];
}

function sheetName(name: string) {
  return name.replace(/[\\/?*[\]:]/g, "").slice(0, 31);
}

export async function fetchWorkbookRows(instituteId?: string | null): Promise<WorkbookRow[]> {
  let query = supabase
    .from("reports")
    .select(
      "id, report_date, trainer_presence_pct, avg_attendance, max_attendance, min_attendance, performance_score, flag, objects_detected, activity_summary, ai_remarks, reasons, classrooms(name), institutes(name), sessions(trainer_name, topic)",
    )
    .is("deleted_at", null);
  if (instituteId) query = query.eq("institute_id", instituteId);
  const { data, error } = await query.order("report_date", { ascending: false });
  if (error) throw error;


  return (data ?? []).map((row) => {
    const session = row.sessions as { trainer_name: string | null; topic: string | null } | null;
    return {
      trainerName: session?.trainer_name?.trim() || "Unassigned",
      reportId: row.id,
      reportDate: row.report_date,
      institute: (row.institutes as { name: string } | null)?.name ?? "",
      classroom: (row.classrooms as { name: string } | null)?.name ?? "",
      topic: session?.topic ?? "",
      trainerPresencePct: Number(row.trainer_presence_pct),
      avgAttendance: Number(row.avg_attendance),
      maxAttendance: row.max_attendance,
      minAttendance: row.min_attendance,
      score: row.performance_score,
      flag: row.flag,
      objects: (row.objects_detected ?? []).join(", "),
      activitySummary: row.activity_summary ?? "",
      aiRemarks: row.ai_remarks ?? "",
      reasons: (row.reasons ?? []).join(" | "),
    };
  });
}

/** One sheet per trainer; each row links to that report's PDF download page. */
export function buildWorkbook(
  rows: WorkbookRow[],
  baseUrl: string,
  instituteId?: string | null,
): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  const trainers = Array.from(
    new Set([...trainersForInstitute(instituteId ?? null), ...rows.map((r) => r.trainerName)]),
  );


  trainers.forEach((trainer) => {
    const trainerRows = rows.filter((row) => row.trainerName === trainer);
    const aoa: (string | number)[][] = [
      [`Trainer: ${trainer}`],
      [`Reports: ${trainerRows.length}`, `Generated: ${new Date().toLocaleString()}`],
      [],
      HEADERS,
      ...trainerRows.map((row) => [
        row.reportDate,
        row.institute,
        row.classroom,
        row.topic,
        row.trainerPresencePct,
        row.avgAttendance,
        row.maxAttendance,
        row.minAttendance,
        row.score,
        row.flag.toUpperCase(),
        row.objects,
        row.activitySummary,
        row.aiRemarks,
        row.reasons,
        "Open & download PDF",
      ]),
    ];

    const sheet = XLSX.utils.aoa_to_sheet(aoa);
    sheet["!cols"] = [
      { wch: 12 }, { wch: 26 }, { wch: 16 }, { wch: 22 }, { wch: 16 }, { wch: 14 },
      { wch: 14 }, { wch: 14 }, { wch: 11 }, { wch: 8 }, { wch: 40 }, { wch: 52 },
      { wch: 60 }, { wch: 60 }, { wch: 22 },
    ];

    trainerRows.forEach((row, index) => {
      const cellRef = XLSX.utils.encode_cell({ r: 4 + index, c: HEADERS.length - 1 });
      const cell = sheet[cellRef];
      if (cell) cell.l = { Target: `${baseUrl}/reports/${row.reportId}`, Tooltip: "Open the report and download the PDF" };
    });

    XLSX.utils.book_append_sheet(workbook, sheet, sheetName(trainer));
  });

  return workbook;
}

export async function downloadReportsWorkbook(instituteId?: string | null) {
  const rows = await fetchWorkbookRows(instituteId);
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const workbook = buildWorkbook(rows, baseUrl, instituteId);
  XLSX.writeFile(workbook, `classroom-reports-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return rows.length;

}
