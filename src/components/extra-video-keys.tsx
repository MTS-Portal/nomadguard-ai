import { useState } from "react";
import {
  clearDashscopeKey, clearGenmagicKey, clearLumaKey, clearMinimaxKey, clearWanKey,
  saveDashscopeKey, saveGenmagicKey, saveLumaKey, saveMinimaxKey, saveWanKey,
} from "@/lib/nomadguard/api";
import { INTEGRATION_MODELS } from "@/lib/nomadguard/models";

type Provider = { name: keyof typeof INTEGRATION_MODELS; label: string; envName: string; save: (apiKey: string) => Promise<unknown>; clear: () => Promise<unknown> };

const PROVIDERS: Provider[] = [
  { name: "minimax", label: "MiniMax", envName: "MINIMAX_API_KEY", save: (apiKey) => saveMinimaxKey({ data: { apiKey } }), clear: () => clearMinimaxKey({}) },
  { name: "wan", label: "Wan", envName: "WAN_API_KEY", save: (apiKey) => saveWanKey({ data: { apiKey } }), clear: () => clearWanKey({}) },
  { name: "dashscope", label: "DashScope / QwenCloud", envName: "DASHSCOPE_API_KEY", save: (apiKey) => saveDashscopeKey({ data: { apiKey } }), clear: () => clearDashscopeKey({}) },
  { name: "luma", label: "Luma", envName: "LUMA_API_KEY", save: (apiKey) => saveLumaKey({ data: { apiKey } }), clear: () => clearLumaKey({}) },
  { name: "genmagic", label: "GenMagic", envName: "GENMAGIC_API_KEY", save: (apiKey) => saveGenmagicKey({ data: { apiKey } }), clear: () => clearGenmagicKey({}) },
];

function ExtraKeyRow({ p }: { p: Provider }) {
  const [key, setKey] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3 rounded-card border border-line bg-mist p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true); setNote(null);
        void p.save(key)
          .then(() => { setKey(""); setNote(`${p.label} key saved. NOTE: provider route is integration-ready but not live-verified; generation isn't guaranteed.`); })
          .catch((e: unknown) => setNote(e instanceof Error ? e.message : "Could not save key."))
          .finally(() => setBusy(false));
      }}
    >
      <p className="text-xs font-medium text-muted">Known model catalog</p>
      <ul className="flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-2xl bg-paper p-3">
        {INTEGRATION_MODELS[p.name].map((model) => (
          <li key={model} className="rounded-full border border-line px-3 py-1 text-xs">{model}</li>
        ))}
      </ul>
      <label className="block text-sm font-medium" htmlFor={`extra-${p.name}`}>{p.label} API key</label>
      <input id={`extra-${p.name}`} type="password" value={key} onChange={(e) => setKey(e.target.value)}
        placeholder={`Paste key or set ${p.envName}`} className="min-h-11 w-full rounded-2xl border border-line bg-paper px-3 py-3 text-ink outline-none" autoComplete="off" />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-navy px-4 text-sm text-on-navy disabled:opacity-60">Save</button>
        <button type="button" onClick={() => void p.clear().then(() => setNote("Cleared."))} className="min-h-11 rounded-full border border-line px-4 text-sm">Clear</button>
      </div>
      {note && <p className="text-sm text-muted">{note}</p>}
    </form>
  );
}

export function ExtraVideoKeys() {
  return (
    <section className="mx-auto mt-6 max-w-3xl space-y-4 px-6 pb-6 sm:pb-10">
      <h2 className="text-lg font-semibold">More video providers (integration-ready)</h2>
      <p className="text-sm text-muted">
        Add a key to mark the provider configured and unlock its listed models in the video dropdown. Models are listed honestly;
        provider routes are not live-verified, so generation isn't guaranteed. (Auto only picks fully-ready models.)
        GenMagic is fully wired (genmagic.co /videos + poll). DashScope / QwenCloud is wired with free-first text-to-video models that auto-swap when one model's quota runs out. MiniMax, Wan, and Luma routes are not live-verified here.
      </p>
      {PROVIDERS.map((p) => <ExtraKeyRow key={p.name} p={p} />)}
    </section>
  );
}
