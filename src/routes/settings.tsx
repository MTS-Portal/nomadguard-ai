import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { clearIntegration, saveIntegration } from "@/lib/firebase";
import { clearCartesiaKey, clearGeminiKey, clearHiggsfieldKey, clearXaiKey, getStudioStatus, listProviderModels, listVoices, saveCartesiaKey, saveDashscopeKey, saveGeminiKey, saveHiggsfieldKey, saveMinimaxKey, saveLumaKey, saveGenmagicKey, saveXaiKey, testHiggsfield, testXai } from "@/lib/nomadguard/api";
import { INTEGRATION_MODELS } from "@/lib/nomadguard/models";
import { ExtraVideoKeys } from "@/components/extra-video-keys";
import { useAccount } from "@/lib/nomadguard/session";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

type Status = Awaited<ReturnType<typeof getStudioStatus>>;
type LiveModelProvider = "xai" | "gemini";
type ModelProvider = keyof typeof INTEGRATION_MODELS;

function SettingsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [providerModels, setProviderModels] = useState<Record<ModelProvider, readonly string[]>>(INTEGRATION_MODELS);
  const [modelWarnings, setModelWarnings] = useState<Partial<Record<LiveModelProvider, string>>>({});
  const [liveModelProviders, setLiveModelProviders] = useState<ReadonlySet<LiveModelProvider>>(() => new Set());
  const [xaiKey, setXaiKey] = useState("");
  const [xaiNote, setXaiNote] = useState<string | null>(null);
  const [voices, setVoices] = useState<{ id: string; name: string }[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiNote, setGeminiNote] = useState<string | null>(null);
  const [higgsOpen, setHiggsOpen] = useState(false);
  const [higgsKey, setHiggsKey] = useState("");
  const [higgsNote, setHiggsNote] = useState<string | null>(null);
  const [cartesiaKey, setCartesiaKey] = useState("");
  const [cartesiaNote, setCartesiaNote] = useState<string | null>(null);
  const [dashscopeKey, setDashscopeKey] = useState("");
  const [dashscopeNote, setDashscopeNote] = useState<string | null>(null);
  const [minimaxKey, setMinimaxKey] = useState("");
  const [minimaxNote, setMinimaxNote] = useState<string | null>(null);
  const [lumaKey, setLumaKey] = useState("");
  const [lumaNote, setLumaNote] = useState<string | null>(null);
  const [genmagicKey, setGenmagicKey] = useState("");
  const [genmagicNote, setGenmagicNote] = useState<string | null>(null);
  const { user } = useAccount();

  useEffect(() => {
    void getStudioStatus().then(setStatus);
  }, []);

  useEffect(() => {
    if (!status) return;
    let cancelled = false;

    async function refreshProvider(provider: LiveModelProvider, configured: boolean) {
      if (!configured) {
        setProviderModels((current) => ({ ...current, [provider]: INTEGRATION_MODELS[provider] }));
        setModelWarnings((current) => ({ ...current, [provider]: undefined }));
        setLiveModelProviders((current) => {
          const next = new Set(current);
          next.delete(provider);
          return next;
        });
        return;
      }

      try {
        const result = await listProviderModels({ data: { provider } });
        if (cancelled) return;
        setProviderModels((current) => ({ ...current, [provider]: result.models }));
        setModelWarnings((current) => ({ ...current, [provider]: undefined }));
        setLiveModelProviders((current) => new Set(current).add(provider));
      } catch (error) {
        if (cancelled) return;
        setProviderModels((current) => ({ ...current, [provider]: INTEGRATION_MODELS[provider] }));
        setModelWarnings((current) => ({
          ...current,
          [provider]: `Live discovery failed; showing known models. ${error instanceof Error ? error.message : "Unknown model discovery error."}`,
        }));
        setLiveModelProviders((current) => {
          const next = new Set(current);
          next.delete(provider);
          return next;
        });
      }
    }

    void Promise.all([
      refreshProvider("xai", status.xaiConfigured),
      refreshProvider("gemini", status.geminiConfigured),
    ]);

    return () => {
      cancelled = true;
    };
  }, [status]);

  async function test() {
    setBusy(true);
    setMessage(null);
    const result = await testXai();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setProviderModels((current) => ({ ...current, xai: result.models }));
    setModelWarnings((current) => ({ ...current, xai: undefined }));
    setLiveModelProviders((current) => new Set(current).add("xai"));
    setMessage(`Connected. Whitelisted models for this key are listed below.`);
  }

  async function voicesAction() {
    setBusy(true);
    const result = await listVoices();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setVoices(result.voices);
  }

  return (
    <Shell>
      <main className="mx-auto max-w-3xl space-y-4 px-6 py-6 sm:py-10">
        <h1 className="text-3xl text-ink sm:text-4xl">Server settings</h1>
        <p className="text-muted">
          Provider keys are saved in a secure browser cookie and to your Firebase account when signed in. Model lists refresh from provider APIs when available; other providers show a known-model catalog.
        </p>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Firebase</h2>
            <span className="text-sm text-emerald">{user ? "Signed in" : "Signed out"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Email and Google sign-in, projects, generated images, and saved API keys use your Beatrice Firebase project.
            {user?.email ? ` Signed in as ${user.email}.` : " Sign in so films, images, and keys stay on your account."}
          </p>
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Grok / xAI</h2>
            <span className="text-sm text-emerald">{status?.xaiConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Add an xAI key to discover models and use Grok. A saved browser key takes priority over the deployment key and is never shown again.
          </p>
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              setXaiNote(null);
              void saveXaiKey({ data: { apiKey: xaiKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "xai", xaiKey);
                  setXaiKey("");
                  setXaiNote(user ? "xAI API key saved to your Firebase account." : "xAI API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setXaiNote(error instanceof Error ? error.message : "The xAI key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="xai-key">
              API key
              <input
                id="xai-key"
                type="password"
                name="xai-api-key"
                autoComplete="off"
                value={xaiKey}
                onChange={(event) => setXaiKey(event.target.value)}
                placeholder="xai-..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || xaiKey.trim().length < 8} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save xAI key
              </button>
              {status?.xaiSaved && (
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
                  onClick={() => {
                    setBusy(true);
                    void clearXaiKey()
                      .then(async () => {
                        if (user) await clearIntegration(user.uid, "xai");
                        setXaiNote("Saved xAI key removed. A deployment key, if configured, will still be used.");
                        setStatus(await getStudioStatus());
                      })
                      .catch((error: unknown) => {
                        setXaiNote(error instanceof Error ? error.message : "The saved xAI key could not be removed.");
                      })
                      .finally(() => setBusy(false));
                  }}
                >
                  Remove saved key
                </button>
              )}
            </div>
          </form>
          {xaiNote && <p className="mt-3 text-sm">{xaiNote}</p>}
          <ModelList models={providerModels.xai} live={liveModelProviders.has("xai")} canDiscover warning={modelWarnings.xai} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void test()} className="rounded-full bg-navy px-4 py-2 text-sm text-on-navy disabled:opacity-60">
              Test connection
            </button>
            <button type="button" disabled={busy} onClick={() => void voicesAction()} className="rounded-full border border-line px-4 py-2 text-sm">
              Refresh voices
            </button>
          </div>
          {message && <p className="mt-3 text-sm">{message}</p>}
          {voices && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {voices.map((voice) => (
                <li key={voice.id} className="rounded-full bg-paper px-3 py-1 text-xs">
                  {voice.name}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Dashscope / QwenCloud</h2>
            <span className="text-sm text-emerald">{status?.dashscopeConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from Dashscope (QwenCloud). Keys are stored as a browser cookie and are not sent to the server.
          </p>
          <ModelList models={providerModels.dashscope} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void saveDashscopeKey({ data: { apiKey: dashscopeKey } })
                .then(async () => {
                  setDashscopeKey("");
                  setDashscopeNote("Dashscope API key saved as browser cookie.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setDashscopeNote(error instanceof Error ? error.message : "The Dashscope key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="dashscope-key">
              API key
              <input
                id="dashscope-key"
                type="password"
                name="dashscope-api-key"
                autoComplete="off"
                value={dashscopeKey}
                onChange={(event) => setDashscopeKey(event.target.value)}
                placeholder="sk-xxx..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || dashscopeKey.trim().length < 8} className="min-h-11 rounded-full bg-emerald px-4 text-sm text-on-navy disabled:opacity-60">
                Save connection
              </button>
            </div>
          </form>
          {dashscopeNote && <p className="mt-3 text-sm">{dashscopeNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Dashscope / QwenCloud</h2>
            <span className="text-sm text-emerald">{status?.dashscopeConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from Dashscope (QwenCloud). Keys are stored as a browser cookie and are not sent to the server.
          </p>
          <ModelList models={providerModels.dashscope} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void saveDashscopeKey({ data: { apiKey: dashscopeKey } })
                .then(async () => {
                  setDashscopeKey("");
                  setDashscopeNote("Dashscope API key saved as browser cookie.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setDashscopeNote(error instanceof Error ? error.message : "The Dashscope key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="dashscope-key">
              API key
              <input
                id="dashscope-key"
                type="password"
                name="dashscope-api-key"
                autoComplete="off"
                value={dashscopeKey}
                onChange={(event) => setDashscopeKey(event.target.value)}
                placeholder="sk-xxx..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || dashscopeKey.trim().length < 8} className="min-h-11 rounded-full bg-emerald px-4 text-sm text-on-navy disabled:opacity-60">
                Save connection
              </button>
            </div>
          </form>
          {dashscopeNote && <p className="mt-3 text-sm">{dashscopeNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">MiniMax</h2>
            <span className="text-sm text-emerald">{status?.minimaxConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from MiniMax. Signed-in keys are stored on your Firebase account and are not shown again.
          </p>
          <ModelList models={providerModels.minimax} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void saveMinimaxKey({ data: { apiKey: minimaxKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "minimax", minimaxKey);
                  setMinimaxKey("");
                  setMinimaxNote(user ? "MiniMax API key saved to your Firebase account." : "MiniMax API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setMinimaxNote(error instanceof Error ? error.message : "The MiniMax key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="minimax-key">
              API key
              <input
                id="minimax-key"
                type="password"
                name="minimax-api-key"
                autoComplete="off"
                value={minimaxKey}
                onChange={(event) => setMinimaxKey(event.target.value)}
                placeholder="mmx-..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || minimaxKey.trim().length < 8} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save connection
              </button>
            </div>
          </form>
          {minimaxNote && <p className="mt-3 text-sm">{minimaxNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Luma</h2>
            <span className="text-sm text-emerald">{status?.lumaConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from Luma. Signed-in keys are stored on your Firebase account and are not shown again.
          </p>
          <ModelList models={providerModels.luma} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void saveLumaKey({ data: { apiKey: lumaKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "luma", lumaKey);
                  setLumaKey("");
                  setLumaNote(user ? "Luma API key saved to your Firebase account." : "Luma API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setLumaNote(error instanceof Error ? error.message : "The Luma key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="luma-key">
              API key
              <input
                id="luma-key"
                type="password"
                name="luma-api-key"
                autoComplete="off"
                value={lumaKey}
                onChange={(event) => setLumaKey(event.target.value)}
                placeholder="lu-..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || lumaKey.trim().length < 8} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save connection
              </button>
            </div>
          </form>
          {lumaNote && <p className="mt-3 text-sm">{lumaNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">GenMagic</h2>
            <span className="text-sm text-emerald">{status?.genmagicConfigured ? "Configured" : "Not configured"}</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from GenMagic. Signed-in keys are stored on your Firebase account and are not shown again.
          </p>
          <ModelList models={providerModels.genmagic} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void saveGenmagicKey({ data: { apiKey: genmagicKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "genmagic", genmagicKey);
                  setGenmagicKey("");
                  setGenmagicNote(user ? "GenMagic API key saved to your Firebase account." : "GenMagic API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setGenmagicNote(error instanceof Error ? error.message : "The GenMagic key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="genmagic-key">
              API key
              <input
                id="genmagic-key"
                type="password"
                name="genmagic-api-key"
                autoComplete="off"
                value={genmagicKey}
                onChange={(event) => setGenmagicKey(event.target.value)}
                placeholder="gm_..."
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || genmagicKey.trim().length < 8} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save connection
              </button>
            </div>
          </form>
          {genmagicNote && <p className="mt-3 text-sm">{genmagicNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Gemini API</h2>
            <span className={`text-sm ${status?.geminiConfigured ? "text-emerald" : "text-warn"}`}>
              {status?.geminiConfigured ? "Key saved" : "Not configured"}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">Paste the key from Google AI Studio. Signed-in keys are stored on your Firebase account and are not shown again.</p>
          <ModelList models={providerModels.gemini} live={liveModelProviders.has("gemini")} canDiscover warning={modelWarnings.gemini} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              setGeminiNote(null);
              void saveGeminiKey({ data: { apiKey: geminiKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "gemini", geminiKey);
                  setGeminiKey("");
                  setGeminiNote(user ? "Gemini API key saved to your Firebase account." : "Gemini API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setGeminiNote(error instanceof Error ? error.message : "The Gemini key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="gemini-key">
              API key
              <input
                id="gemini-key"
                type="password"
                name="gemini-api-key"
                autoComplete="off"
                value={geminiKey}
                onChange={(event) => setGeminiKey(event.target.value)}
                placeholder="AIza…"
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || geminiKey.trim().length < 20} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save Gemini key
              </button>
              {status?.geminiConfigured && (
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-11 rounded-full border border-line px-4 text-sm"
                  onClick={() => {
                    setBusy(true);
                    void clearGeminiKey()
                      .then(async () => {
                        if (user) await clearIntegration(user.uid, "gemini");
                        setGeminiNote("Gemini API key removed.");
                        setStatus(await getStudioStatus());
                      })
                      .finally(() => setBusy(false));
                  }}
                >
                  Remove key
                </button>
              )}
            </div>
          </form>
          {geminiNote && <p className="mt-3 text-sm">{geminiNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Higgsfield</h2>
            <span className={`text-sm ${status?.higgsfieldConfigured ? "text-emerald" : "text-warn"}`}>
              {status?.higgsfieldConfigured ? "Connected" : "Not connected"}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the API key copied from Higgsfield. Paste it as-is. Signed-in keys are stored on your Firebase account.
          </p>
          <ModelList models={providerModels.higgsfield} />
          <button
            type="button"
            className="mt-3 min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy"
            onClick={() => {
              setHiggsOpen(true);
              if (!status?.higgsfieldConfigured) {
                window.open("https://open.higgsfield.ai/api-keys", "_blank", "noopener,noreferrer");
              }
            }}
          >
            Connect to Higgsfield app
          </button>
          {higgsOpen && (
            <form
              className="mt-3 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setHiggsNote(null);
                void saveHiggsfieldKey({ data: { apiKey: higgsKey } })
                  .then(async () => {
                    const note = user
                      ? "Higgsfield API key saved to your Firebase account."
                      : "Higgsfield API key saved for this browser. Sign in to keep it on your account.";
                    if (user) await saveIntegration(user.uid, "higgsfield", higgsKey);
                    setHiggsKey("");
                    setHiggsNote(note);
                    setStatus(await getStudioStatus());
                  })
                  .catch((error: unknown) => {
                    setHiggsNote(error instanceof Error ? error.message : "The Higgsfield key could not be saved.");
                  })
                  .finally(() => setBusy(false));
              }}
            >
              <label className="block text-sm" htmlFor="higgs-key">
                API key
                <input
                  id="higgs-key"
                  type="password"
                  name="higgsfield-api-key"
                  autoComplete="off"
                  value={higgsKey}
                  onChange={(event) => setHiggsKey(event.target.value)}
                  placeholder="Paste the API key copied from Higgsfield"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy || higgsKey.trim().length < 8} className="min-h-11 rounded-full bg-emerald px-4 text-sm text-on-navy disabled:opacity-60">
                  Save connection
                </button>
                <button
                  type="button"
                  disabled={busy || !status?.higgsfieldConfigured}
                  className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-60"
                  onClick={() => {
                    setBusy(true);
                    setHiggsNote(null);
                    void testHiggsfield()
                      .then((result) => setHiggsNote(result.ok ? result.message : result.error))
                      .finally(() => setBusy(false));
                  }}
                >
                  Test connection
                </button>
                {status?.higgsfieldConfigured && (
                  <button
                    type="button"
                    disabled={busy}
                    className="min-h-11 rounded-full border border-line px-4 text-sm"
                    onClick={() => {
                      setBusy(true);
                      void clearHiggsfieldKey()
                        .then(async () => {
                          if (user) await clearIntegration(user.uid, "higgsfield");
                          setHiggsNote("Higgsfield connection removed.");
                          setStatus(await getStudioStatus());
                        })
                        .finally(() => setBusy(false));
                    }}
                  >
                    Remove key
                  </button>
                )}
              </div>
            </form>
          )}
          {higgsNote && <p className="mt-3 text-sm">{higgsNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Cartesia API</h2>
            <span className={`text-sm ${status?.cartesiaConfigured ? "text-emerald" : "text-warn"}`}>
              {status?.cartesiaConfigured ? "Key saved" : "Not configured"}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">Paste the key from the Cartesia dashboard. Signed-in keys are stored on your Firebase account and are not shown again.</p>
          <ModelList models={providerModels.cartesia} />
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              setCartesiaNote(null);
              void saveCartesiaKey({ data: { apiKey: cartesiaKey } })
                .then(async () => {
                  if (user) await saveIntegration(user.uid, "cartesia", cartesiaKey);
                  setCartesiaKey("");
                  setCartesiaNote(user ? "Cartesia API key saved to your Firebase account." : "Cartesia API key saved for this browser. Sign in to keep it on your account.");
                  setStatus(await getStudioStatus());
                })
                .catch((error: unknown) => {
                  setCartesiaNote(error instanceof Error ? error.message : "The Cartesia key could not be saved.");
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm" htmlFor="cartesia-key">
              API key
              <input
                id="cartesia-key"
                type="password"
                name="cartesia-api-key"
                autoComplete="off"
                value={cartesiaKey}
                onChange={(event) => setCartesiaKey(event.target.value)}
                placeholder="sk_car_…"
                className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || cartesiaKey.trim().length < 12} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">
                Save Cartesia key
              </button>
              {status?.cartesiaConfigured && (
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-11 rounded-full border border-line px-4 text-sm"
                  onClick={() => {
                    setBusy(true);
                    void clearCartesiaKey()
                      .then(async () => {
                        if (user) await clearIntegration(user.uid, "cartesia");
                        setCartesiaNote("Cartesia API key removed.");
                        setStatus(await getStudioStatus());
                      })
                      .finally(() => setBusy(false));
                  }}
                >
                  Remove key
                </button>
              )}
            </div>
          </form>
          {cartesiaNote && <p className="mt-3 text-sm">{cartesiaNote}</p>}
        </section>

        <section className="rounded-card border border-line bg-mist p-4 text-sm">
          <h2 className="font-medium">Workflow defaults</h2>
          <dl className="mt-3 space-y-2 text-muted">
            <Row k="Duration" v="12 seconds" />
            <Row k="Aspect" v="9:16" />
            <Row k="Retries" v="One bounded retry for 429 and 5xx. Auth failures stop." />
            <Row k="Approval" v="Storyboard is shown before a paid video render." />
          </dl>
        </section>
      </main>
      <ExtraVideoKeys />
    </Shell>
  );
}

function ModelList({
  models,
  live = false,
  canDiscover = false,
  warning,
}: {
  models: readonly string[];
  live?: boolean;
  canDiscover?: boolean;
  warning?: string;
}) {
  return (
    <div className="mt-3">
      <ul className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-2xl bg-paper p-3">
        {models.map((model) => (
          <li key={model} className="rounded-full border border-line px-3 py-1 text-xs">
            {model}
          </li>
        ))}
      </ul>
      <p className={`mt-2 text-xs ${warning ? "text-warn" : "text-muted"}`}>
        {warning ?? (live
          ? "Live model list from this provider."
          : canDiscover
            ? "Showing known models until live discovery succeeds."
            : "Known model catalog; this provider does not expose a compatible model-list API.")}
      </p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{k}</dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}
