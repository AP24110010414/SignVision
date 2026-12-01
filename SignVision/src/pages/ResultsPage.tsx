import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Image as ImageIcon,
  Layers2,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  WandSparkles,
} from "lucide-react";
import { downloadUrl, imageUrl } from "../api/client";
import { ComparisonSlider } from "../components/ComparisonSlider";
import type { ColabStatusResponse, Project, RenderOptionsPayload } from "../types";

interface Props {
  project: Project;
  selectedVariationId: string | null;
  options: RenderOptionsPayload;
  busy: boolean;
  colabStatus: ColabStatusResponse | null;
  onBack: () => void;
  onSelectVariation: (variationId: string) => void;
  onMarkPreferred: (variationId: string) => void;
  onOptionsChange: (next: RenderOptionsPayload) => void;
  onRegenerate: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
}

const COLOR_SWATCHES: [string, string][] = [
  ["#173c35", "Forest"],
  ["#c8764d", "Terracotta"],
  ["#2f4366", "Navy"],
  ["#e6d9bb", "Sand"],
  ["#292a28", "Charcoal"],
];

export function ResultsPage({
  project,
  selectedVariationId,
  options,
  busy,
  colabStatus,
  onBack,
  onSelectVariation,
  onMarkPreferred,
  onOptionsChange,
  onRegenerate,
  onOpenGallery,
  onOpenSettings,
}: Props) {
  const [slider, setSlider] = useState(50);
  const [downloadFormat, setDownloadFormat] = useState<"png" | "jpg">("png");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const variations = project.variations ?? [];
  const activeVariation =
    variations.find((v) => v.id === selectedVariationId) ??
    variations[variations.length - 1] ??
    null;

  const isAi = activeVariation ? activeVariation.is_ai_generated : project.is_ai_generated;
  const isPreferred = Boolean(activeVariation && project.preferred_variation_id === activeVariation.id);

  const update = <K extends keyof RenderOptionsPayload>(key: K, value: RenderOptionsPayload[K]) => {
    onOptionsChange({ ...options, [key]: value });
  };

  return (
    <section className="results-page">
      <div className="results-header">
        <div>
          <button type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={15} /> All projects
          </button>
          <h1>{project.name}</h1>
          <p>
            Storefront concept preview <span>·</span> Created{" "}
            {new Date(project.created_at).toLocaleDateString(undefined, {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="download-controls">
          {activeVariation && (
            <button
              type="button"
              className={`outline-button ${isPreferred ? "preferred-active" : ""}`}
              onClick={() => onMarkPreferred(activeVariation.id)}
            >
              <Star size={14} fill={isPreferred ? "currentColor" : "none"} />
              {isPreferred ? "Preferred" : "Set preferred"}
            </button>
          )}
          <div className="select-wrap">
            <select
              aria-label="Download file format"
              value={downloadFormat}
              onChange={(e) => setDownloadFormat(e.target.value === "jpg" ? "jpg" : "png")}
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
            <ChevronDown size={15} />
          </div>
          <a
            className="primary-button download-button"
            href={downloadUrl(project.id, downloadFormat, activeVariation?.id)}
            download
          >
            <ArrowDownToLine size={16} /> Download {downloadFormat.toUpperCase()}
          </a>
        </div>
      </div>

      <div className={`mode-banner ${isAi ? "ai-banner" : "demo-banner"}`}>
        <span className="mode-icon">
          {isAi ? <Sparkles size={16} /> : <CircleHelp size={16} />}
        </span>
        <span>
          <b>
            {isAi
              ? "AI Diffusion Preview · Stable Diffusion 1.5 + ControlNet Scribble"
              : "Demo Composite · Illustrative Pillow Mockup (Not AI-Generated)"}
          </b>
          <small>
            {isAi
              ? "Generated on remote Google Colab GPU using localized facade inpainting. Review lettering and fine brand print before client delivery."
              : "This local Pillow composite is only for quick placement previewing. Connect Google Colab GPU to generate photorealistic AI previews."}
          </small>
        </span>
        {!isAi && (
          <button type="button" className="banner-link-btn" onClick={onOpenSettings}>
            Connect Colab GPU <ArrowRight size={13} />
          </button>
        )}
      </div>

      <div className="results-layout">
        <div className="results-canvas-column">
          {project.store_url && (activeVariation?.image_url || project.render_url) && (
            <ComparisonSlider
              beforeUrl={imageUrl(project.store_url)}
              afterUrl={imageUrl(activeVariation?.image_url ?? project.render_url)}
              slider={slider}
              onSliderChange={setSlider}
              afterLabel={isAi ? "AI PREVIEW" : "DEMO MOCKUP"}
            />
          )}

          <div className="canvas-caption">
            <span>Drag the comparison handle to inspect original storefront vs. generated signage.</span>
            <span>
              <span className="status-dot" /> {isAi ? "AI rendered" : "Demo composite"}
            </span>
          </div>

          {activeVariation && (
            <div className="metadata-strip">
              <div className="meta-item">
                <span>ENGINE</span>
                <b>{isAi ? "Colab SD 1.5 + ControlNet" : "Local Pillow Demo"}</b>
              </div>
              <div className="meta-item">
                <span>MATERIAL / LIGHTING</span>
                <b>
                  {activeVariation.material || project.material} ·{" "}
                  {activeVariation.lighting || project.lighting}
                </b>
              </div>
              {isAi && (
                <>
                  <div className="meta-item">
                    <span>SEED / STEPS</span>
                    <b>
                      {activeVariation.seed ?? "—"} · {activeVariation.steps ?? "—"} steps
                    </b>
                  </div>
                  <div className="meta-item">
                    <span>INFERENCE TIME</span>
                    <b>
                      {activeVariation.inference_time_ms
                        ? `${(activeVariation.inference_time_ms / 1000).toFixed(1)}s`
                        : "—"}
                    </b>
                  </div>
                </>
              )}
            </div>
          )}

          {variations.length > 0 && (
            <div className="variation-gallery">
              <div className="variation-gallery-heading">
                <span>RENDER VARIATIONS ({variations.length})</span>
                <button type="button" className="text-button" onClick={onOpenGallery}>
                  <Layers2 size={13} /> Open full gallery
                </button>
              </div>
              <div className="variation-gallery-list">
                {[...variations].reverse().map((variation, idx) => {
                  const num = variations.length - idx;
                  const selected = activeVariation?.id === variation.id;
                  const preferred = project.preferred_variation_id === variation.id;
                  return (
                    <button
                      type="button"
                      key={variation.id}
                      className={`variation-card ${selected ? "variation-selected" : ""}`}
                      onClick={() => {
                        onSelectVariation(variation.id);
                        setSlider(50);
                      }}
                    >
                      <img src={imageUrl(variation.image_url)} alt={`Variation ${num}`} />
                      <span>
                        <b>
                          Concept {String(num).padStart(2, "0")} {preferred ? "★" : ""}
                        </b>
                        <small>
                          {new Date(variation.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          · {variation.is_ai_generated ? "AI" : "Demo"}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="source-strip">
            <div className="source-heading">
              <span>PROJECT ASSETS</span>
              <small>Original uploaded inputs</small>
            </div>
            <div className="source-assets">
              {project.store_url && (
                <div className="source-asset">
                  <img src={imageUrl(project.store_url)} alt="Original storefront thumbnail" />
                  <span>
                    <b>Storefront photo</b>
                    <small>{project.store_file}</small>
                  </span>
                </div>
              )}
              {project.sketch_url && (
                <div className="source-asset">
                  <img src={imageUrl(project.sketch_url)} alt="Original signage sketch thumbnail" />
                  <span>
                    <b>Signage sketch</b>
                    <small>{project.sketch_file}</small>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="customize-panel">
          <div className="customize-heading">
            <span className="customize-icon">
              <SlidersHorizontal size={16} />
            </span>
            <span>
              <b>Generate another variation</b>
              <small>Adjust prompt, material, or lighting.</small>
            </span>
          </div>

          <label className="field-label">GENERATION ENGINE</label>
          <div className="segmented-control">
            <button
              type="button"
              className={options.generation_mode === "ai" ? "segment-active" : ""}
              onClick={() => update("generation_mode", "ai")}
            >
              <Sparkles size={13} /> Colab AI
            </button>
            <button
              type="button"
              className={options.generation_mode === "demo" ? "segment-active" : ""}
              onClick={() => update("generation_mode", "demo")}
            >
              <ImageIcon size={13} /> Demo
            </button>
          </div>

          <label className="field-label" htmlFor="res-prompt">
            APPEARANCE PROMPT
          </label>
          <textarea
            id="res-prompt"
            className="prompt-textarea compact-textarea"
            rows={2}
            value={options.prompt}
            onChange={(e) => update("prompt", e.target.value)}
            placeholder="Describe desired material, trim, glow..."
          />

          <label className="field-label" htmlFor="brand-name">
            BRAND NAME <span>OPTIONAL</span>
          </label>
          <input
            className="text-input"
            id="brand-name"
            value={options.brand_name}
            onChange={(e) => update("brand_name", e.target.value)}
            placeholder="Enter exact brand text"
          />

          <label className="checkbox-row compact-checkbox">
            <input
              type="checkbox"
              checked={options.apply_text_overlay}
              onChange={(e) => update("apply_text_overlay", e.target.checked)}
            />
            <span>Crisp brand text post-overlay</span>
          </label>

          <label className="field-label">SIGN COLOR</label>
          <div className="color-options">
            {COLOR_SWATCHES.map(([color, name]) => (
              <button
                type="button"
                key={color}
                title={name}
                aria-label={`${name} sign color`}
                className={`color-swatch ${options.sign_color === color ? "color-selected" : ""}`}
                style={{ backgroundColor: color }}
                onClick={() => update("sign_color", color)}
              />
            ))}
            <label className="custom-color" title="Choose custom color">
              <input
                type="color"
                value={options.sign_color}
                onChange={(e) => update("sign_color", e.target.value)}
              />
              <Plus size={14} />
            </label>
          </div>

          <label className="field-label" htmlFor="material">
            MATERIAL
          </label>
          <div className="select-wrap">
            <select
              id="material"
              value={options.material}
              onChange={(e) => update("material", e.target.value)}
            >
              <option>Matte painted</option>
              <option>Brushed metal</option>
              <option>Natural wood</option>
              <option>Illuminated acrylic</option>
              <option>Neon &amp; glass</option>
              <option>3D raised acrylic</option>
            </select>
            <ChevronDown size={15} />
          </div>

          <label className="field-label" htmlFor="res-style">
            SIGN STYLE
          </label>
          <div className="select-wrap">
            <select
              id="res-style"
              value={options.sign_style}
              onChange={(e) => update("sign_style", e.target.value)}
            >
              <option>Modern architectural</option>
              <option>Minimalist boutique</option>
              <option>Vintage heritage</option>
              <option>Bold commercial retail</option>
              <option>Handcrafted artisan</option>
            </select>
            <ChevronDown size={15} />
          </div>

          <label className="field-label">LIGHTING</label>
          <div className="segmented-control">
            <button
              type="button"
              className={options.lighting === "Daylight" ? "segment-active" : ""}
              onClick={() => update("lighting", "Daylight")}
            >
              <Sun size={14} /> Daylight
            </button>
            <button
              type="button"
              className={options.lighting === "Night" ? "segment-active" : ""}
              onClick={() => update("lighting", "Night")}
            >
              <Moon size={14} /> Night
            </button>
          </div>

          {options.generation_mode === "ai" && (
            <div className="advanced-box">
              <button
                type="button"
                className="advanced-toggle"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                <span>Diffusion Parameters</span>
                <ChevronDown size={14} className={showAdvanced ? "rotate-180" : ""} />
              </button>
              {showAdvanced && (
                <div className="advanced-fields">
                  <label className="range-field">
                    <span>
                      Steps <b>{options.num_inference_steps}</b>
                    </span>
                    <input
                      type="range"
                      min={15}
                      max={45}
                      value={options.num_inference_steps}
                      onChange={(e) => update("num_inference_steps", Number(e.target.value))}
                    />
                  </label>
                  <label className="range-field">
                    <span>
                      ControlNet weight <b>{options.controlnet_conditioning_scale.toFixed(2)}</b>
                    </span>
                    <input
                      type="range"
                      min={0.3}
                      max={1.4}
                      step={0.05}
                      value={options.controlnet_conditioning_scale}
                      onChange={(e) => update("controlnet_conditioning_scale", Number(e.target.value))}
                    />
                  </label>
                  <label className="range-field">
                    <span>
                      Inpaint strength <b>{options.inpaint_strength.toFixed(2)}</b>
                    </span>
                    <input
                      type="range"
                      min={0.45}
                      max={1.0}
                      step={0.02}
                      value={options.inpaint_strength}
                      onChange={(e) => update("inpaint_strength", Number(e.target.value))}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {options.generation_mode === "ai" && colabStatus?.state !== "ready" && (
            <div className="brand-note">
              <CircleHelp size={14} />
              <span>
                Colab status is <b>{colabStatus?.label ?? "Not Connected"}</b>. Connect Colab before
                running AI generation.
              </span>
            </div>
          )}

          <button
            type="button"
            className="primary-button regenerate-button"
            disabled={busy}
            onClick={onRegenerate}
          >
            <WandSparkles size={15} /> Generate variation <ArrowRight size={15} />
          </button>
        </aside>
      </div>
    </section>
  );
}
