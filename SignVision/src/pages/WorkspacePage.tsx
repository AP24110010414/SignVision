import { useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CloudUpload,
  Cpu,
  Image as ImageIcon,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from "lucide-react";
import { presetRegion, RegionSelector } from "../components/RegionSelector";
import type { ColabStatusResponse, RenderOptionsPayload, SignRegion } from "../types";

interface Props {
  colabStatus: ColabStatusResponse | null;
  storeFile: File | null;
  sketchFile: File | null;
  storePreview: string;
  sketchPreview: string;
  projectName: string;
  options: RenderOptionsPayload;
  onBack: () => void;
  onOpenSettings: () => void;
  onFileSelected: (type: "store" | "sketch", file?: File) => void;
  onProjectNameChange: (val: string) => void;
  onOptionsChange: (next: RenderOptionsPayload) => void;
  onGenerate: () => void;
  onValidationError: (msg: string) => void;
}

const COLOR_SWATCHES: [string, string][] = [
  ["#173c35", "Forest"],
  ["#c8764d", "Terracotta"],
  ["#2f4366", "Navy"],
  ["#e6d9bb", "Sand"],
  ["#292a28", "Charcoal"],
];

export function WorkspacePage({
  colabStatus,
  storeFile,
  sketchFile,
  storePreview,
  sketchPreview,
  projectName,
  options,
  onBack,
  onOpenSettings,
  onFileSelected,
  onProjectNameChange,
  onOptionsChange,
  onGenerate,
  onValidationError,
}: Props) {
  const [dragging, setDragging] = useState<"store" | "sketch" | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleInput = (type: "store" | "sketch") => (e: ChangeEvent<HTMLInputElement>) => {
    onFileSelected(type, e.target.files?.[0]);
    e.target.value = "";
  };

  const handleDrop = (type: "store" | "sketch") => (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(null);
    onFileSelected(type, e.dataTransfer.files[0]);
  };

  const update = <K extends keyof RenderOptionsPayload>(key: K, value: RenderOptionsPayload[K]) => {
    const next = { ...options, [key]: value };
    if ((key === "sign_size" || key === "sign_position") && (!options.sign_region || options.sign_region.mode === "auto")) {
      next.sign_region = presetRegion(
        key === "sign_size" ? (value as RenderOptionsPayload["sign_size"]) : options.sign_size,
        key === "sign_position" ? (value as RenderOptionsPayload["sign_position"]) : options.sign_position,
      );
    }
    onOptionsChange(next);
  };

  const activeRegion: SignRegion =
    options.sign_region ?? presetRegion(options.sign_size, options.sign_position);

  const colabReady = colabStatus?.state === "ready";
  const canSubmit = Boolean((storeFile || storePreview) && (sketchFile || sketchPreview));

  const handleGenerateClick = () => {
    if (!canSubmit) {
      onValidationError("Upload both a storefront photograph and a signage sketch first.");
      return;
    }
    if (options.generation_mode === "ai" && !colabReady) {
      onValidationError(
        "Google Colab GPU is not ready. Connect your Colab runtime in Settings or choose Local Demo Composite to test layout.",
      );
      return;
    }
    onGenerate();
  };

  return (
    <section className="upload-page">
      <div className="page-heading">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={15} /> Back to overview
        </button>
        <span className="eyebrow small-eyebrow">SIGNAGE VISUALIZATION WORKSPACE</span>
        <h1>Configure &amp; generate preview</h1>
        <p>
          Upload your storefront photo and signage sketch, define the signage region, and describe the desired
          material and appearance.
        </p>
      </div>

      {options.generation_mode === "ai" && !colabReady && (
        <div className="colab-warning-banner">
          <AlertTriangle size={16} />
          <span>
            <b>Google Colab GPU is {colabStatus?.label ?? "Not Connected"}.</b> AI diffusion previews require a
            running Colab runtime.
          </span>
          <button type="button" className="outline-button" onClick={onOpenSettings}>
            <Cpu size={13} /> Open Connection Settings
          </button>
        </div>
      )}

      <div className="workspace-grid">
        <div className="upload-main">
          <div className="upload-pair-grid">
            <div className="upload-card">
              <div className="upload-card-heading">
                <span className="upload-number">01</span>
                <span>
                  <b>Storefront photograph</b>
                  <small>Clear exterior photo of the building facade.</small>
                </span>
                <span className="required-pill">REQUIRED</span>
              </div>
              <label
                className={`drop-zone ${dragging === "store" ? "drop-hover" : ""} ${storePreview ? "has-image" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging("store");
                }}
                onDragLeave={() => setDragging(null)}
                onDrop={handleDrop("store")}
              >
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  hidden
                  onChange={handleInput("store")}
                />
                {storePreview ? (
                  <>
                    <img className="upload-preview" src={storePreview} alt="Storefront preview" />
                    <div className="preview-overlay">
                      <span>
                        <Check size={14} /> Photo ready
                      </span>
                      <small>Click to replace</small>
                    </div>
                  </>
                ) : (
                  <div className="drop-content">
                    <div className="drop-icon">
                      <CloudUpload size={20} />
                    </div>
                    <b>Drop storefront photo here</b>
                    <span>
                      or <u>browse files</u>
                    </span>
                    <small>JPG or PNG · up to 10 MB</small>
                  </div>
                )}
              </label>
            </div>

            <div className="upload-card">
              <div className="upload-card-heading">
                <span className="upload-number">02</span>
                <span>
                  <b>Signage sketch</b>
                  <small>Hand-drawn sketch, wireframe, or flat logo concept.</small>
                </span>
                <span className="required-pill">REQUIRED</span>
              </div>
              <label
                className={`drop-zone ${dragging === "sketch" ? "drop-hover" : ""} ${sketchPreview ? "has-image" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging("sketch");
                }}
                onDragLeave={() => setDragging(null)}
                onDrop={handleDrop("sketch")}
              >
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  hidden
                  onChange={handleInput("sketch")}
                />
                {sketchPreview ? (
                  <>
                    <img className="upload-preview" src={sketchPreview} alt="Signage sketch preview" />
                    <div className="preview-overlay">
                      <span>
                        <Check size={14} /> Sketch ready
                      </span>
                      <small>Click to replace</small>
                    </div>
                  </>
                ) : (
                  <div className="drop-content">
                    <div className="drop-icon">
                      <CloudUpload size={20} />
                    </div>
                    <b>Drop signage sketch here</b>
                    <span>
                      or <u>browse files</u>
                    </span>
                    <small>JPG or PNG · up to 10 MB</small>
                  </div>
                )}
              </label>
            </div>
          </div>

          {storePreview && (
            <div className="upload-card">
              <div className="upload-card-heading">
                <span className="upload-number">03</span>
                <span>
                  <b>Target signage region</b>
                  <small>Use a facade preset or draw directly over the signboard zone.</small>
                </span>
              </div>
              <RegionSelector
                imageSrc={storePreview}
                region={activeRegion}
                signSize={options.sign_size}
                signPosition={options.sign_position}
                onChange={(region) => update("sign_region", region)}
              />
            </div>
          )}

          <div className="upload-card prompt-card">
            <div className="upload-card-heading">
              <span className="upload-number">04</span>
              <span>
                <b>Prompt &amp; project identity</b>
                <small>Describe the materials, finish, lighting, and signage look.</small>
              </span>
            </div>
            <div className="form-grid-two">
              <div className="project-name-field">
                <label htmlFor="project-name">
                  PROJECT NAME <span>OPTIONAL</span>
                </label>
                <input
                  id="project-name"
                  placeholder="e.g. Northside Coffee — Fascia Concept"
                  value={projectName}
                  onChange={(e) => onProjectNameChange(e.target.value)}
                />
              </div>
              <div className="project-name-field">
                <label htmlFor="workspace-brand">
                  BRAND NAME <span>OPTIONAL</span>
                </label>
                <input
                  id="workspace-brand"
                  placeholder="e.g. NORTHSIDE ROASTERS"
                  value={options.brand_name}
                  onChange={(e) => update("brand_name", e.target.value)}
                />
              </div>
            </div>
            <div className="project-name-field">
              <label htmlFor="workspace-prompt">
                APPEARANCE PROMPT <span>DESCRIBES SIGNBOARD DETAILS</span>
              </label>
              <textarea
                id="workspace-prompt"
                className="prompt-textarea"
                rows={3}
                placeholder="e.g. Matte forest green architectural fascia board with warm backlit brass lettering, subtle bevel frame, realistic brick mounting shadows"
                value={options.prompt}
                onChange={(e) => update("prompt", e.target.value)}
              />
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={options.apply_text_overlay}
                onChange={(e) => update("apply_text_overlay", e.target.checked)}
              />
              <span>
                Apply crisp brand-name text post-processing inside the sign region (recommended when exact spelling
                is critical, since diffusion models can misspell lettering).
              </span>
            </label>
          </div>
        </div>

        <aside className="customize-panel workspace-sidebar-panel">
          <div className="customize-heading">
            <span className="customize-icon">
              <SlidersHorizontal size={16} />
            </span>
            <span>
              <b>Design &amp; model controls</b>
              <small>Configure style and pipeline settings.</small>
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
              <ImageIcon size={13} /> Demo Mockup
            </button>
          </div>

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

          <label className="field-label" htmlFor="ws-style">
            SIGN STYLE
          </label>
          <div className="select-wrap">
            <select
              id="ws-style"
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

          <label className="field-label" htmlFor="ws-material">
            MATERIAL
          </label>
          <div className="select-wrap">
            <select
              id="ws-material"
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

          <div className="two-col-selects">
            <div>
              <label className="field-label" htmlFor="ws-size">
                PRESET SIZE
              </label>
              <div className="select-wrap">
                <select
                  id="ws-size"
                  value={options.sign_size}
                  onChange={(e) => update("sign_size", e.target.value as RenderOptionsPayload["sign_size"])}
                >
                  <option>Compact</option>
                  <option>Standard</option>
                  <option>Large</option>
                </select>
                <ChevronDown size={15} />
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="ws-pos">
                FACADE POSITION
              </label>
              <div className="select-wrap">
                <select
                  id="ws-pos"
                  value={options.sign_position}
                  onChange={(e) =>
                    update("sign_position", e.target.value as RenderOptionsPayload["sign_position"])
                  }
                >
                  <option>Upper facade</option>
                  <option>Center facade</option>
                  <option>Lower facade</option>
                </select>
                <ChevronDown size={15} />
              </div>
            </div>
          </div>

          <label className="field-label" htmlFor="ws-font">
            LETTERING STYLE
          </label>
          <div className="select-wrap">
            <select
              id="ws-font"
              value={options.font_style}
              onChange={(e) => update("font_style", e.target.value)}
            >
              <option>Sans-serif</option>
              <option>Serif</option>
              <option>Condensed</option>
              <option>Script</option>
            </select>
            <ChevronDown size={15} />
          </div>

          {options.generation_mode === "ai" && (
            <div className="advanced-box">
              <button
                type="button"
                className="advanced-toggle"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                <span>Advanced Diffusion Settings</span>
                <ChevronDown size={14} className={showAdvanced ? "rotate-180" : ""} />
              </button>
              {showAdvanced && (
                <div className="advanced-fields">
                  <label className="range-field">
                    <span>
                      Inference steps <b>{options.num_inference_steps}</b>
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
                      Guidance scale <b>{options.guidance_scale.toFixed(1)}</b>
                    </span>
                    <input
                      type="range"
                      min={3}
                      max={13}
                      step={0.5}
                      value={options.guidance_scale}
                      onChange={(e) => update("guidance_scale", Number(e.target.value))}
                    />
                  </label>
                  <label className="range-field">
                    <span>
                      ControlNet sketch weight <b>{options.controlnet_conditioning_scale.toFixed(2)}</b>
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
                      Inpainting strength <b>{options.inpaint_strength.toFixed(2)}</b>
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
                  <div className="project-name-field">
                    <label htmlFor="ws-seed">
                      SEED <span>OPTIONAL</span>
                    </label>
                    <input
                      id="ws-seed"
                      type="number"
                      placeholder="Random seed"
                      value={options.seed ?? ""}
                      onChange={(e) =>
                        update("seed", e.target.value ? Number(e.target.value) : null)
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="primary-button regenerate-button"
            disabled={!canSubmit}
            onClick={handleGenerateClick}
          >
            <Sparkles size={15} />{" "}
            {options.generation_mode === "ai" ? "Generate AI Preview" : "Generate Demo Mockup"}{" "}
            <ArrowRight size={15} />
          </button>
        </aside>
      </div>
    </section>
  );
}
