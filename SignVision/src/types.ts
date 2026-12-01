export type Page = "dashboard" | "workspace" | "processing" | "results" | "gallery" | "settings";

export type ColabConnectionState =
  | "not_connected"
  | "connecting"
  | "connected"
  | "model_loading"
  | "ready"
  | "disconnected"
  | "auth_failed"
  | "generation_failed";

export interface ColabStatusResponse {
  state: ColabConnectionState;
  label: string;
  provider: string;
  url_configured: boolean;
  secret_configured: boolean;
  colab_host?: string | null;
  pipeline_loaded: boolean;
  gpu_name?: string | null;
  vram_gb?: number | null;
  model_id?: string | null;
  controlnet_id?: string | null;
  message: string;
  checked_at: string;
}

export interface SignRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  mode: "auto" | "manual";
}

export interface Variation {
  id: string;
  created_at: string;
  mode: "ai" | "demo";
  is_ai_generated: boolean;
  image_url: string;
  prompt_used?: string | null;
  seed?: number | null;
  inference_time_ms?: number | null;
  model_id?: string | null;
  controlnet_id?: string | null;
  material?: string | null;
  lighting?: string | null;
  sign_style?: string | null;
  sign_color?: string | null;
  brand_name?: string | null;
  text_overlay_applied?: boolean;
  region?: SignRegion | null;
  steps?: number | null;
  guidance_scale?: number | null;
  controlnet_scale?: number | null;
  inpaint_strength?: number | null;
}

export interface Project {
  id: string;
  name: string;
  created_at: string;
  status: string;
  mode?: "ai" | "demo" | null;
  is_ai_generated: boolean;
  store_file: string;
  sketch_file: string;
  store_url: string;
  sketch_url: string;
  render_url?: string | null;
  preferred_variation_id?: string | null;
  brand_name: string;
  prompt: string;
  sign_color: string;
  material: string;
  lighting: string;
  font_style: string;
  sign_style: string;
  sign_size: "Compact" | "Standard" | "Large";
  sign_position: "Upper facade" | "Center facade" | "Lower facade";
  sign_region?: SignRegion | null;
  last_error?: string | null;
  variations: Variation[];
}

export interface RenderOptionsPayload {
  prompt: string;
  brand_name: string;
  sign_color: string;
  material: string;
  lighting: string;
  font_style: string;
  sign_style: string;
  sign_size: "Compact" | "Standard" | "Large";
  sign_position: "Upper facade" | "Center facade" | "Lower facade";
  sign_region: SignRegion | null;
  generation_mode: "ai" | "demo";
  num_inference_steps: number;
  guidance_scale: number;
  controlnet_conditioning_scale: number;
  inpaint_strength: number;
  seed: number | null;
  apply_text_overlay: boolean;
}
