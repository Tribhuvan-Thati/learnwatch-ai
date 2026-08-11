import type { FrameAnalysis } from "@/lib/domain";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "openai/gpt-5.6-sol";

const SYSTEM_PROMPT = `You are a classroom monitoring vision analyst for a skill training institute.
You receive one still frame captured from a classroom camera.
Detect and report only what is visible:
- whether a trainer/instructor is present (an adult standing, teaching, or at the board/desk facing students)
- how many students are visible
- which classroom objects are visible from this list: chairs, desks, tables, whiteboard, blackboard, marker, duster, computers, laptops, projector, screen, tv, books, notebooks, papers, pens, pencils, bags, bottles, phones, fans, lights, air conditioner, clock, charts
Small handheld items (pen, book, notebook, phone) count as visible even when only one person is holding one.
Report every object you can actually see, and nothing you cannot.
Return an honest, conservative estimate of people. If the frame is empty, dark or unreadable, report zero students and no trainer.`;


type Detection = {
  trainer_present: boolean;
  student_count: number;
  objects: string[];
  activity_note: string;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    trainer_present: { type: "boolean" },
    student_count: { type: "integer" },
    objects: {
      type: "array",
      items: {
        type: "string",
        enum: [
          "chairs",
          "desks",
          "tables",
          "whiteboard",
          "blackboard",
          "marker",
          "duster",
          "computers",
          "laptops",
          "projector",
          "screen",
          "tv",
          "books",
          "notebooks",
          "papers",
          "pens",
          "pencils",
          "bags",
          "bottles",
          "phones",
          "fans",
          "lights",
          "air conditioner",
          "clock",
          "charts",
        ],
      },
    },
    activity_note: { type: "string" },
  },
  required: ["trainer_present", "student_count", "objects", "activity_note"],
} as const;

export async function analyzeFrame(
  imageDataUrl: string,
  sequence: number,
): Promise<FrameAnalysis> {
  // Provider priority:
  // 1. Lovable AI Gateway (LOVABLE_API_KEY, injected automatically when hosted on Lovable)
  // 2. Google Gemini via its OpenAI-compatible endpoint (GEMINI_API_KEY)
  // 3. OpenAI directly (OPENAI_API_KEY)
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const geminiKey = process.env["GEMINI_API_KEY"];
  const openaiKey = process.env["OPENAI_API_KEY"];

  if (!lovableKey && !geminiKey && !openaiKey) {
    throw new Error(
      "AI analysis is not configured. Set GEMINI_API_KEY (or OPENAI_API_KEY) in your .env when running outside Lovable.",
    );
  }

  let endpoint: string;
  let authHeaders: Record<string, string>;
  let model: string;
  let strictSchema = true;

  if (lovableKey) {
    endpoint = GATEWAY_URL;
    authHeaders = { "Lovable-API-Key": lovableKey, "X-Lovable-AIG-SDK": "fetch" };
    model = MODEL;
  } else if (geminiKey) {
    endpoint = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
    authHeaders = { Authorization: `Bearer ${geminiKey}` };
    model = process.env["GEMINI_MODEL"] || "gemini-flash-latest";
    strictSchema = false; // Gemini's OpenAI-compatible layer rejects `strict`
  } else {
    endpoint = "https://api.openai.com/v1/chat/completions";
    authHeaders = { Authorization: `Bearer ${openaiKey}` };
    model = process.env["OPENAI_MODEL"] || "gpt-4o-mini";
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({
      model,
      ...(lovableKey ? { reasoning_effort: "none" } : {}),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze classroom capture #${sequence} and report the detections as json.`,
            },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ],
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "classroom_detection",
          ...(strictSchema ? { strict: true } : {}),
          schema: SCHEMA,
        },
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    if (response.status === 429) throw new Error("AI rate limit reached. Please retry shortly.");
    if (response.status === 402)
      throw new Error("AI credits exhausted. Please top up the workspace to continue analysis.");
    throw new Error(`AI analysis failed (${response.status}): ${text.slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content ?? "";
  let parsed: Detection;
  try {
    parsed = JSON.parse(content) as Detection;
  } catch {
    throw new Error("AI returned an unreadable analysis for this frame.");
  }

  const objects = Array.isArray(parsed.objects) ? parsed.objects : [];
  const studentCount = Number.isFinite(parsed.student_count)
    ? Math.max(0, Math.round(parsed.student_count))
    : 0;

  return {
    sequence,
    trainer_present: !!parsed.trainer_present,
    student_count: studentCount,
    objects,
    activity_note:
      parsed.activity_note?.slice(0, 400) ||
      (parsed.trainer_present ? "Trainer visible in frame." : "Trainer not visible in frame."),
  };
}
