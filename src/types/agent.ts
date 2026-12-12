export interface AgentDocument { name: string; text: string }
export interface AgentArtifact { name: string; content: string }
export interface AgentImage {
  prompt: string;
  dataUrl: string;
  mode: 'new' | 'edit';
  style?: string;
  aspect?: string;
}
export interface AgentStep { tool: string; status: 'completed' | 'failed' }
export interface AgentReport { steps: AgentStep[]; artifacts: AgentArtifact[]; images?: AgentImage[] }

// Shared validation for untrusted responses AND browser storage. No executable artifacts.
export function validArtifact(value: unknown): value is AgentArtifact {
  if (!value || typeof value !== 'object') return false;
  const artifact = value as AgentArtifact;
  return typeof artifact.name === 'string' && /^[a-zA-Z0-9_-]{1,64}\.(txt|md|json|csv)$/.test(artifact.name) &&
    typeof artifact.content === 'string' && artifact.content.length > 0 && artifact.content.length <= 8000;
}
export function validAgentImage(value: unknown): value is AgentImage {
  if (!value || typeof value !== 'object') return false;
  const image = value as AgentImage;
  return typeof image.prompt === 'string' && image.prompt.length > 0 && image.prompt.length <= 1200 &&
    typeof image.dataUrl === 'string' && image.dataUrl.length <= 8_000_000 &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.dataUrl) &&
    (image.mode === 'new' || image.mode === 'edit') &&
    (image.style === undefined || ['auto', 'photo', 'cinematic', 'fantasy', 'anime', 'cartoon3d', 'watercolor', 'oil', 'sketch'].includes(image.style)) &&
    (image.aspect === undefined || ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(image.aspect));
}
export function validAgentReport(value: unknown): value is AgentReport {
  if (!value || typeof value !== 'object') return false;
  const report = value as AgentReport;
  return Array.isArray(report.steps) && report.steps.length <= 5 && report.steps.every((step) =>
    step && typeof step.tool === 'string' && /^[a-z_]{1,40}$/.test(step.tool) && ['completed', 'failed'].includes(step.status)) &&
    Array.isArray(report.artifacts) && report.artifacts.length <= 2 && report.artifacts.every(validArtifact) &&
    (report.images === undefined || (Array.isArray(report.images) && report.images.length <= 1 && report.images.every(validAgentImage)));
}
