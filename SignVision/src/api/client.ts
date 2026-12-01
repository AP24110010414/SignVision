import type { ColabStatusResponse, Project, RenderOptionsPayload, SignRegion } from "../types";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export function imageUrl(path?: string | null): string {
  return path ? `${API_URL}${path}` : "";
}

export function downloadUrl(projectId: string, format: "png" | "jpg", variationId?: string | null): string {
  const params = new URLSearchParams({ format });
  if (variationId) {
    params.set("variation_id", variationId);
  }
  return `${API_URL}/api/projects/${projectId}/download?${params.toString()}`;
}

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string };
    return data.detail || fallback;
  } catch {
    return fallback;
  }
}

export async function fetchColabStatus(): Promise<ColabStatusResponse> {
  const resp = await fetch(`${API_URL}/api/colab/status`);
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not reach local SignVision backend."));
  }
  return (await resp.json()) as ColabStatusResponse;
}

export async function updateColabConfig(
  colabInferenceUrl: string,
  colabSharedSecret?: string,
): Promise<ColabStatusResponse> {
  const resp = await fetch(`${API_URL}/api/colab/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      colab_inference_url: colabInferenceUrl.trim(),
      colab_shared_secret: colabSharedSecret?.trim() || undefined,
    }),
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not update Colab connection settings."));
  }
  return (await resp.json()) as ColabStatusResponse;
}

export async function fetchProjects(): Promise<Project[]> {
  const resp = await fetch(`${API_URL}/api/projects`);
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not load projects."));
  }
  return (await resp.json()) as Project[];
}

export async function fetchProject(projectId: string): Promise<Project> {
  const resp = await fetch(`${API_URL}/api/projects/${projectId}`);
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not open project."));
  }
  return (await resp.json()) as Project;
}

export async function createProject(storefront: File, sketch: File, name: string): Promise<Project> {
  const body = new FormData();
  body.append("storefront", storefront);
  body.append("sketch", sketch);
  body.append("name", name.trim() || "Untitled storefront");
  const resp = await fetch(`${API_URL}/api/projects`, { method: "POST", body });
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not upload project images."));
  }
  return (await resp.json()) as Project;
}

export async function deleteProject(projectId: string): Promise<void> {
  const resp = await fetch(`${API_URL}/api/projects/${projectId}`, { method: "DELETE" });
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not delete project."));
  }
}

export async function suggestRegion(projectId: string): Promise<SignRegion> {
  const resp = await fetch(`${API_URL}/api/projects/${projectId}/suggest-region`);
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not detect signage region."));
  }
  return (await resp.json()) as SignRegion;
}

export async function selectPreferredVariation(projectId: string, variationId: string): Promise<Project> {
  const resp = await fetch(`${API_URL}/api/projects/${projectId}/variations/${variationId}/select`, {
    method: "POST",
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Could not select variation."));
  }
  return (await resp.json()) as Project;
}

export async function renderProject(
  projectId: string,
  payload: RenderOptionsPayload,
  signal?: AbortSignal,
): Promise<Project> {
  const resp = await fetch(`${API_URL}/api/projects/${projectId}/render`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, "Rendering failed."));
  }
  return (await resp.json()) as Project;
}
