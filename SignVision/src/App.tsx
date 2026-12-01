import { useCallback, useEffect, useRef, useState } from "react";
import { animate } from "animejs";
import {
  CircleHelp,
  Cpu,
  Images,
  Layers2,
  Menu,
  Plus,
  X,
} from "lucide-react";
import {
  createProject,
  deleteProject,
  fetchColabStatus,
  fetchProject,
  fetchProjects,
  imageUrl,
  renderProject,
  selectPreferredVariation,
  updateColabConfig,
} from "./api/client";
import { ColabStatusBadge } from "./components/ColabStatusBadge";
import { presetRegion } from "./components/RegionSelector";
import { DashboardPage } from "./pages/DashboardPage";
import { GalleryPage } from "./pages/GalleryPage";
import { ProcessingPage } from "./pages/ProcessingPage";
import { ResultsPage } from "./pages/ResultsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WorkspacePage } from "./pages/WorkspacePage";
import type { ColabStatusResponse, Page, Project, RenderOptionsPayload } from "./types";

const DEFAULT_OPTIONS: RenderOptionsPayload = {
  prompt: "",
  brand_name: "",
  sign_color: "#173c35",
  material: "Matte painted",
  lighting: "Daylight",
  font_style: "Sans-serif",
  sign_style: "Modern architectural",
  sign_size: "Standard",
  sign_position: "Center facade",
  sign_region: presetRegion("Standard", "Center facade"),
  generation_mode: "ai",
  num_inference_steps: 28,
  guidance_scale: 7.5,
  controlnet_conditioning_scale: 0.85,
  inpaint_strength: 0.92,
  seed: null,
  apply_text_overlay: false,
};

function BrandMark() {
  return (
    <div className="brand-mark">
      <Layers2 size={20} strokeWidth={2.2} />
    </div>
  );
}

export function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);
  const [galleryProjectId, setGalleryProjectId] = useState<string | null>(null);
  const [colabStatus, setColabStatus] = useState<ColabStatusResponse | null>(null);
  const [checkingColab, setCheckingColab] = useState(false);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [processingError, setProcessingError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  const [storeFile, setStoreFile] = useState<File | null>(null);
  const [sketchFile, setSketchFile] = useState<File | null>(null);
  const [storePreview, setStorePreview] = useState("");
  const [sketchPreview, setSketchPreview] = useState("");
  const [projectName, setProjectName] = useState("");
  const [options, setOptions] = useState<RenderOptionsPayload>(DEFAULT_OPTIONS);

  const abortRef = useRef<AbortController | null>(null);
  const mainViewRef = useRef<HTMLDivElement>(null);

  const refreshColabStatus = useCallback(async () => {
    setCheckingColab(true);
    try {
      const status = await fetchColabStatus();
      setColabStatus(status);
    } catch {
      setColabStatus(null);
    } finally {
      setCheckingColab(false);
    }
  }, []);

  const loadProjectsList = useCallback(async () => {
    try {
      const list = await fetchProjects();
      setProjects(list);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect to the SignVision backend.");
    }
  }, []);

  useEffect(() => {
    void loadProjectsList();
    void refreshColabStatus();
  }, [loadProjectsList, refreshColabStatus]);

  useEffect(() => {
    return () => {
      if (storePreview.startsWith("blob:")) URL.revokeObjectURL(storePreview);
      if (sketchPreview.startsWith("blob:")) URL.revokeObjectURL(sketchPreview);
    };
  }, [storePreview, sketchPreview]);

  useEffect(() => {
    if (!mainViewRef.current) return;
    const anim = animate(mainViewRef.current, {
      opacity: [0, 1],
      translateY: [6, 0],
      duration: 240,
      ease: "outQuad",
    });
    return () => {
      anim.revert();
    };
  }, [page]);

  const navTo = (destination: Page) => {
    setMobileNav(false);
    setError("");
    setProcessingError("");
    if (destination === "gallery") {
      setGalleryProjectId(null);
    }
    setPage(destination);
  };

  const startNewWorkspace = () => {
    setMobileNav(false);
    setProject(null);
    setStoreFile(null);
    setSketchFile(null);
    if (storePreview.startsWith("blob:")) URL.revokeObjectURL(storePreview);
    if (sketchPreview.startsWith("blob:")) URL.revokeObjectURL(sketchPreview);
    setStorePreview("");
    setSketchPreview("");
    setProjectName("");
    setOptions({
      ...DEFAULT_OPTIONS,
      generation_mode: colabStatus?.state === "ready" ? "ai" : "ai",
    });
    setSelectedVariationId(null);
    setError("");
    setProcessingError("");
    setPage("workspace");
  };

  const handleFileSelected = (type: "store" | "sketch", file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Unsupported image format. Please choose a JPG or PNG image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Each image must be smaller than 10 MB.");
      return;
    }
    setError("");
    const preview = URL.createObjectURL(file);
    if (type === "store") {
      if (storePreview.startsWith("blob:")) URL.revokeObjectURL(storePreview);
      setStoreFile(file);
      setStorePreview(preview);
    } else {
      if (sketchPreview.startsWith("blob:")) URL.revokeObjectURL(sketchPreview);
      setSketchFile(file);
      setSketchPreview(preview);
    }
  };

  const runGeneration = async (targetProject: Project | null) => {
    setError("");
    setProcessingError("");
    setBusy(true);
    setStageIndex(0);
    setPage("processing");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let activeProject = targetProject;
      if (!activeProject || storeFile || sketchFile) {
        if (!storeFile || !sketchFile) {
          throw new Error("Both a storefront photograph and a signage sketch are required.");
        }
        activeProject = await createProject(storeFile, sketchFile, projectName);
        setStoreFile(null);
        setSketchFile(null);
        setProject(activeProject);
        setStorePreview(imageUrl(activeProject.store_url));
        setSketchPreview(imageUrl(activeProject.sketch_url));
      }

      setStageIndex(1);
      await new Promise((r) => setTimeout(r, 250));
      if (controller.signal.aborted) return;

      setStageIndex(2);
      const rendered = await renderProject(activeProject.id, options, controller.signal);
      setStageIndex(3);

      setProject(rendered);
      setSelectedVariationId(
        rendered.preferred_variation_id ??
          rendered.variations?.[rendered.variations.length - 1]?.id ??
          null,
      );
      setProjects((curr) => [rendered, ...curr.filter((item) => item.id !== rendered.id)]);
      setPage("results");
    } catch (reason) {
      if (controller.signal.aborted) {
        setPage(targetProject?.render_url ? "results" : "workspace");
        return;
      }
      const msg = reason instanceof Error ? reason.message : "An unexpected error occurred during generation.";
      setProcessingError(msg);
      if (options.generation_mode === "ai") {
        void refreshColabStatus();
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const cancelGeneration = () => {
    abortRef.current?.abort();
  };

  const openProject = async (item: Project, forcedVariationId?: string) => {
    setMobileNav(false);
    setError("");
    try {
      const loaded = await fetchProject(item.id);
      setProject(loaded);
      setStoreFile(null);
      setSketchFile(null);
      setStorePreview(imageUrl(loaded.store_url));
      setSketchPreview(imageUrl(loaded.sketch_url));
      setProjectName(loaded.name);
      setSelectedVariationId(
        forcedVariationId ??
          loaded.preferred_variation_id ??
          loaded.variations?.[loaded.variations.length - 1]?.id ??
          null,
      );
      setOptions({
        ...DEFAULT_OPTIONS,
        prompt: loaded.prompt ?? "",
        brand_name: loaded.brand_name ?? "",
        sign_color: loaded.sign_color ?? "#173c35",
        material: loaded.material ?? "Matte painted",
        lighting: loaded.lighting ?? "Daylight",
        font_style: loaded.font_style ?? "Sans-serif",
        sign_style: loaded.sign_style ?? "Modern architectural",
        sign_size: loaded.sign_size ?? "Standard",
        sign_position: loaded.sign_position ?? "Center facade",
        sign_region: loaded.sign_region ?? presetRegion(loaded.sign_size ?? "Standard", loaded.sign_position ?? "Center facade"),
      });
      setPage(loaded.render_url ? "results" : "workspace");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this project.");
    }
  };

  const handleDeleteProject = async (item: Project) => {
    try {
      await deleteProject(item.id);
      setProjects((curr) => curr.filter((p) => p.id !== item.id));
      if (project?.id === item.id) {
        setProject(null);
        setPage("dashboard");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete project.");
    }
  };

  const handleMarkPreferred = async (projectId: string, variationId: string) => {
    try {
      const updated = await selectPreferredVariation(projectId, variationId);
      setProjects((curr) => curr.map((p) => (p.id === updated.id ? updated : p)));
      if (project?.id === updated.id) {
        setProject(updated);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not mark preferred variation.");
    }
  };

  const handleSaveColabConfig = async (url: string, secret: string) => {
    const nextStatus = await updateColabConfig(url, secret);
    setColabStatus(nextStatus);
  };

  const breadcrumbLabel =
    page === "dashboard"
      ? "Overview"
      : page === "workspace"
        ? "Workspace"
        : page === "processing"
          ? "Generating Preview"
          : page === "results"
            ? "Project Results"
            : page === "gallery"
              ? "Variations Gallery"
              : "Colab Connection";

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="mobile-menu icon-button"
          aria-label="Toggle navigation"
          onClick={() => setMobileNav(!mobileNav)}
        >
          <Menu size={19} />
        </button>
        <button
          type="button"
          className="brand-lockup"
          onClick={() => navTo("dashboard")}
          aria-label="SignVision dashboard"
        >
          <BrandMark />
          <span>
            sign<span className="brand-light">vision</span>
          </span>
        </button>
        <div className="topbar-right">
          <ColabStatusBadge
            status={colabStatus}
            checking={checkingColab}
            onClick={() => navTo("settings")}
          />
          <span className="workspace-label">STUDIO WORKSPACE</span>
        </div>
      </header>

      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="side-label">NAVIGATION</div>
        <button
          type="button"
          className={`nav-item ${page === "dashboard" ? "nav-active" : ""}`}
          onClick={() => navTo("dashboard")}
        >
          <Layers2 size={17} /> Dashboard
        </button>
        <button
          type="button"
          className={`nav-item ${page === "workspace" || page === "processing" ? "nav-active" : ""}`}
          onClick={startNewWorkspace}
        >
          <Plus size={17} /> New project
        </button>
        <button
          type="button"
          className={`nav-item ${page === "gallery" ? "nav-active" : ""}`}
          onClick={() => navTo("gallery")}
        >
          <Images size={17} /> Variations gallery
        </button>
        <button
          type="button"
          className={`nav-item ${page === "settings" ? "nav-active" : ""}`}
          onClick={() => navTo("settings")}
        >
          <Cpu size={17} /> Colab connection
        </button>

        <div className="side-label recent-label">RECENT PROJECTS</div>
        <div className="recent-nav">
          {projects.slice(0, 6).map((item) => (
            <button
              type="button"
              key={item.id}
              className={`recent-nav-item ${project?.id === item.id && page === "results" ? "recent-nav-active" : ""}`}
              onClick={() => void openProject(item)}
            >
              <span className="recent-dot" />
              {item.name}
            </button>
          ))}
          {projects.length === 0 && <span className="recent-empty">Your projects will appear here</span>}
        </div>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={17} />
            </div>
            <b>Remote GPU Setup</b>
            <p>Connect Google Colab for SD 1.5 + ControlNet Scribble Inpainting.</p>
            <button type="button" onClick={() => navTo("settings")}>
              Open setup guide →
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <div className="page-topline">
          <div className="breadcrumbs">
            <span>SignVision</span>
            <span className="crumb-slash">/</span>
            <b>{breadcrumbLabel}</b>
          </div>
          <div className="save-status">
            <span className="status-dot" /> Local storage active ({projects.length} projects)
          </div>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <CircleHelp size={17} />
            <span>{error}</span>
            <button type="button" aria-label="Dismiss error" onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}

        <div ref={mainViewRef}>
          {page === "dashboard" && (
            <DashboardPage
              projects={projects}
              colabStatus={colabStatus}
              checkingColab={checkingColab}
              onCreateNew={startNewWorkspace}
              onOpenProject={(p) => void openProject(p)}
              onDeleteProject={(p) => void handleDeleteProject(p)}
              onOpenGallery={() => navTo("gallery")}
              onOpenSettings={() => navTo("settings")}
            />
          )}

          {page === "workspace" && (
            <WorkspacePage
              colabStatus={colabStatus}
              storeFile={storeFile}
              sketchFile={sketchFile}
              storePreview={storePreview}
              sketchPreview={sketchPreview}
              projectName={projectName}
              options={options}
              onBack={() => navTo("dashboard")}
              onOpenSettings={() => navTo("settings")}
              onFileSelected={handleFileSelected}
              onProjectNameChange={setProjectName}
              onOptionsChange={setOptions}
              onGenerate={() => void runGeneration(project)}
              onValidationError={(msg) => setError(msg)}
            />
          )}

          {page === "processing" && (
            <ProcessingPage
              stageLabel=""
              stageIndex={stageIndex}
              isAiMode={options.generation_mode === "ai"}
              colabStatus={colabStatus}
              errorMessage={processingError}
              onCancel={cancelGeneration}
              onRetry={() => void runGeneration(project)}
              onBackToWorkspace={() => {
                setProcessingError("");
                setPage(project?.render_url ? "results" : "workspace");
              }}
              onOpenSettings={() => navTo("settings")}
            />
          )}

          {page === "results" && project && (
            <ResultsPage
              project={project}
              selectedVariationId={selectedVariationId}
              options={options}
              busy={busy}
              colabStatus={colabStatus}
              onBack={() => navTo("dashboard")}
              onSelectVariation={(vid) => setSelectedVariationId(vid)}
              onMarkPreferred={(vid) => void handleMarkPreferred(project.id, vid)}
              onOptionsChange={setOptions}
              onRegenerate={() => void runGeneration(project)}
              onOpenGallery={() => {
                setGalleryProjectId(project.id);
                setPage("gallery");
              }}
              onOpenSettings={() => navTo("settings")}
            />
          )}

          {page === "gallery" && (
            <GalleryPage
              projects={projects}
              initialProjectId={galleryProjectId}
              onBack={() => navTo("dashboard")}
              onOpenVariationInResults={(p, vid) => void openProject(p, vid)}
              onMarkPreferred={(pid, vid) => void handleMarkPreferred(pid, vid)}
            />
          )}

          {page === "settings" && (
            <SettingsPage
              status={colabStatus}
              checking={checkingColab}
              onBack={() => navTo("dashboard")}
              onCheckStatus={refreshColabStatus}
              onSaveConfig={handleSaveColabConfig}
            />
          )}
        </div>
      </main>

      <div className="app-footer">
        <span>SignVision Studio · SD 1.5 + ControlNet Scribble Inpainting</span>
        <span>Frontend + Lightweight Local API · Remote Colab GPU</span>
      </div>
    </div>
  );
}

export default App;
