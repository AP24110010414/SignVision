import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowLeft, Columns2, Eye, Layers2, Star } from "lucide-react";
import { downloadUrl, imageUrl } from "../api/client";
import type { Project, Variation } from "../types";

interface Props {
  projects: Project[];
  initialProjectId?: string | null;
  onBack: () => void;
  onOpenVariationInResults: (project: Project, variationId: string) => void;
  onMarkPreferred: (projectId: string, variationId: string) => void;
}

interface GalleryEntry {
  project: Project;
  variation: Variation;
  indexInProject: number;
}

export function GalleryPage({
  projects,
  initialProjectId = null,
  onBack,
  onOpenVariationInResults,
  onMarkPreferred,
}: Props) {
  const [filterProjectId, setFilterProjectId] = useState<string>(initialProjectId || "all");
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const entries: GalleryEntry[] = useMemo(() => {
    const list: GalleryEntry[] = [];
    for (const project of projects) {
      if (filterProjectId !== "all" && project.id !== filterProjectId) continue;
      (project.variations ?? []).forEach((variation, idx) => {
        list.push({ project, variation, indexInProject: idx + 1 });
      });
    }
    return list.sort((a, b) => b.variation.created_at.localeCompare(a.variation.created_at));
  }, [projects, filterProjectId]);

  const toggleCompare = (variationId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(variationId)) return prev.filter((id) => id !== variationId);
      if (prev.length >= 2) return [prev[1], variationId];
      return [...prev, variationId];
    });
  };

  const comparedEntries = compareIds
    .map((id) => entries.find((e) => e.variation.id === id))
    .filter((e): e is GalleryEntry => Boolean(e));

  return (
    <section className="gallery-page">
      <div className="page-heading gallery-header">
        <div>
          <button type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={15} /> Back to overview
          </button>
          <span className="eyebrow small-eyebrow">DESIGN EXPLORATION</span>
          <h1>Variations gallery</h1>
          <p>Browse, compare side-by-side, star preferred designs, and export finished renders.</p>
        </div>

        <div className="gallery-filter">
          <label htmlFor="gallery-project-filter">FILTER BY PROJECT</label>
          <select
            id="gallery-project-filter"
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
          >
            <option value="all">All projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.variations?.length ?? 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      {comparedEntries.length === 2 && (
        <div className="compare-pair-card">
          <div className="compare-pair-header">
            <span>
              <Columns2 size={14} /> SIDE-BY-SIDE COMPARISON
            </span>
            <button type="button" className="text-button" onClick={() => setCompareIds([])}>
              Clear comparison
            </button>
          </div>
          <div className="compare-pair-grid">
            {comparedEntries.map(({ project, variation, indexInProject }) => (
              <div key={variation.id} className="compare-pair-item">
                <img src={imageUrl(variation.image_url)} alt={project.name} />
                <div className="compare-pair-meta">
                  <b>
                    {project.name} · Concept {String(indexInProject).padStart(2, "0")}
                  </b>
                  <small>
                    {variation.is_ai_generated ? "AI Diffusion" : "Demo Mockup"} ·{" "}
                    {variation.material || project.material} · {variation.lighting || project.lighting}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="empty-projects">
          <div className="empty-icon">
            <Layers2 size={22} />
          </div>
          <b>No generated variations yet</b>
          <span>Create a project and generate a storefront preview to populate your gallery.</span>
        </div>
      ) : (
        <div className="gallery-grid">
          {entries.map(({ project, variation, indexInProject }) => {
            const isPreferred = project.preferred_variation_id === variation.id;
            const isCompared = compareIds.includes(variation.id);
            return (
              <article key={variation.id} className={`gallery-card ${isPreferred ? "gallery-card-preferred" : ""}`}>
                <div className="gallery-thumb">
                  <img src={imageUrl(variation.image_url)} alt={`${project.name} variation`} />
                  <span className={`project-mode ${variation.is_ai_generated ? "mode-ai" : "mode-demo"}`}>
                    {variation.is_ai_generated ? "AI DIFFUSION" : "DEMO MOCKUP"}
                  </span>
                  {isPreferred && (
                    <span className="preferred-pill">
                      <Star size={11} fill="currentColor" /> Preferred
                    </span>
                  )}
                </div>
                <div className="gallery-card-body">
                  <div className="gallery-card-title">
                    <b>
                      {project.name} · Concept {String(indexInProject).padStart(2, "0")}
                    </b>
                    <small>
                      {variation.material || project.material} · {variation.lighting || project.lighting}
                      {variation.seed !== undefined && variation.seed !== null ? ` · Seed ${variation.seed}` : ""}
                    </small>
                  </div>
                  <div className="gallery-card-actions">
                    <button
                      type="button"
                      className="outline-button"
                      onClick={() => onOpenVariationInResults(project, variation.id)}
                    >
                      <Eye size={13} /> Inspect
                    </button>
                    <button
                      type="button"
                      className={`outline-button ${isCompared ? "preferred-active" : ""}`}
                      onClick={() => toggleCompare(variation.id)}
                    >
                      <Columns2 size={13} /> {isCompared ? "Comparing" : "Compare"}
                    </button>
                    <button
                      type="button"
                      className={`outline-button ${isPreferred ? "preferred-active" : ""}`}
                      title="Select as preferred design"
                      onClick={() => onMarkPreferred(project.id, variation.id)}
                    >
                      <Star size={13} fill={isPreferred ? "currentColor" : "none"} />
                    </button>
                    <a
                      className="outline-button"
                      title="Download PNG"
                      href={downloadUrl(project.id, "png", variation.id)}
                      download
                    >
                      <ArrowDownToLine size={13} />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
