import {
  ProviderError,
  type VideoJob,
  type VideoProvider,
  type VideoProviderId,
  type VideoRequest,
  type VideoResult,
} from "../video-provider.ts";

// DashScope / QwenCloud (Alibaba Model Studio) text-to-video adapter.
//
// Async contract:
//   POST {base}/services/aigc/video-generation/video-synthesis
//     X-DashScope-Async: enable
//   GET  {base}/tasks/{task_id}
//
// Quota in DashScope is per model, not per account. The free-first ladder below
// lets a quota-exhausted model fall through to the next one instead of failing
// the whole workflow. Auth and malformed-request errors never fall through.

export const DASHSCOPE_T2V_ORDER = [
  "wan2.6-t2v",
  "wan2.1-t2v-turbo",
  "wan2.2-t2v-plus",
  "pixverse/pixverse-v6-t2v",
  "wan2.5-t2v-preview",
  "wan2.1-t2v-plus",
  "happyhorse-1.1-t2v",
  "wan2.7-t2v",
];

export const DASHSCOPE_DEFAULT_BASE = "https://ap-southeast-1.maas.qwencloudapi.com/api/v1";

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export type DashScopeOptions = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
  ladder?: string[];
  timeoutMs?: number;
};

function nearest(value: number, options: number[]): number {
  return options.reduce((best, n) => (Math.abs(n - value) < Math.abs(best - value) ? n : best), options[0]);
}

export function dashscopeParams(model: string, duration: number, aspectRatio: string) {
  const ratios =
    model === "wan2.2-t2v-plus" ? ["9:16", "16:9", "1:1", "4:3", "3:4"] : ["9:16", "16:9", "1:1"];
  const durations =
    model === "wan2.6-t2v"
      ? [5, 10, 15]
      : model === "pixverse/pixverse-v6-t2v"
        ? [5, 8]
        : ["wan2.5-t2v-preview", "happyhorse-1.1-t2v"].includes(model)
          ? [5, 10]
          : [5];
  const parameters: Record<string, unknown> = {
    resolution: model === "wan2.2-t2v-plus" ? "480P" : "720P",
    ratio: ratios.includes(aspectRatio) ? aspectRatio : "16:9",
    duration: nearest(duration, durations),
    prompt_extend: true,
    watermark: false,
  };
  if (["wan2.5-t2v-preview", "wan2.6-t2v"].includes(model)) parameters.audio = true;
  return parameters;
}

export function dashscopeQuotaError(status: number, code: string, message: string): boolean {
  const text = `${code} ${message}`;
  if (/invalid.*api.?key|unauthori[sz]ed|authentication/i.test(text)) return false;
  if (/quota|free.?tier|exhaust|insufficient|balance|arrears|throttl/i.test(text)) return true;
  return status === 429;
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { raw: text.slice(0, 300) };
  }
}

function stringAt(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function recordAt(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export class DashScopeProvider implements VideoProvider {
  readonly id: VideoProviderId = "dashscope";
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly ladder: string[];
  private readonly timeoutMs: number;

  constructor(options: DashScopeOptions) {
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl?.trim() || DASHSCOPE_DEFAULT_BASE).replace(/\/$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.ladder = options.ladder?.length ? options.ladder : DASHSCOPE_T2V_ORDER;
    this.timeoutMs = options.timeoutMs ?? 45000;
  }

  async generate(request: VideoRequest): Promise<VideoJob> {
    if (!this.apiKey) {
      throw new ProviderError(this.id, "Add a DashScope / QwenCloud API key.", {
        status: 401,
        code: "not_configured",
      });
    }
    if (request.prompt.trim().length < 8) {
      throw new ProviderError(this.id, "The video prompt is empty.", { status: 400, code: "empty_prompt" });
    }

    const requested = this.ladder.includes(request.model) ? request.model : this.ladder[0];
    const ladder = [requested, ...this.ladder.filter((model) => model !== requested)];
    let last: ProviderError | null = null;

    for (const model of ladder) {
      try {
        const job = await this.submit(model, request);
        return model === requested ? job : { ...job, swappedFrom: requested };
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        last = error;
        // Only quota exhaustion falls through. Auth, validation and network
        // errors are surfaced immediately so callers get an actionable message.
        if (error.code !== "quota_exceeded") throw error;
      }
    }

    throw new ProviderError(
      this.id,
      `Every DashScope text-to-video model is out of free quota right now (${last?.message ?? "no quota"}). Top up the workspace or try again after the quota resets.`,
      { status: 429, code: "quota_exceeded" },
    );
  }

  private async submit(model: string, request: VideoRequest): Promise<VideoJob> {
    const body = {
      model,
      input: { prompt: request.prompt },
      parameters: dashscopeParams(model, request.duration, request.aspectRatio),
    };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/services/aigc/video-generation/video-synthesis`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "X-DashScope-Async": "enable",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ProviderError(this.id, error instanceof Error ? error.message : "DashScope network error.", {
        status: 0,
        code: "network_error",
        retryable: true,
      });
    }

    const data = await readJson(response);
    if (!response.ok) {
      const code = String(data.code ?? "");
      const message = String(data.message ?? `DashScope returned ${response.status}`);
      if (dashscopeQuotaError(response.status, code, message)) {
        throw new ProviderError(this.id, message.slice(0, 400), {
          status: response.status,
          code: "quota_exceeded",
        });
      }
      throw new ProviderError(this.id, message.slice(0, 400), {
        status: response.status,
        code: code || "provider_error",
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    const output = recordAt(data.output);
    const taskId = stringAt(output.task_id) ?? stringAt(data.task_id);
    if (!taskId) {
      throw new ProviderError(this.id, "DashScope did not return a task_id.", {
        status: 502,
        code: "missing_task_id",
      });
    }
    return {
      provider: this.id,
      providerJobId: `ds_${taskId}`,
      model,
      status: String(output.task_status ?? "PENDING").toLowerCase(),
    };
  }

  async getStatus(providerJobId: string): Promise<VideoJob> {
    if (!this.apiKey) {
      throw new ProviderError(this.id, "Add a DashScope / QwenCloud API key.", {
        status: 401,
        code: "not_configured",
      });
    }
    const taskId = providerJobId.replace(/^ds_/, "");
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/tasks/${taskId}`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ProviderError(this.id, error instanceof Error ? error.message : "DashScope poll error.", {
        status: 0,
        code: "network_error",
        retryable: true,
      });
    }

    const data = await readJson(response);
    if (!response.ok) {
      throw new ProviderError(this.id, String(data.message ?? `DashScope returned ${response.status}`).slice(0, 400), {
        status: response.status,
        code: String(data.code ?? "provider_error"),
      });
    }

    const output = recordAt(data.output);
    const status = String(output.task_status ?? "UNKNOWN").toUpperCase();
    const failed = status === "FAILED" || status === "CANCELED" || status === "UNKNOWN";
    return {
      provider: this.id,
      providerJobId: `ds_${taskId}`,
      model: String(output.model ?? ""),
      status: status.toLowerCase(),
      outputUrl: stringAt(output.video_url),
      error: failed ? String(output.message ?? `DashScope task ${status}.`) : null,
    };
  }

  async getResult(providerJobId: string): Promise<VideoResult> {
    const job = await this.getStatus(providerJobId);
    if (job.status === "failed" || job.error) {
      throw new ProviderError(this.id, job.error ?? "DashScope generation failed.", {
        code: "generation_failed",
      });
    }
    if (job.status !== "succeeded" || !job.outputUrl) {
      throw new ProviderError(this.id, `DashScope job is still ${job.status}.`, {
        status: 409,
        code: "job_incomplete",
        retryable: true,
      });
    }
    return {
      provider: this.id,
      providerJobId: job.providerJobId,
      model: job.model,
      outputUrl: job.outputUrl,
    };
  }
}
