import { jsPDF } from "jspdf";

export type ReportPdfFrame = {
  sequence: number;
  captured_at: string;
  trainer_present: boolean;
  student_count: number;
  objects: string[];
  activity_note: string;
  imageUrl?: string | undefined;
};

export type ReportPdfInput = {
  classroomName: string;
  instituteName: string;
  departmentName: string;
  trainerName: string;
  topic: string | null;
  reportDate: string;
  flag: string;
  performanceScore: number;
  trainerPresencePct: number;
  avgAttendance: number;
  minAttendance: number;
  maxAttendance: number;
  objectsDetected: string[];
  activitySummary: string;
  aiRemarks: string;
  reasons: string[];
  frames: ReportPdfFrame[];
};

const FLAG_RGB: Record<string, [number, number, number]> = {
  green: [22, 138, 90],
  yellow: [190, 140, 20],
  red: [190, 45, 45],
};

async function toDataUrl(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const size = await new Promise<{ w: number; h: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => resolve({ w: 4, h: 3 });
      img.src = data;
    });
    return { data, ...size };
  } catch {
    return null;
  }
}

export type ImageLoader = (
  url: string,
) => Promise<{ data: string; w: number; h: number } | null>;

export async function buildReportPdf(
  input: ReportPdfInput,
  loadImage: ImageLoader = toDataUrl,
): Promise<{ doc: jsPDF; fileName: string }> {

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // Header band
  doc.setFillColor(16, 27, 51);
  doc.rect(0, 0, pageW, 90, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("ClassWatch AI — Session Report", margin, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `${input.instituteName} · ${input.departmentName} · ${input.classroomName}`,
    margin,
    62,
  );
  doc.text(
    `${input.reportDate} · Trainer: ${input.trainerName}${input.topic ? ` · ${input.topic}` : ""}`,
    margin,
    78,
  );

  // Flag pill
  const flagColor = FLAG_RGB[input.flag] ?? FLAG_RGB["yellow"]!;
  doc.setFillColor(flagColor[0], flagColor[1], flagColor[2]);
  doc.roundedRect(pageW - margin - 90, 30, 90, 26, 13, 13, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(input.flag.toUpperCase(), pageW - margin - 45, 47, { align: "center" });

  y = 118;
  doc.setTextColor(20, 24, 35);

  // Metric cards
  const metrics: Array<[string, string]> = [
    ["Score", `${input.performanceScore}/100`],
    ["Trainer presence", `${input.trainerPresencePct}%`],
    ["Avg attendance", `${input.avgAttendance}`],
    ["Captures", `${input.frames.length}`],
  ];
  const cardW = (contentW - 3 * 10) / 4;
  metrics.forEach(([label, value], index) => {
    const x = margin + index * (cardW + 10);
    doc.setDrawColor(220, 224, 232);
    doc.setFillColor(247, 249, 252);
    doc.roundedRect(x, y, cardW, 54, 8, 8, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 118, 135);
    doc.text(label.toUpperCase(), x + 10, y + 19);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(20, 24, 35);
    doc.text(value, x + 10, y + 40);
  });
  y += 78;

  const section = (title: string) => {
    ensureSpace(40);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(20, 24, 35);
    doc.text(title, margin, y);
    y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(70, 78, 95);
  };

  const paragraph = (text: string) => {
    const lines = doc.splitTextToSize(text, contentW) as string[];
    lines.forEach((line) => {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 14;
    });
  };

  section("AI remarks");
  paragraph(input.aiRemarks);
  y += 4;
  paragraph(input.activitySummary);
  y += 10;

  section("Assessment reasons");
  input.reasons.forEach((reason) => {
    const lines = doc.splitTextToSize(`•  ${reason}`, contentW - 10) as string[];
    lines.forEach((line, index) => {
      ensureSpace(14);
      doc.text(line, margin + (index === 0 ? 0 : 10), y);
      y += 14;
    });
  });
  y += 10;

  section("Objects detected");
  paragraph(input.objectsDetected.length ? input.objectsDetected.join(", ") : "None detected");
  y += 6;
  ensureSpace(20);
  doc.setFontSize(9);
  doc.setTextColor(110, 118, 135);
  doc.text(
    `Attendance range: ${input.minAttendance}–${input.maxAttendance} students`,
    margin,
    y,
  );
  y += 22;

  section("Captured frame timeline");

  if (!input.frames.length) {
    paragraph("No captures recorded for this session.");
  }

  const cols = 2;
  const gap = 14;
  const cellW = (contentW - gap) / cols;
  const imgH = 110;

  for (let i = 0; i < input.frames.length; i += cols) {
    const row = input.frames.slice(i, i + cols);
    const loaded = await Promise.all(
      row.map((frame) => (frame.imageUrl ? toDataUrl(frame.imageUrl) : Promise.resolve(null))),
    );

    const noteLines = row.map(
      (frame) =>
        (doc.splitTextToSize(frame.activity_note || "—", cellW - 16) as string[]).slice(0, 3),
    );
    const maxNotes = Math.max(...noteLines.map((lines) => lines.length), 1);
    const rowH = imgH + 46 + maxNotes * 11;
    ensureSpace(rowH + 10);

    row.forEach((frame, index) => {
      const x = margin + index * (cellW + gap);
      doc.setDrawColor(220, 224, 232);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(x, y, cellW, rowH, 8, 8, "FD");

      const image = loaded[index];
      if (image) {
        const ratio = Math.min((cellW - 16) / image.w, imgH / image.h);
        const w = image.w * ratio;
        const h = image.h * ratio;
        doc.addImage(image.data, x + 8 + (cellW - 16 - w) / 2, y + 8, w, h, undefined, "FAST");
      } else {
        doc.setFillColor(240, 242, 247);
        doc.roundedRect(x + 8, y + 8, cellW - 16, imgH, 6, 6, "F");
        doc.setFontSize(8);
        doc.setTextColor(140, 148, 165);
        doc.text("Image not stored for this capture", x + cellW / 2, y + 8 + imgH / 2, {
          align: "center",
        });
      }

      let ty = y + imgH + 24;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(20, 24, 35);
      const time = new Date(frame.captured_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      doc.text(`Capture ${frame.sequence} · ${time}`, x + 8, ty);
      ty += 12;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(90, 98, 115);
      doc.text(
        `${frame.trainer_present ? "Trainer present" : "Trainer absent"} · ${frame.student_count} students`,
        x + 8,
        ty,
      );
      ty += 11;
      (noteLines[index] ?? []).forEach((line) => {
        doc.text(line, x + 8, ty);
        ty += 11;
      });
    });

    y += rowH + 10;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(150, 156, 170);
    doc.text(
      `ClassWatch AI · Generated ${new Date().toLocaleString()}`,
      margin,
      pageH - 20,
    );
    doc.text(`Page ${page} of ${pages}`, pageW - margin, pageH - 20, { align: "right" });
  }

  const safe = `${input.classroomName}-${input.reportDate}`.replace(/[^a-z0-9]+/gi, "-");
  return { doc, fileName: `classwatch-report-${safe.toLowerCase()}.pdf` };
}

export async function generateReportPdf(input: ReportPdfInput): Promise<void> {
  const { doc, fileName } = await buildReportPdf(input);
  doc.save(fileName);

}
