import { useRef, useState, type PointerEvent } from "react";
import { Crosshair, ScanSearch, Sparkles } from "lucide-react";
import type { SignRegion } from "../types";

interface Props {
  imageSrc: string;
  region: SignRegion;
  signSize: "Compact" | "Standard" | "Large";
  signPosition: "Upper facade" | "Center facade" | "Lower facade";
  onChange: (region: SignRegion) => void;
  onAutoDetect?: () => void;
  detecting?: boolean;
}

export function presetRegion(
  signSize: "Compact" | "Standard" | "Large",
  signPosition: "Upper facade" | "Center facade" | "Lower facade",
): SignRegion {
  const scale = { Compact: 0.78, Standard: 1.0, Large: 1.18 }[signSize];
  const width = Math.min(0.86, Number((0.58 * scale).toFixed(4)));
  const height = Math.min(0.3, Number((0.16 * scale).toFixed(4)));
  const centerY = { "Upper facade": 0.24, "Center facade": 0.33, "Lower facade": 0.42 }[signPosition];
  const x = Math.max(0.04, Number((0.5 - width / 2).toFixed(4)));
  const y = Math.max(0.04, Math.min(0.92 - height, Number((centerY - height / 2).toFixed(4))));
  return { x, y, width, height, mode: "auto" };
}

export function RegionSelector({
  imageSrc,
  region,
  signSize,
  signPosition,
  onChange,
  onAutoDetect,
  detecting = false,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [draftBox, setDraftBox] = useState<SignRegion | null>(null);

  const activeBox =
    draftBox ??
    (region.mode === "manual" ? region : presetRegion(signSize, signPosition));

  const toNormalized = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (region.mode !== "manual") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toNormalized(event.clientX, event.clientY);
    setDragStart(point);
    setDraftBox({ x: point.x, y: point.y, width: 0.05, height: 0.04, mode: "manual" });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart || region.mode !== "manual") return;
    const current = toNormalized(event.clientX, event.clientY);
    const x = Math.min(dragStart.x, current.x);
    const y = Math.min(dragStart.y, current.y);
    const width = Math.max(0.08, Math.abs(current.x - dragStart.x));
    const height = Math.max(0.06, Math.abs(current.y - dragStart.y));
    setDraftBox({
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      width: Number(Math.min(1 - x, width).toFixed(4)),
      height: Number(Math.min(1 - y, height).toFixed(4)),
      mode: "manual",
    });
  };

  const handlePointerUp = () => {
    if (draftBox && region.mode === "manual") {
      onChange(draftBox);
    }
    setDragStart(null);
    setDraftBox(null);
  };

  return (
    <div className="region-selector-card">
      <div className="region-toolbar">
        <div className="region-mode-tabs">
          <button
            type="button"
            className={region.mode === "auto" ? "region-tab-active" : ""}
            onClick={() => onChange(presetRegion(signSize, signPosition))}
          >
            <Sparkles size={13} /> Auto preset
          </button>
          <button
            type="button"
            className={region.mode === "manual" ? "region-tab-active" : ""}
            onClick={() => onChange({ ...activeBox, mode: "manual" })}
          >
            <Crosshair size={13} /> Draw region
          </button>
        </div>
        {onAutoDetect && (
          <button
            type="button"
            className="outline-button region-detect-btn"
            disabled={detecting}
            onClick={onAutoDetect}
          >
            <ScanSearch size={13} /> {detecting ? "Detecting..." : "Auto-detect fascia"}
          </button>
        )}
      </div>

      <div
        ref={containerRef}
        className={`region-stage ${region.mode === "manual" ? "region-stage-drawable" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <img src={imageSrc} alt="Storefront signage region selector" draggable={false} />
        <div
          className={`region-box ${region.mode === "manual" ? "region-box-manual" : "region-box-auto"}`}
          style={{
            left: `${activeBox.x * 100}%`,
            top: `${activeBox.y * 100}%`,
            width: `${activeBox.width * 100}%`,
            height: `${activeBox.height * 100}%`,
          }}
        >
          <span className="region-box-label">
            {region.mode === "manual" ? "INPAINT SIGN REGION" : "PRESET SIGN REGION"}
          </span>
        </div>
      </div>

      <div className="region-meta">
        <span>
          {region.mode === "manual"
            ? "Click and drag across the storefront photo to outline where the new sign should be installed."
            : "Only the highlighted fascia box will be modified; surrounding windows, walls, and doors stay untouched."}
        </span>
        <code>
          {Math.round(activeBox.width * 100)}% × {Math.round(activeBox.height * 100)}%
        </code>
      </div>
    </div>
  );
}
