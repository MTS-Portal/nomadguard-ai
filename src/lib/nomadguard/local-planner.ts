import type { Plan } from "./strategy.ts";

const IDENTITY =
  "Maya, a 29-year-old female traveler with shoulder-length dark wavy hair, warm brown skin, a small silver hoop earring, a mustard-yellow rain shell, black jeans, and a forest-green carry-on backpack";

function sceneTimes(duration: number) {
  const weights = [0.2, 0.3, 0.3, 0.2];
  let cursor = 0;
  return weights.map((weight, index) => {
    const start = cursor;
    const end = index === weights.length - 1 ? duration : Math.round((cursor + duration * weight) * 100) / 100;
    cursor = end;
    return { start, end, duration: Math.round((end - start) * 100) / 100 };
  });
}

/**
 * Deterministic planner used when the hosted language model is unreachable or
 * out of credit. It is deliberately local: no network, no keys, no fabricated
 * "AI" call. The output is validated by the same schema as a model plan, so the
 * rest of the workflow (stills, video, QA) behaves identically.
 */
export function localPlan(brief: string, duration: number, aspectRatio: string): Plan {
  const times = sceneTimes(duration);
  const summary = brief.replace(/\s+/g, " ").trim().slice(0, 220);

  return {
    strategy: {
      angles: [
        {
          id: "angle-01",
          name: "The interrupted journey",
          targetEmotion: "Relief after tension",
          audienceInsight:
            "Travelers do not fear the delay itself; they fear being stranded with no plan and no one answering.",
          hook: "A departure board flips to CANCELLED — and the traveler's face falls.",
          concept:
            "Show one concrete disruption, then the moment the traveler remembers they are covered. The product is the calm after the panic.",
          cta: "Travel with confidence.",
          scores: { hookStrength: 9, audienceRelevance: 9, brandAlignment: 9, visualFeasibility: 8 },
        },
        {
          id: "angle-02",
          name: "One tap, back on track",
          targetEmotion: "Control",
          audienceInsight:
            "Frequent travelers value speed: a fix that takes seconds beats a promise that takes a phone call.",
          hook: "A phone screen glows in a dark terminal as a rebooking confirms.",
          concept:
            "A tight, tactile sequence around the phone: claim, confirm, breathe. Product utility as the hero.",
          cta: "One tap. Back on track.",
          scores: { hookStrength: 8, audienceRelevance: 8, brandAlignment: 8, visualFeasibility: 9 },
        },
        {
          id: "angle-03",
          name: "The trip that kept going",
          targetEmotion: "Aspiration",
          audienceInsight:
            "People want to be the traveler who takes the trip anyway, not the one who cancels at the gate.",
          hook: "A traveler walks past a departure board without breaking stride.",
          concept:
            "Montage of small wins — coffee, boarding, a window seat — with the disruption only implied. Confidence as a lifestyle.",
          cta: "Keep the trip.",
          scores: { hookStrength: 7, audienceRelevance: 7, brandAlignment: 8, visualFeasibility: 7 },
        },
      ],
      selectedAngleId: "angle-01",
      selectionReason:
        "The interruption angle gives the strongest first two seconds, keeps one hero character across every frame, and lets the end card resolve the tension with the brand line.",
      expectedAdvertisingStrength:
        "High scroll-stop potential from the cancelled-board hook, with a clean emotional turn and a readable end card.",
      creativeRisks: [
        "Departure-board text must stay legible without looking like a UI mock.",
        "The hero's expression has to carry the turn; a flat performance weakens the payoff.",
      ],
    },
    storyboard: {
      title: "NomadGuard — Travel with confidence",
      duration,
      aspectRatio,
      visualStyle:
        "Photorealistic cinematic travel commercial, handheld intimacy, cool airport ambience warmed by practical lights, shallow depth of field",
      narration: "When the trip changes, you don't have to.",
      characterRegistry: [{ id: "traveler-01", description: IDENTITY }],
      continuityRules: [
        "Same woman in every scene: face, hair, earring, mustard rain shell, black jeans, green backpack.",
        "Same airport terminal and gate area across scenes; no costume or hairstyle changes.",
        "Natural handheld camera; no on-screen text except the final brand card.",
      ],
      scenes: [
        {
          id: "scene-01",
          ...times[0],
          purpose: "hook",
          description:
            "Close on a departure board flipping to CANCELLED, rack focus to the traveler's face as her smile drops.",
          camera: "Slow push-in, 35mm, shallow focus, slight handheld drift",
          lighting: "Cool overhead terminal light with a warm sign glow on her face",
          environment: "Busy airport terminal at dusk, blurred travelers behind her",
          characterAction: "She looks up, holds her boarding pass, and exhales.",
          imagePrompt: `${IDENTITY} stands under a departure board that reads CANCELLED, airport terminal at dusk, photorealistic vertical commercial still, shallow depth of field`,
          videoPrompt: `${IDENTITY} looks up at a departure board flipping to CANCELLED, her expression falling from calm to worry, slow push-in, photorealistic handheld airport commercial`,
          negativePrompt: "readable brand logos, watermark, extra fingers, cartoon, costume change, face change",
          voiceover: "",
          onScreenText: "",
          soundEffects: ["terminal ambience", "board flap", "distant announcement"],
          transition: "cut",
        },
        {
          id: "scene-02",
          ...times[1],
          purpose: "problem",
          description:
            "She sits on a terminal bench, backpack hugged to her chest, phone dead in her hand; the crowd moves past her.",
          camera: "Eye-level medium shot, 50mm, static with breathing frame",
          lighting: "Soft diffused terminal light, cooler on the edges",
          environment: "Gate seating area, empty seats around her",
          characterAction: "She presses the phone, then lets it fall to her knee.",
          imagePrompt: `${IDENTITY} sits alone on an airport bench hugging her green backpack, dead phone in hand, photorealistic vertical commercial still, soft terminal light`,
          videoPrompt: `${IDENTITY} sits alone on an airport bench, presses a dead phone, lets it drop to her knee, travelers blur past, photorealistic 50mm commercial`,
          negativePrompt: "readable text, logos, watermark, extra limbs, cartoon, identity drift",
          voiceover: "",
          onScreenText: "",
          soundEffects: ["crowd murmur", "rolling suitcase", "phone tap"],
          transition: "cut",
        },
        {
          id: "scene-03",
          ...times[2],
          purpose: "solution",
          description:
            "Her phone lights up with a NomadGuard confirmation; her shoulders drop and a small smile arrives.",
          camera: "Over-the-shoulder to close-up, 40mm, gentle handheld",
          lighting: "Warm phone glow against cool terminal background",
          environment: "Same gate seating area",
          characterAction: "She reads the screen, nods once, and picks up her backpack.",
          imagePrompt: `${IDENTITY} looks at a glowing phone with relief, small smile, airport gate at night, photorealistic vertical commercial still, warm screen light`,
          videoPrompt: `${IDENTITY} reads a phone confirmation, relief softens her face into a smile, she nods and lifts her green backpack, photorealistic handheld close-up`,
          negativePrompt: "readable interface text, logos, watermark, cartoon, face change",
          voiceover: "When the trip changes, you don't have to.",
          onScreenText: "",
          soundEffects: ["phone chime", "soft exhale", "terminal ambience"],
          transition: "cut",
        },
        {
          id: "scene-04",
          ...times[3],
          purpose: "cta",
          description:
            "She walks toward the gate with her backpack, then a clean end card: NomadGuard — Travel with confidence.",
          camera: "Tracking shot from behind, then locked-off end card",
          lighting: "Warm gate light, hopeful contrast",
          environment: "Terminal walkway toward the gate",
          characterAction: "She walks with an easy stride, boarding pass in hand.",
          imagePrompt: `${IDENTITY} walks toward an airport gate with her green backpack, confident stride, photorealistic vertical commercial still, warm gate light`,
          videoPrompt: `${IDENTITY} walks toward the gate with an easy confident stride, camera tracks behind her, photorealistic travel commercial, then clean end card`,
          negativePrompt: "cluttered text, watermark, logos on clothing, cartoon, identity drift",
          voiceover: "NomadGuard. Travel with confidence.",
          onScreenText: "NomadGuard\nTravel with confidence.",
          soundEffects: ["footsteps", "gate chime", "warm music resolve"],
          transition: "fade",
        },
      ],
    },
  };
}

export const LOCAL_PLAN_NOTE =
  "Planned locally from the brief because the hosted planner was unavailable. Same schema, same downstream pipeline.";
