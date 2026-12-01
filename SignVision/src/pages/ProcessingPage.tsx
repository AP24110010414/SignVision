import { useEffect, useRef, useState } from "react";
import { animate } from "animejs";
import { AlertCircle, ArrowLeft, Check, Cpu, LoaderCircle, RefreshCw, WandSparkles, XCircle } from "lucide-react";
import type { ColabStatusResponse } from "../types";

interface Props {
  stageLabel: string;
  stageIndex: number;
  isAiMode: boolean;
  colabStatus: ColabStatusResponse | null;
  errorMessage: string;
  onCancel: () => void;
  onRetry: () => void;
  onBackToWorkspace: () => void;
  onOpenSettings: () => void;
}

const AI_STAGES = [
  "Validating & uploading images to local backend",
  "Aligning sketch into ControlNet scribble & inpainting mask",
  "Running Stable Diffusion 1.5 + ControlNet on Colab GPU",
  "Compositing sign cleanly onto original storefront",
];

const DEMO_STAGES = [
  "Validating storefront & sketch uploads",
  "Rendering illustrative Pillow composite",
];

export function ProcessingPage({
  stageIndex,
  isAiMode,
  colabStatus,
  errorMessage,
  onCancel,
  onRetry,
  onBackToWorkspace,
  onOpenSettings,
}: Props) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const orbitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errorMessage) return;
    setElapsedSeconds(0);
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [errorMessage]);

  useEffect(() => {
    if (!orbitRef.current || errorMessage) return;
    const anim = animate(orbitRef.current, {
      scale: [0.96, 1.04],
      duration: 1400,
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });
    return () => {
      anim.revert();
    };
  }, [errorMessage]);

  const stages = isAiMode ? AI_STAGES : DEMO_STAGES;
  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  if (errorMessage) {
    return (
      <section className="processing-page">
        <div className="processing-error-card">
          <div className="error-icon-wrap">
            <AlertCircle size={28} />
          </div>
          <span className="eyebrow small-eyebrow">GENERATION INTERRUPTED</span>
          <h2>Could not complete storefront preview</h2>
          <p className="error-detail">{errorMessage}</p>
          <div className="error-actions">
            <button type="button" className="primary-button" onClick={onRetry}>
              <RefreshCw size={14} /> Retry generation
            </button>
            <button type="button" className="outline-button" onClick={onOpenSettings}>
              <Cpu size={14} /> Check Colab Connection
            </button>
            <button type="button" className="outline-button" onClick={onBackToWorkspace}>
              <ArrowLeft size={14} /> Back to workspace
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="processing-page">
      <div ref={orbitRef} className="processing-orbit">
        <div className="orbit-ring" />
        <div className="orbit-core">
          <WandSparkles size={30} />
        </div>
        <span className="orbit-spark spark-one">✦</span>
        <span className="orbit-spark spark-two">✧</span>
      </div>

      <span className="eyebrow small-eyebrow">
        {isAiMode ? "REMOTE COLAB GPU DIFFUSION" : "LOCAL DEMO COMPOSITE"}
      </span>
      <h1>
        Bringing your vision
        <br />
        to the <em>storefront.</em>
      </h1>
      <p>
        {isAiMode
          ? `Running Stable Diffusion 1.5 + ControlNet Scribble Inpainting (${mins}:${secs} elapsed).`
          : `Creating illustrative demo composite (${mins}:${secs} elapsed).`}
      </p>

      {isAiMode && (
        <div className="processing-colab-pill">
          <Cpu size={13} />
          <span>
            Colab Status: <b>{colabStatus?.label ?? "Checking"}</b>
            {colabStatus?.gpu_name ? ` · ${colabStatus.gpu_name}` : ""}
          </span>
        </div>
      )}

      <div className="processing-list">
        {stages.map((label, idx) => {
          const isDone = idx < stageIndex;
          const isCurrent = idx === stageIndex;
          return (
            <div
              key={label}
              className={`processing-step ${isDone ? "step-done" : ""} ${isCurrent ? "step-current" : ""}`}
            >
              <span className="step-indicator">
                {isDone ? (
                  <Check size={13} />
                ) : isCurrent ? (
                  <LoaderCircle size={15} className="spin" />
                ) : (
                  <span />
                )}
              </span>
              <span>{label}</span>
              {isCurrent && <span className="step-live">ACTIVE</span>}
            </div>
          );
        })}
      </div>

      <button type="button" className="outline-button cancel-gen-btn" onClick={onCancel}>
        <XCircle size={14} /> Cancel waiting
      </button>
      <span className="processing-note">
        Pixels outside your selected signage region remain untouched from the original photograph.
      </span>
    </section>
  );
}
