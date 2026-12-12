import type { ImageAspect, ImageStyleId } from './imageCraft';

export type ImaginationOperation = 'generate' | 'edit' | 'upscale';
export type ImaginationResolution = '1K' | '2K';
export interface ImaginationProject {
  id: string;
  name: string;
  idea: string;
  visualBible: string;
  style: ImageStyleId;
  aspect: ImageAspect;
  resolution: ImaginationResolution;
  transparent: boolean;
  updatedAt: number;
}
export interface ImaginationRequest {
  prompt: string;
  image?: string;
  references?: string[];
  operation: ImaginationOperation;
  style: ImageStyleId;
  aspect: ImageAspect;
  resolution: ImaginationResolution;
  transparent: boolean;
  visualBible?: string;
}

export const IMAGINATION_PROJECT_KEY = 'sham_shaheen_imagination_projects_v1';
export const MAX_IMAGINATION_PROJECTS = 12;
export const MAX_REFERENCE_IMAGES = 4;
export const MAX_REFERENCE_BYTES = 1_500_000;

const styles: readonly ImageStyleId[] = ['auto', 'photo', 'cinematic', 'fantasy', 'anime', 'cartoon3d', 'watercolor', 'oil', 'sketch'];
const aspects: readonly ImageAspect[] = ['1:1', '3:4', '4:3', '9:16', '16:9'];

export function isImaginationProject(value: unknown): value is ImaginationProject {
  if (!value || typeof value !== 'object') return false;
  const item = value as ImaginationProject;
  return typeof item.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(item.id) &&
    typeof item.name === 'string' && item.name.length > 0 && item.name.length <= 80 &&
    typeof item.idea === 'string' && item.idea.length > 0 && item.idea.length <= 1800 &&
    typeof item.visualBible === 'string' && item.visualBible.length <= 1800 &&
    styles.includes(item.style) && aspects.includes(item.aspect) &&
    (item.resolution === '1K' || item.resolution === '2K') &&
    typeof item.transparent === 'boolean' && Number.isFinite(item.updatedAt);
}

/** Turns the user's idea and their visual bible into a stable direction, without overwriting their choices. */
export function composeImaginationPrompt(input: {
  idea: string;
  visualBible?: string;
  style?: ImageStyleId;
  aspect?: ImageAspect;
  operation?: ImaginationOperation;
}): string {
  const idea = input.idea.trim().slice(0, 1800);
  const bible = input.visualBible?.trim().slice(0, 1800);
  const rows = [
    'SHAHEEN IMAGINATION STUDIO — VISUAL CREATION BRIEF',
    'Create a finished, visually rich image from the idea below. The idea is the source of truth; do not replace its subject, count, identity, setting, or requested details.',
    `USER IDEA: «${idea}»`,
  ];
  if (bible) rows.push(
    'PROJECT VISUAL BIBLE — continuity rules for every image in this project:',
    bible,
    'Keep the same named characters, facial traits, clothing identifiers, object designs, world details, palette, and art direction wherever they apply. Do not randomly redesign recurring elements.',
  );
  if (input.style && input.style !== 'auto') rows.push(`ART DIRECTION: ${input.style}. Keep this visual language consistent.`);
  if (input.aspect) rows.push(`FRAME: ${input.aspect}. Compose deliberately for this frame; do not crop away the subject.`);
  rows.push(
    input.operation === 'edit' ? 'EDIT MODE: Change only what the user asks for in the attached base image. Preserve all unrelated objects, identity, face, pose, clothing, camera, layout, color palette and visual style. Keep the original image recognizable.' : 'IMAGINATION METHOD: infer only the details the user left open. Give the scene a clear focal subject, believable spatial depth, a readable foreground/midground/background, intentional camera distance and angle, coherent lighting, purposeful color design, and tactile material detail.',
    'COMPOSITION: one strong visual idea, deliberate hierarchy, no accidental clutter, no duplicate limbs or objects, no unrelated text.',
    'CONTINUITY: when reference images are attached, treat them as visual facts for identity, proportions, product shape, palette, and style. Use them as references rather than copying their layout unless requested.',
    'QUALITY: polished, coherent, high-detail image appropriate to the stated use. Render only requested text, exactly as supplied. No captions, signatures, watermarks, fake logos, or provider marks.',
  );
  return rows.join('\n');
}

export function loadImaginationProjects(storage?: Pick<Storage, 'getItem'>): ImaginationProject[] {
  try {
    const raw = (storage || (typeof localStorage !== 'undefined' ? localStorage : undefined))?.getItem(IMAGINATION_PROJECT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isImaginationProject).slice(0, MAX_IMAGINATION_PROJECTS) : [];
  } catch { return []; }
}

export function saveImaginationProject(project: ImaginationProject, storage?: Pick<Storage, 'setItem' | 'getItem'>): ImaginationProject[] {
  const target = storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!target || !isImaginationProject(project)) return [];
  const next = [project, ...loadImaginationProjects(target).filter((item) => item.id !== project.id)]
    .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_IMAGINATION_PROJECTS);
  try { target.setItem(IMAGINATION_PROJECT_KEY, JSON.stringify(next)); return next; } catch { return []; }
}

export interface ImaginationMaskSurface {
  baseImage: string;
  width: number;
  height: number;
}

/** Make a fully opaque PNG no larger than 2K so a binary mask can match its pixels exactly. */
export function createImaginationMaskSurface(dataUrl: string, maxDimension = 2048): Promise<ImaginationMaskSurface> {
  if (!/^data:image\\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    return Promise.reject(new Error('INVALID_BASE_IMAGE'));
  }
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight || !Number.isFinite(maxDimension) || maxDimension < 256) {
        reject(new Error('INVALID_IMAGE_DIMENSIONS'));
        return;
      }
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('CANVAS_UNAVAILABLE')); return; }
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      resolve({ baseImage: canvas.toDataURL('image/png'), width, height });
    };
    image.src = dataUrl;
  });
}

/** Export translucent on-screen strokes as a true binary mask: black=keep, white=edit. */
export function exportImaginationBinaryMask(paintCanvas: HTMLCanvasElement): string | undefined {
  const source = paintCanvas.getContext('2d');
  if (!source || paintCanvas.width < 1 || paintCanvas.height < 1) return undefined;
  const pixels = source.getImageData(0, 0, paintCanvas.width, paintCanvas.height).data;
  const output = document.createElement('canvas');
  output.width = paintCanvas.width;
  output.height = paintCanvas.height;
  const context = output.getContext('2d');
  if (!context) return undefined;
  const binary = context.createImageData(output.width, output.height);
  let painted = false;
  for (let i = 0; i < pixels.length; i += 4) {
    const editable = pixels[i + 3] >= 96;
    const value = editable ? 255 : 0;
    binary.data[i] = value;
    binary.data[i + 1] = value;
    binary.data[i + 2] = value;
    binary.data[i + 3] = 255;
    if (editable) painted = true;
  }
  if (!painted) return undefined;
  context.putImageData(binary, 0, 0);
  return output.toDataURL('image/png');
}

export function readImageFile(file: File): Promise<string> {
  if (!/^image\/(?:png|jpeg|webp)$/.test(file.type) || file.size <= 0 || file.size > MAX_REFERENCE_BYTES) {
    return Promise.reject(new Error('INVALID_REFERENCE_IMAGE'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('IMAGE_READ_FAILED'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(result)) reject(new Error('INVALID_REFERENCE_IMAGE'));
      else resolve(result);
    };
    reader.readAsDataURL(file);
  });
}

export function downloadGeneratedImage(dataUrl: string, filename = 'shaheen-imagination.png'): void {
  if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl)) throw new Error('INVALID_IMAGE');
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) throw new Error('INVALID_IMAGE');
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 80);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
