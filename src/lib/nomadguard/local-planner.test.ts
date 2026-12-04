import assert from "node:assert/strict";
import test from "node:test";
import { localPlan } from "./local-planner.ts";
import { normalizePlan } from "./strategy.ts";

test("the local fallback planner produces a valid 3-angle plan for every duration", () => {
  for (const duration of [6, 10, 12, 15]) {
    const plan = normalizePlan(localPlan("A travel brand advertisement", duration, "9:16"));
    assert.ok(plan.strategy.angles.length >= 3);
    assert.ok(plan.strategy.angles.some((angle) => angle.id === plan.strategy.selectedAngleId));
    assert.equal(plan.storyboard.duration, duration);
    const sum = plan.storyboard.scenes.reduce((total, scene) => total + scene.duration, 0);
    assert.ok(Math.abs(sum - duration) < 0.051, `scenes summed to ${sum}, expected ${duration}`);
    assert.equal(plan.storyboard.scenes.at(-1)?.end, duration);
  }
});

test("the local fallback keeps one identity lock in every visual prompt", () => {
  const plan = normalizePlan(localPlan("A travel brand advertisement", 12, "9:16"));
  const hero = plan.storyboard.characterRegistry[0]?.description ?? "";
  assert.ok(hero.length > 40);
  for (const scene of plan.storyboard.scenes) {
    assert.match(scene.imagePrompt, /IDENTITY LOCK/);
    assert.ok(scene.imagePrompt.includes(hero));
    assert.ok(scene.videoPrompt.length > 40);
  }
});
