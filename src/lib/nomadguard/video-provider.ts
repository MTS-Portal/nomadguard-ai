// Provider-agnostic video contract. The workflow depends on this interface,
// not on a vendor SDK. Concrete adapters live under ./providers and are wired
// into the server functions in api.ts.
//
// generate() starts an asynchronous job.
// getStatus() reports the current provider-side state (safe to poll).
// getResult() returns the finished asset once the provider says it is done.

export type VideoProviderId =
  | "grok"
  | "gemini"
  | "higgsfield"
  | "minimax"
  | "wan"
  | "dashscope"
  | "luma"
  | "genmagic";

export type ProviderState =
  | "NOT_CONFIGURED"
  | "NOT_IMPLEMENTED"
  | "INVALID_CREDENTIALS"
  | "QUOTA_EXCEEDED"
  | "CONFIGURED_UNVERIFIED"
  | "READY"
  | "GENERATING"
  | "FAILED"
  | "VERIFIED";

export type ProviderStatus = {
  provider: VideoProviderId;
  state: ProviderState;
  message?: string;
};

export type VideoRequest = {
  prompt: string;
  /** Provider model id, e.g. wan2.6-t2v. */
  model: string;
  duration: number;
  aspectRatio: string;
  imageUrl?: string;
};

export type VideoJobState = "queued" | "processing" | "completed" | "failed";

export type VideoJob = {
  provider: VideoProviderId;
  providerJobId: string;
  model: string;
  status: string;
  outputUrl?: string | null;
  error?: string | null;
  /** Set when a provider auto-switched away from the requested model. */
  swappedFrom?: string;
};

export type VideoResult = {
  provider: VideoProviderId;
  providerJobId: string;
  model: string;
  outputUrl: string;
  completedAt?: string;
};

export interface VideoProvider {
  readonly id: VideoProviderId;

  /** Start a generation and return the provider job id immediately. */
  generate(request: VideoRequest): Promise<VideoJob>;

  /** Poll the provider for the state of an existing job. */
  getStatus(providerJobId: string): Promise<VideoJob>;

  /** Return the finished asset, or throw if the job is incomplete or failed. */
  getResult(providerJobId: string): Promise<VideoResult>;
}

export class ProviderError extends Error {
  readonly provider: VideoProviderId;
  readonly status: number;
  readonly code: string;
  readonly retryable: boolean;

  constructor(
    provider: VideoProviderId,
    message: string,
    options: { status?: number; code?: string; retryable?: boolean } = {},
  ) {
    super(message);
    this.name = "ProviderError";
    this.provider = provider;
    this.status = options.status ?? 0;
    this.code = options.code ?? "provider_error";
    this.retryable = options.retryable ?? false;
  }
}
