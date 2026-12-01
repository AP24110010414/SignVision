import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  Cpu,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import type { ColabStatusResponse } from "../types";

interface Props {
  status: ColabStatusResponse | null;
  checking: boolean;
  onBack: () => void;
  onCheckStatus: () => Promise<void>;
  onSaveConfig: (url: string, secret: string) => Promise<void>;
}

export function SettingsPage({
  status,
  checking,
  onBack,
  onCheckStatus,
  onSaveConfig,
}: Props) {
  const [urlInput, setUrlInput] = useState("");
  const [secretInput, setSecretInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) {
      setSaveError("Paste the https://....trycloudflare.com URL from Step 5 of the Colab notebook.");
      return;
    }
    setSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      await onSaveConfig(urlInput.trim(), secretInput.trim());
      setSecretInput(""); // Immediately clear secret from browser memory/input
      setSaveMessage("Saved to backend/.env and tested connection.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save configuration.");
    } finally {
      setSaving(false);
    }
  };

  const state = checking ? "connecting" : status?.state ?? "not_connected";
  const isReady = state === "ready";

  return (
    <section className="settings-page">
      <div className="page-heading">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={15} /> Back to overview
        </button>
        <span className="eyebrow small-eyebrow">REMOTE GPU INFRASTRUCTURE</span>
        <h1>Google Colab Connection</h1>
        <p>
          Manage your remote Stable Diffusion 1.5 + ControlNet GPU inference server. Secrets stay strictly inside
          your local <code>backend/.env</code> file and are never displayed in the browser.
        </p>
      </div>

      <div className="settings-grid">
        <div className="settings-card">
          <div className="settings-card-header">
            <div className={`settings-status-icon ${isReady ? "icon-ready" : "icon-warn"}`}>
              {checking ? (
                <LoaderCircle size={20} className="spin" />
              ) : isReady ? (
                <CheckCircle2 size={20} />
              ) : state === "auth_failed" ? (
                <KeyRound size={20} />
              ) : state === "generation_failed" ? (
                <AlertTriangle size={20} />
              ) : (
                <CloudOff size={20} />
              )}
            </div>
            <div>
              <span className="eyebrow small-eyebrow">LIVE CONNECTION STATUS</span>
              <h2>{checking ? "Connecting..." : status?.label ?? "Not Connected"}</h2>
            </div>
            <button
              type="button"
              className="primary-button"
              disabled={checking}
              onClick={() => void onCheckStatus()}
            >
              <RefreshCw size={14} className={checking ? "spin" : ""} /> Check Health
            </button>
          </div>

          <p className="settings-status-msg">
            {status?.message ??
              "Click Check Health after starting signvision_colab_inference.ipynb in Google Colab."}
          </p>

          <div className="config-facts-grid">
            <div className="fact-item">
              <span>AI PROVIDER</span>
              <b>{status?.provider ?? "colab"}</b>
            </div>
            <div className="fact-item">
              <span>ENDPOINT HOST</span>
              <b>{status?.colab_host || "Not configured"}</b>
            </div>
            <div className="fact-item">
              <span>SHARED SECRET</span>
              <b>{status?.secret_configured ? "Configured (hidden)" : "Missing"}</b>
            </div>
            <div className="fact-item">
              <span>COLAB GPU</span>
              <b>
                {status?.gpu_name
                  ? `${status.gpu_name}${status.vram_gb ? ` (${status.vram_gb} GB)` : ""}`
                  : "Unavailable"}
              </b>
            </div>
            <div className="fact-item">
              <span>INPAINTING MODEL</span>
              <b>{status?.model_id || "stable-diffusion-v1-5/stable-diffusion-inpainting"}</b>
            </div>
            <div className="fact-item">
              <span>CONTROLNET MODEL</span>
              <b>{status?.controlnet_id || "lllyasviel/control_v11p_sd15_scribble"}</b>
            </div>
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card-title">
            <ShieldCheck size={17} />
            <div>
              <b>Connect or Reconnect Colab Endpoint</b>
              <small>Writes directly to local backend/.env (secret is write-only)</small>
            </div>
          </div>

          <form className="connect-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="project-name-field">
              <label htmlFor="colab-url">COLAB TUNNEL URL (COLAB_INFERENCE_URL)</label>
              <input
                id="colab-url"
                type="url"
                placeholder="https://example-words.trycloudflare.com"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
            </div>

            <div className="project-name-field">
              <label htmlFor="colab-secret">
                SHARED AUTHENTICATION TOKEN (COLAB_SHARED_SECRET) <span>WRITE-ONLY</span>
              </label>
              <input
                id="colab-secret"
                type="password"
                autoComplete="off"
                placeholder={
                  status?.secret_configured
                    ? "Leave blank to keep existing secret, or paste new token"
                    : "Paste token printed in Step 5 of Colab notebook"
                }
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
              />
            </div>

            {saveError && <div className="inline-error">{saveError}</div>}
            {saveMessage && <div className="inline-success">{saveMessage}</div>}

            <button type="submit" className="primary-button" disabled={saving}>
              <Cpu size={14} /> {saving ? "Saving & Testing..." : "Save to backend/.env & Connect"}
            </button>
          </form>

          <div className="env-tip">
            <Terminal size={14} />
            <span>
              Prefer editing files directly? Open <code>backend/.env</code>, paste{" "}
              <code>COLAB_INFERENCE_URL</code> and <code>COLAB_SHARED_SECRET</code>, then click{" "}
              <b>Check Health</b>.
            </span>
          </div>
        </div>
      </div>

      <div className="instructions-grid">
        <div className="settings-card">
          <h3>How to Start Google Colab GPU Server</h3>
          <ol className="guide-steps">
            <li>
              Open <code>signvision_colab_inference.ipynb</code> in Google Colab.
            </li>
            <li>
              Click <b>Runtime → Change runtime type</b> and choose <b>T4 GPU</b>.
            </li>
            <li>
              Click <b>Runtime → Run all</b> and wait 2–4 minutes for Stable Diffusion 1.5 &amp; ControlNet
              Scribble to download and load.
            </li>
            <li>
              Scroll to <b>Step 5</b> and copy the printed <code>COLAB_INFERENCE_URL</code> and{" "}
              <code>COLAB_SHARED_SECRET</code>.
            </li>
            <li>Paste them above (or into <code>backend/.env</code>) and verify status shows <b>Ready for Generation</b>.</li>
          </ol>
        </div>

        <div className="settings-card">
          <h3>How to Reconnect After Colab Disconnects</h3>
          <ol className="guide-steps">
            <li>Reopen <code>signvision_colab_inference.ipynb</code> in Google Colab.</li>
            <li>Select an available GPU (preferably <b>T4</b>).</li>
            <li>
              Click <b>Runtime → Run all</b>.
            </li>
            <li>Wait for the models and Cloudflare tunnel to finish starting.</li>
            <li>Copy the new temporary <code>trycloudflare.com</code> URL and token above (both change on every session).</li>
            <li>
              Click <b>Save &amp; Connect</b> or <b>Check Health</b>. Your saved projects and previous renders
              remain safely stored locally even while disconnected.
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
