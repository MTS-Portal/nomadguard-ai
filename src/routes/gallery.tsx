import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";

import { useStudio } from "@/lib/nomadguard/store";
import { DEMO_ID } from "@/lib/nomadguard/types";

export const Route = createFileRoute("/gallery")({ component: GalleryPage });

const SAMPLES = [
  {
    id: "emotional-baggage",
    title: "Emotional Baggage",
    note: "Generated sample",
    poster: "/samples/emotional-baggage.jpg",
  },
  {
    id: "youre-protected",
    title: "You're Protected",
    note: "Generated sample",
    poster: "/samples/youre-protected.jpg",
  },
] as const;

function GalleryPage() {
  const projects = useStudio((state) => state.projects);
  const [ready, setReady] = useState(false);

  const [activeId, setActiveId] = useState<(typeof SAMPLES)[number]["id"]>("emotional-baggage");
  useEffect(() => {
    void useStudio.persist.rehydrate();
    setReady(true);
  }, []);

  const active = SAMPLES.find((sample) => sample.id === activeId) ?? SAMPLES[0];
  const films = Object.values(projects).filter((project) => project.videoUrl);

  return (
    <Shell>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
        <h1 className="text-3xl text-ink sm:text-4xl">Gallery</h1>
        <p className="mt-2 max-w-xl text-muted">Generated samples displayed as poster images.</p>
        <section className="mt-6 rounded-card border border-line bg-mist p-3 sm:p-4">
          <img key={active.id} src={active.poster} alt={active.title} className="reel-frame mx-auto object-cover" />
          <div className="mx-auto mt-3 flex max-w-sm items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wide text-emerald">Generated sample</p>
              <p className="font-medium">{active.title}</p>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => setActiveId(sample.id)}
              className={`overflow-hidden rounded-card border bg-mist text-left ${activeId === sample.id ? "border-emerald" : "border-line"}`}
            >
              <img src={sample.poster} alt="" loading="lazy" className="gallery-still" />
              <span className="block px-4 py-3">
                <span className="block text-xs font-medium tracking-wide text-emerald">{sample.note}</span>
                <span className="font-medium">{sample.title}</span>
              </span>
            </button>
          ))}
          <Link to="/studio/$projectId" params={{ projectId: DEMO_ID }} className="overflow-hidden rounded-card border border-line bg-mist">
            <img src="/demo/thumbnail.jpg" alt="NomadGuard advertisement end card" loading="lazy" className="gallery-still" />
            <span className="block px-4 py-3">
              <span className="block text-xs font-medium tracking-wide text-emerald">Demo</span>
              <span className="font-medium">Travel with confidence</span>
            </span>
          </Link>
          {ready &&
            films.map((project) => (
              <Link key={project.id} to="/studio/$projectId" params={{ projectId: project.id }} className="overflow-hidden rounded-card border border-line bg-mist">
                <video src={project.videoUrl ?? undefined} muted playsInline preload="metadata" className="gallery-still" />
                <span className="block px-4 py-3 font-medium">{project.name}</span>
              </Link>
            ))}
        </div>
      </main>
    </Shell>
  );
}
