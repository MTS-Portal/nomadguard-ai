import assert from "node:assert/strict";
import test from "node:test";
import { ProviderError } from "../video-provider.ts";
import { DashScopeProvider, dashscopeParams, dashscopeQuotaError } from "./dashscope.ts";
import { GenMagicProvider } from "./genmagic.ts";

// These tests exercise the provider contract with a fake fetch: no network,
// no paid API calls. They pin the behaviour the workflow relies on: quota
// fallback, immediate auth failure, status normalization and result gating.

type Call = { url: string; init?: RequestInit };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

test("DashScope falls through quota-exhausted models and reports the swap", async () => {
  const calls: Call[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/video-synthesis")) {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === "wan2.6-t2v") {
        return jsonResponse({ code: "Throttling.AllocationQuota", message: "Free tier quota exhausted" }, 429);
      }
      return jsonResponse({ output: { task_id: "task-123", task_status: "PENDING" } });
    }
    return jsonResponse({ output: { task_status: "SUCCEEDED", video_url: "https://cdn.example/ad.mp4", model: "wan2.1-t2v-turbo" } });
  };

  const provider = new DashScopeProvider({ apiKey: "test-key", fetchImpl });
  const job = await provider.generate({ prompt: "A traveler walks through a bright airport.", model: "wan2.6-t2v", duration: 12, aspectRatio: "9:16" });

  assert.equal(job.providerJobId, "ds_task-123");
  assert.equal(job.model, "wan2.1-t2v-turbo");
  assert.equal(job.swappedFrom, "wan2.6-t2v");
  assert.equal(calls.length, 2);

  const result = await provider.getResult(job.providerJobId);
  assert.equal(result.outputUrl, "https://cdn.example/ad.mp4");
});

test("DashScope never falls back on bad credentials", async () => {
  const calls: Call[] = [];
  const provider = new DashScopeProvider({
    apiKey: "bad-key",
    fetchImpl: async (input, init) => {
      calls.push({ url: String(input), init });
      return jsonResponse({ code: "InvalidApiKey", message: "Invalid API-key provided." }, 401);
    },
  });

  await assert.rejects(
    () => provider.generate({ prompt: "A traveler walks through a bright airport.", model: "wan2.6-t2v", duration: 12, aspectRatio: "9:16" }),
    (error: unknown) => error instanceof ProviderError && error.status === 401 && error.code === "InvalidApiKey",
  );
  assert.equal(calls.length, 1, "auth errors must not walk the whole model ladder");
});

test("DashScope getResult refuses an unfinished job and surfaces a failed one", async () => {
  let payload: unknown = { output: { task_status: "RUNNING" } };
  const provider = new DashScopeProvider({
    apiKey: "test-key",
    fetchImpl: async () => jsonResponse(payload),
  });

  await assert.rejects(
    () => provider.getResult("ds_task-9"),
    (error: unknown) => error instanceof ProviderError && error.code === "job_incomplete" && error.retryable,
  );

  payload = { output: { task_status: "FAILED", message: "Content policy violation" } };
  await assert.rejects(
    () => provider.getResult("ds_task-9"),
    (error: unknown) => error instanceof ProviderError && error.code === "generation_failed" && /Content policy/.test(error.message),
  );
});

test("DashScope request parameters stay inside each model's supported envelope", () => {
  assert.equal(dashscopeParams("wan2.6-t2v", 12, "9:16").duration, 10);
  assert.equal(dashscopeParams("wan2.6-t2v", 14, "9:16").duration, 15);
  assert.equal(dashscopeParams("wan2.1-t2v-turbo", 12, "9:16").duration, 5);
  assert.equal(dashscopeParams("wan2.2-t2v-plus", 5, "9:16").resolution, "480P");
  assert.equal(dashscopeQuotaError(429, "", ""), true);
  assert.equal(dashscopeQuotaError(401, "InvalidApiKey", "Invalid API-key provided."), false);
});

test("GenMagic generate, poll, and failed-job normalization", async () => {
  const calls: Call[] = [];
  let poll: unknown = { id: "job-1", status: "processing" };
  const provider = new GenMagicProvider({
    apiKey: "test-key",
    fetchImpl: async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (init?.method === "POST") return jsonResponse({ id: "job-1", status: "queued" }, 202);
      return jsonResponse(poll);
    },
  });

  const job = await provider.generate({ prompt: "A traveler walks through a bright airport.", model: "google/veo-3.1", duration: 8, aspectRatio: "9:16" });
  assert.equal(job.providerJobId, "gm_job-1");
  assert.equal(job.status, "queued");

  const running = await provider.getStatus(job.providerJobId);
  assert.equal(running.status, "processing");
  assert.equal(running.outputUrl, null);

  poll = { id: "job-1", status: "completed", url: "https://cdn.example/genmagic.mp4" };
  const result = await provider.getResult(job.providerJobId);
  assert.equal(result.outputUrl, "https://cdn.example/genmagic.mp4");

  poll = { id: "job-1", status: "failed", error: "Render rejected by safety filter" };
  await assert.rejects(
    () => provider.getResult(job.providerJobId),
    (error: unknown) => error instanceof ProviderError && /safety filter/.test(error.message),
  );
});
