import {
  ProviderError,
  type VideoJob,
  type VideoProvider,
  type VideoProviderId,
  type VideoRequest,
  type VideoResult,
} from "../video-provider.ts";

// GenMagic (genmagic.co) adapter.
//
// Async contract:
//   POST {base}/videos          -> 202 { id, status: "queued" }
//   GET  {base}/videos/{id}     -> { status, url?, error? }
//
// The API bills only when a clip completes. Failures may arrive as a plain
// string error or as an object with a message field; both are normalized.

export const GENMAGIC_DEFAULT_BASE = "https://genmagic.co/api/v1";

export type GenMagicOptions = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { raw: text.slice(0, 300) };
  }
}

function messageFrom(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.length > 0) return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (typeof record.error === "string") return record.error;
  }
  return fallback;
}

export class GenMagicProvider implements VideoProvider {
  readonly id: VideoProviderId = "genmagic";
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  private readonly timeoutMs: number;

  constructor(options: GenMagicOptions) {
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl?.trim() || GENMAGIC_DEFAULT_BASE).replace(/\/$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 45000;
  }

  async generate(request: VideoRequest): Promise<VideoJob> {
    if (!this.apiKey) {
      throw new ProviderError(this.id, "Add a GenMagic API key.", {
        status: 401,
        code: "not_configured",
      });
    }
    if (request.prompt.trim().length < 8) {
      throw new ProviderError(this.id, "The video prompt is empty.", { status: 400, code: "empty_prompt" });
    }

    const body: Record<string, unknown> = {
      model: request.model,
      prompt: request.prompt,
    };
    if (["9:16", "16:9", "1:1"].includes(request.aspectRatio)) body.aspect_ratio = request.aspectRatio;
    if (request.imageUrl) body.image = request.imageUrl;

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/videos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ProviderError(this.id, error instanceof Error ? error.message : "GenMagic network error.", {
        status: 0,
        code: "network_error",
        retryable: true,
      });
    }

    const data = await readJson(response);
    if (!response.ok) {
      const message = messageFrom(data.error ?? data.message, `GenMagic returned ${response.status}`);
      throw new ProviderError(this.id, message.slice(0, 400), {
        status: response.status,
        code: response.status === 429 ? "rate_limited" : "provider_error",
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    const id = typeof data.id === "string" ? data.id : typeof data.request_id === "string" ? data.request_id : null;
    if (!id) {
      throw new ProviderError(this.id, "GenMagic did not return a job id.", {
        status: 502,
        code: "missing_job_id",
      });
    }
    return {
      provider: this.id,
      providerJobId: `gm_${id}`,
      model: request.model,
      status: String(data.status ?? "queued").toLowerCase(),
    };
  }

  async getStatus(providerJobId: string): Promise<VideoJob> {
    if (!this.apiKey) {
      throw new ProviderError(this.id, "Add a GenMagic API key.", {
        status: 401,
        code: "not_configured",
      });
    }
    const id = providerJobId.replace(/^gm_/, "");
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/videos/${id}`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ProviderError(this.id, error instanceof Error ? error.message : "GenMagic poll error.", {
        status: 0,
        code: "network_error",
        retryable: true,
      });
    }

    const data = await readJson(response);
    if (!response.ok) {
      throw new ProviderError(this.id, `GenMagic returned ${response.status}`, {
        status: response.status,
        code: "provider_error",
      });
    }

    const status = String(data.status ?? "processing").toLowerCase();
    const failed = status === "failed";
    return {
      provider: this.id,
      providerJobId: `gm_${id}`,
      model: "",
      status,
      outputUrl: typeof data.url === "string" ? data.url : null,
      error: failed ? messageFrom(data.error, "GenMagic video job failed.") : null,
    };
  }

  async getResult(providerJobId: string): Promise<VideoResult> {
    const job = await this.getStatus(providerJobId);
    if (job.status === "failed" || job.error) {
      throw new ProviderError(this.id, job.error ?? "GenMagic generation failed.", {
        code: "generation_failed",
      });
    }
    if (job.status !== "completed" || !job.outputUrl) {
      throw new ProviderError(this.id, `GenMagic job is still ${job.status}.`, {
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
