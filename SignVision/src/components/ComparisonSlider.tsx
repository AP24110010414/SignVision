import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

interface Props {
  beforeUrl: string;
  afterUrl: string;
  slider: number;
  onSliderChange: (value: number) => void;
  afterLabel?: string;
}

export function ComparisonSlider({
  beforeUrl,
  afterUrl,
  slider,
  onSliderChange,
  afterLabel = "PREVIEW",
}: Props) {
  return (
    <div>
      <div className="canvas-toolbar">
        <span>
          <span className="canvas-live" /> PREVIEW CANVAS
        </span>
        <span>
          <button type="button" className="canvas-action" onClick={() => onSliderChange(50)}>
            <RotateCcw size={14} /> Reset split
          </button>
          <span className="toolbar-divider" /> {slider}%
        </span>
      </div>
      <div className="comparison-frame">
        <img className="comparison-image" src={beforeUrl} alt="Original storefront" />
        <div className="comparison-after" style={{ clipPath: `inset(0 0 0 ${slider}%)` }}>
          <img className="comparison-image" src={afterUrl} alt="Generated storefront preview" />
        </div>
        <div className="comparison-divider" style={{ left: `${slider}%` }}>
          <span className="comparison-handle">
            <ArrowLeft size={12} />
            <ArrowRight size={12} />
          </span>
        </div>
        <input
          className="comparison-range"
          aria-label="Compare original storefront and generated preview"
          type="range"
          min="0"
          max="100"
          value={slider}
          onChange={(e) => onSliderChange(Number(e.target.value))}
        />
        <span className="compare-label compare-before">ORIGINAL</span>
        <span className="compare-label compare-after-label">{afterLabel}</span>
      </div>
    </div>
  );
}
