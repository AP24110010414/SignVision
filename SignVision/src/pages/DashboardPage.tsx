import { useEffect, useRef } from "react";
import { animate, stagger } from "animejs";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Cpu,
  Image as ImageIcon,
  Layers2,
  Plus,
  Sparkles,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { imageUrl } from "../api/client";
import type { ColabStatusResponse, Project } from "../types";

interface Props {
  projects: Project[];
  colabStatus: ColabStatusResponse | null;
  checkingColab: boolean;
  onCreateNew: () => void;
  onOpenProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
}

export function DashboardPage({
  projects,
  colabStatus,
  checkingColab,
  onCreateNew,
  onOpenProject,
  onDeleteProject,
  onOpenGallery,
  onOpenSettings,
}: Props) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const cards = rootRef.current.querySelectorAll(".anim-card");
    if (!cards.length) return;
    const anim = animate(cards, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 380,
      delay: stagger(45),
      ease: "outQuad",
    });
    return () => {
      anim.revert();
    };
  }, [projects.length]);

  const totalVariations = projects.reduce((sum, p) => sum + (p.variations?.length ?? 0), 0);
  const aiDesigns = projects.reduce(
    (sum, p) => sum + (p.variations?.filter((v) => v.is_ai_generated).length ?? 0),
    0,
  );
  const demoDesigns = totalVariations - aiDesigns;

  const recentActivity = projects
    .flatMap((p) =>
      (p.variations ?? []).map((v) => ({
        project: p,
        variation: v,
      })),
    )
    .sort((a, b) => b.variation.created_at.localeCompare(a.variation.created_at))
    .slice(0, 5);

  return (
    <section ref={rootRef} className="dashboard-page">
      <div className="hero-panel anim-card">
        <div className="hero-copy">
          <span className="eyebrow">
            <Sparkles size={14} /> STOREFRONT AI VISUALIZATION
          </span>
          <h1>
            Good design deserves
            <br />
            to be <em>seen.</em>
          </h1>
          <p>
            Convert hand-drawn signage concepts into realistic storefront previews using Stable Diffusion 1.5,
            ControlNet Scribble, and localized facade inpainting on Google Colab.
          </p>
          <div className="hero-actions">
            <button type="button" className="primary-button hero-button" onClick={onCreateNew}>
              Create New Project <ArrowRight size={16} />
            </button>
            <button type="button" className="outline-button" onClick={onOpenSettings}>
              <Cpu size={14} /> Colab GPU Settings
            </button>
          </div>
          <div className="hero-footnote">
            <span>
              <Check size={13} /> Preserves building architecture
            </span>
            <span>
              <Check size={13} /> Remote Colab GPU inference
            </span>
          </div>
        </div>
        <div className="hero-art" aria-label="A storefront visualization preview">
          <div className="hero-sun" />
          <div className="hero-building">
            <div className="hero-roof" />
            <div className="hero-sign">
              <span className="hero-sign-mark">✳</span>
              <span>
                FIELD
                <br />
                &amp; FOUNDRY
              </span>
            </div>
            <div className="hero-awning">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="hero-window">
              <div className="window-glow" />
              <div className="window-shelf" />
            </div>
            <div className="hero-door">
              <div className="door-glass" />
              <div className="door-knob" />
            </div>
            <div className="planter">
              <i />
              <i />
              <i />
            </div>
          </div>
          <div className="hero-caption">
            <span className="caption-dot" /> SD 1.5 + CONTROLNET SCRIBBLE <span>·</span> INPAINTING
          </div>
          <div className="hero-float-tag">
            <Sparkles size={13} /> Concept to storefront
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card anim-card">
          <span className="stat-label">TOTAL PROJECTS</span>
          <strong className="stat-value">{projects.length}</strong>
          <small>Saved storefront workspaces</small>
        </div>
        <div className="stat-card anim-card">
          <span className="stat-label">GENERATED DESIGNS</span>
          <strong className="stat-value">{totalVariations}</strong>
          <small>
            {aiDesigns} AI diffusion · {demoDesigns} demo mockups
          </small>
        </div>
        <div className="stat-card anim-card stat-card-action" onClick={onOpenSettings}>
          <span className="stat-label">COLAB GPU STATUS</span>
          <strong className="stat-value stat-value-sm">
            {checkingColab ? "Checking..." : colabStatus?.label ?? "Not Connected"}
          </strong>
          <small>
            {colabStatus?.gpu_name
              ? `${colabStatus.gpu_name} (${colabStatus.vram_gb ?? "?"} GB)`
              : "Click to configure or reconnect"}
          </small>
        </div>
      </div>

      <div className="section-heading">
        <div>
          <span className="eyebrow small-eyebrow">YOUR WORKSPACE</span>
          <h2>
            Recent projects <span className="count-pill">{projects.length}</span>
          </h2>
        </div>
        {totalVariations > 0 && (
          <button type="button" className="text-button" onClick={onOpenGallery}>
            Open Variations Gallery <ArrowRight size={15} />
          </button>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="empty-projects anim-card">
          <div className="empty-icon">
            <ImageIcon size={22} />
          </div>
          <b>Your next great storefront starts here</b>
          <span>Upload a storefront photo and a signage sketch to generate your first preview.</span>
          <button type="button" className="outline-button" onClick={onCreateNew}>
            <Plus size={15} /> Create a project
          </button>
        </div>
      ) : (
        <div className="project-grid">
          {projects.slice(0, 6).map((item) => {
            const latestVar = item.variations?.[item.variations.length - 1];
            const isAi = latestVar ? latestVar.is_ai_generated : item.is_ai_generated;
            const modeLabel =
              item.variations.length === 0
                ? item.status.toUpperCase()
                : isAi
                  ? "AI DIFFUSION"
                  : "DEMO MOCKUP";
            const modeClass =
              item.variations.length === 0 ? "" : isAi ? "mode-ai" : "mode-demo";
            return (
              <div className="project-card anim-card" key={item.id}>
                <button type="button" className="project-card-main" onClick={() => onOpenProject(item)}>
                  <div className="project-thumb">
                    {item.render_url ? (
                      <img src={imageUrl(item.render_url)} alt={item.name} />
                    ) : item.store_url ? (
                      <img src={imageUrl(item.store_url)} alt={item.name} />
                    ) : (
                      <div className="thumb-placeholder">
                        <ImageIcon size={24} />
                      </div>
                    )}
                    <span className={`project-mode ${modeClass}`}>{modeLabel}</span>
                  </div>
                  <div className="project-card-info">
                    <span>
                      <b>{item.name}</b>
                      <small>
                        <Clock3 size={12} />{" "}
                        {new Date(item.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        · {item.variations.length} variation{item.variations.length === 1 ? "" : "s"}
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </div>
                </button>
                <button
                  type="button"
                  className="project-delete-btn"
                  title="Delete project"
                  aria-label={`Delete ${item.name}`}
                  onClick={() => onDeleteProject(item)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {recentActivity.length > 0 && (
        <div className="activity-card anim-card">
          <div className="activity-header">
            <span>RECENT ACTIVITY</span>
            <small>Latest generated storefront renders</small>
          </div>
          <div className="activity-list">
            {recentActivity.map(({ project, variation }) => (
              <button
                type="button"
                key={variation.id}
                className="activity-row"
                onClick={() => onOpenProject(project)}
              >
                <img src={imageUrl(variation.image_url)} alt={project.name} />
                <div className="activity-info">
                  <b>{project.name}</b>
                  <small>
                    {variation.material || project.material} · {variation.lighting || project.lighting}
                  </small>
                </div>
                <span className={`badge-mini ${variation.is_ai_generated ? "badge-ai" : "badge-demo"}`}>
                  {variation.is_ai_generated ? "AI" : "Demo"}
                </span>
                <span className="activity-time">
                  {new Date(variation.created_at).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="dashboard-note anim-card">
        <span className="note-icon">
          <WandSparkles size={16} />
        </span>
        <span>
          <b>Honest AI vs. Demo labeling</b>
          <small>
            Real photorealistic previews run on your connected Google Colab GPU (SD 1.5 + ControlNet Scribble
            Inpainting). Local Demo mode is an illustrative Pillow composite only and is never labeled as AI.
          </small>
        </span>
        <Layers2 size={16} className="note-trailing" />
      </div>
    </section>
  );
}
