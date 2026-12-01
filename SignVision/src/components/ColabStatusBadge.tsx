import { AlertTriangle, CheckCircle2, CloudOff, KeyRound, LoaderCircle, Wifi } from "lucide-react";
import type { ColabStatusResponse } from "../types";

interface Props {
  status: ColabStatusResponse | null;
  checking: boolean;
  onClick?: () => void;
}

export function ColabStatusBadge({ status, checking, onClick }: Props) {
  const state = checking ? "connecting" : status?.state ?? "not_connected";
  const label = checking ? "Connecting" : status?.label ?? "Not Connected";

  const toneClass =
    state === "ready"
      ? "colab-pill-ready"
      : state === "connected" || state === "model_loading" || state === "connecting"
        ? "colab-pill-loading"
        : state === "auth_failed" || state === "generation_failed"
          ? "colab-pill-error"
          : "colab-pill-idle";

  const icon =
    state === "ready" ? (
      <CheckCircle2 size={13} />
    ) : state === "connecting" || state === "model_loading" ? (
      <LoaderCircle size={13} className="spin" />
    ) : state === "connected" ? (
      <Wifi size={13} />
    ) : state === "auth_failed" ? (
      <KeyRound size={13} />
    ) : state === "generation_failed" ? (
      <AlertTriangle size={13} />
    ) : (
      <CloudOff size={13} />
    );

  return (
    <button
      type="button"
      className={`colab-pill ${toneClass}`}
      onClick={onClick}
      title={status?.message || "Click to manage Google Colab GPU connection"}
    >
      {icon}
      <span>Colab: {label}</span>
    </button>
  );
}
