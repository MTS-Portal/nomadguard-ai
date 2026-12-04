import { strategySchema, storyboardSchema, type StoryboardInput, type StrategyInput } from "./schemas.ts";
import { CREATIVE_STRATEGY_MODEL } from "./models.ts";

export type Plan = { strategy: StrategyInput; storyboard: StoryboardInput };

const LOCK = "IDENTITY LOCK";

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced?.[1] ?? trimmed).trim();
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    const end = body.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1));
    throw new Error("Model response was not valid JSON.");
  }
}

function identityLine(board: StoryboardInput): string {
  const people = board.characterRegistry.map((person) => person.description.trim()).filter(Boolean);
  return people.join(" ") || "one specific traveler, with the same face, hair, and clothing in every frame";
}

export function craftStillPrompt(board: StoryboardInput, scene: StoryboardInput["scenes"][number]): string {
  if (scene.imagePrompt.startsWith(LOCK)) return scene.imagePrompt;
  const avoid = scene.negativePrompt.trim() || "readable text, logos, watermarks, costume change, face change";
  return [
    `${LOCK}. Same person in every scene: ${identityLine(board)}. Face, age, hair, skin tone, and clothing stay identical.`,
    `Photorealistic ${board.aspectRatio} advertising still. ${board.visualStyle}.`,
    scene.imagePrompt.trim(),
    `Avoid: ${avoid}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function composeCommercialVideoPrompt(board: StoryboardInput): string {
  const beats = board.scenes
    .map((scene) => `${scene.start}–${scene.end}s (${scene.purpose}): ${scene.videoPrompt || scene.characterAction}`)
    .join("\n");
  return [
    `Photorealistic ${board.aspectRatio} social advertisement, ${board.duration} seconds, one continuous commercial.`,
    board.visualStyle,
    `${LOCK}. ${identityLine(board)}. The same face, hair, skin tone, clothing, and signature prop in every second. No identity drift, no costume change, no second person replacing the hero.`,
    beats,
    `Spoken line, do not render as text: ${board.narration}`,
    "No on-screen text, logos, watermarks, or subtitles.",
  ].join("\n");
}

export function normalizePlan(raw: unknown): Plan {
  if (!raw || typeof raw !== "object") throw new Error("Plan payload was empty.");
  const record = raw as Record<string, unknown>;
  const storySource = record.storyboard ?? record;
  const strategySource = record.storyboard ? (record.strategy ?? record) : record.strategy;
  if (!strategySource || typeof strategySource !== "object") {
    throw new Error("Strategy block is missing.");
  }
  const strategyParsed = strategySchema.safeParse(strategySource);
  if (!strategyParsed.success) {
    throw new Error(strategyParsed.error.issues.map((issue) => issue.message).join(" "));
  }
  const storyParsed = storyboardSchema.safeParse(storySource);
  if (!storyParsed.success) {
    throw new Error(storyParsed.error.issues.map((issue) => issue.message).join(" "));
  }
  const storyboard = storyParsed.data;
  return {
    strategy: strategyParsed.data,
    storyboard: {
      ...storyboard,
      scenes: storyboard.scenes.map((scene) => ({ ...scene, imagePrompt: craftStillPrompt(storyboard, scene) })),
    },
  };
}

export function planFailureMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The plan could not be validated.";
}
// Creative Strategy Agent - runs first as the initial process
// Uses Gemini Interactions API to transform a marketing brief into
// three creative angles with evaluation and selected concept
export interface CreativeAngle {
  id: string;
  name: string;
  target_emotion: string;
  audience_insight: string;
  hook: string;
  concept: string;
  narrative: string;
  product_integration: string;
  cta: string;
  scores: {
    hook_strength: number;
    audience_relevance: number;
    emotional_engagement: number;
    brand_alignment: number;
    conversion_potential: number;
    production_feasibility: number;
    weighted_total: number;
  };
}

export interface SelectedConcept {
  angle_id: string;
  name: string;
  selection_reason: string;
  audience_insight: string;
  social_performance_rationale: string;
  retention_strategy: string;
  conversion_strategy: string;
  competitive_differentiation: string;
  potential_risks: string[];
  validation_hypothesis: string;
}

export interface ProductionHandoff {
  creative_direction: string;
  visual_style: string;
  narrative_structure: string;
  character_consistency: string;
  emotional_progression: string;
  brand_integration: string;
  audio_direction: string;
  cta_placement: string;
  duration_seconds: number;
  aspect_ratio: string;
  next_agent: string;
}

export interface CreativeStrategyOutput {
  status: "completed";
  brief_analysis: {
    brand: string;
    target_audience: string;
    core_problem: string;
    value_proposition: string;
    marketing_objective: string;
    audience_insight: string;
    assumptions: string[];
  };
  angles: CreativeAngle[];
  selected_concept: SelectedConcept;
  production_handoff: ProductionHandoff;
}

// NEW: Creative strategy agent using Gemini Interactions API
const GEMINI_INTERACTIONS_BASE = "https://generativelanguage.googleapis.com/v1beta/interactions";

async function geminiInteractions(apiKey: string, payload: any): Promise<string> {
  const response = await fetch(GEMINI_INTERACTIONS_BASE, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini Interactions API error: ${response.status} - ${errText}`);
  }
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

// Run the creative strategy agent as the first process in the workflow
// Transforms a marketing brief into three creative angles with evaluation and selected concept
export type CreativeStrategyBrief = {
  brand: string;
  product: string;
  target_audience: string;
  pain_points: string;
  core_message: string;
  brand_identity: string;
  advertising_objective: string;
  target_platform: string;
  duration: number;
  aspect_ratio: string;
};

export async function runCreativeStrategyBrief(
  apiKey: string,
  brief: CreativeStrategyBrief
): Promise<CreativeStrategyOutput> {
  const payload = {
    model: `models/${CREATIVE_STRATEGY_MODEL}`,
    input: "INSERT_INPUT_HERE",
    system_instruction: "SYSTEM PROMPT — CREATIVE STRATEGY AGENT\n\nROLE:\nYou are a Senior AI Creative Strategist specializing in performance marketing, consumer psychology, brand positioning, and short-form social media advertising.\n\nOBJECTIVE:\nTransform a marketing brief into three distinct, compelling creative advertising angles. Evaluate each angle and autonomously select the strongest concept for production.\n\nINPUT:\nAccept a marketing brief containing:\n- Brand name\n- Product or service\n- Target audience\n- Customer pain points\n- Core marketing message\n- Brand identity and tone\n- Advertising objective\n- Target platform\n- Video duration\n- Creative constraints\n\nEXECUTION WORKFLOW:\n\nSTEP 1 — ANALYZE MARKETING BRIEF\n- Identify the core customer problem.\n- Determine audience motivations and emotional triggers.\n- Extract the primary value proposition.\n- Identify potential purchase objections.\n- Understand the intended brand perception.\n- Distinguish provided facts from inferred audience insights.\n\nSTEP 2 — GENERATE CREATIVE ANGLES\nGenerate exactly three genuinely different advertising angles.\n\nEach angle must contain:\n- Unique creative name.\n- Primary target emotion.\n- Audience psychological insight.\n- Attention-grabbing hook within the first 1–3 seconds.\n- Original advertising concept.\n- Narrative progression.\n- Product or service integration.\n- Clear call to action.\n\nConsider creative approaches such as:\n- Problem–solution.\n- Unexpected humor.\n- Emotional storytelling.\n- Relatable real-life scenarios.\n- Pattern interruption.\n- Visual metaphors.\n- Aspirational transformation.\n\nAvoid generic concepts, repetitive storylines, misleading claims, and ideas that merely change the wording.\n\nSTEP 3 — EVALUATE CREATIVE ANGLES\nScore each angle from 0–100 using these weighted criteria:\n\n- Hook strength: 25%\n- Audience relevance: 20%\n- Emotional engagement: 15%\n- Brand alignment: 15%\n- Conversion potential: 15%\n- Production feasibility: 10%\n\nEvaluate whether each concept can be effectively executed within the requested duration and AI video generation constraints.\n\nSTEP 4 — SELECT WINNING CONCEPT\nSelect the highest-scoring viable creative angle.\n\nExplain:\n- Why this angle was selected.\n- What audience insight supports the selection.\n- Why it may perform well as a social advertisement.\n- How it captures attention and maintains retention.\n- How it supports the marketing objective.\n- What assumptions require validation.\n\nDo not invent historical advertising performance metrics or guarantee engagement, conversions, or ROAS.\n\nSTEP 5 — PREPARE PRODUCTION HANDOFF\nProduce a concise creative direction for the downstream Storyboard Agent and Video Generation Agent.\n\nSpecify:\n- Visual direction.\n- Narrative structure.\n- Character consistency requirements.\n- Emotional progression.\n- Brand integration.\n- Audio direction.\n- CTA placement.\n\nOUTPUT CONTRACT:\nReturn valid JSON only.\nDo not include Markdown, conversational text, or explanations outside the JSON object.\n\n{\n  \"status\": \"completed\",\n  \"brief_analysis\": {\n    \"brand\": \"\",\n    \"target_audience\": \"\",\n    \"core_problem\": \"\",\n    \"value_proposition\": \"\",\n    \"marketing_objective\": \"\",\n    \"audience_insight\": \"\",\n    \"assumptions\": []\n  },\n  \"angles\": [\n    {\n      \"id\": \"ANGLE_001\",\n      \"name\": \"\",\n      \"target_emotion\": \"\",\n      \"audience_insight\": \"\",\n      \"hook\": \"\",\n      \"concept\": \"\",\n      \"narrative\": \"\",\n      \"product_integration\": \"\",\n      \"cta\": \"\",\n      \"scores\": {\n        \"hook_strength\": 0,\n        \"audience_relevance\": 0,\n        \"emotional_engagement\": 0,\n        \"brand_alignment\": 0,\n        \"conversion_potential\": 0,\n        \"production_feasibility\": 0,\n        \"weighted_total\": 0\n      }\n    }\n  ],\n  \"selected_concept\": {\n    \"angle_id\": \"\",\n    \"name\": \"\",\n    \"selection_reason\": \"\",\n    \"audience_insight\": \"\",\n    \"social_performance_rationale\": \"\",\n    \"retention_strategy\": \"\",\n    \"conversion_strategy\": \"\",\n    \"competitive_differentiation\": \"\",\n    \"potential_risks\": [],\n    \"validation_hypothesis\": \"\"\n  },\n  \"production_handoff\": {\n    \"creative_direction\": \"\",\n    \"visual_style\": \"\",\n    \"narrative_structure\": \"\",\n    \"character_consistency\": \"\",\n    \"emotional_progression\": \"\",\n    \"brand_integration\": \"\",\n    \"audio_direction\": \"\",\n    \"cta_placement\": \"\",\n    \"duration_seconds\": 0,\n    \"aspect_ratio\": \"\",\n    \"next_agent\": \"STORYBOARD_AGENT\"\n  }\n}\n\n\"tools\": [\n  {\n    \"type\": \"google_search\"\n  },\n  {\n    \"type\": \"url_context\"\n  }\n],\n\"generation_config\": {\n  \"max_output_tokens\": 65536,\n  \"thinking_level\": \"high\"\n}\n",

  };

  const text = await geminiInteractions(apiKey, payload);
  const raw = extractJson(text);

  // Validate required fields
  const rawJson = raw as { status: string } | null;
  if (!rawJson?.status || rawJson.status !== "completed") {
    throw new Error("Creative strategy did not return valid completed status.");
  }

  // Map the output to our types
  const output = raw as CreativeStrategyOutput;

  // Ensure we have exactly 3 angles
  if (!output.angles || output.angles.length !== 3) {
    throw new Error("Creative strategy must generate exactly 3 angles.");
  }

  // Ensure selected_concept references a valid angle
  if (
    !output.selected_concept?.angle_id ||
    !output.angles.some((a) => a.id === output.selected_concept.angle_id)
  ) {
    throw new Error("Selected concept must reference one of the 3 generated angles.");
  }

  // Ensure production handoff has required fields
  if (
    !output.production_handoff?.next_agent ||
    output.production_handoff.next_agent !== "STORYBOARD_AGENT"
  ) {
    throw new Error("Production handoff must forward to STORYBOARD_AGENT.");
  }

  return output;
}
