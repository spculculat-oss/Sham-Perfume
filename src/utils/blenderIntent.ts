/**
 * Lightweight detector for Blender / 3D production requests (kept tiny so ChatPanel never bundles the skill index).
 */
export function asksAboutBlender(text: string): boolean {
  const q = (text || '').normalize('NFKC').trim();
  if (!q) return false;
  return /\b(?:blender|bpy|blender-mcp|blendermcp|retopolog\w*|geometry\s*nodes|uv\s*unwrap\w*|uv\s*workflow|principled\s*bsdf|lookdev|archviz|kitbash\w*|polycount|lod[0-3]|ucx_|ubx_|unity[- ]export|unreal[- ]export|godot[- ]export|low-?poly\s+3d|psx\s+horror|hard[- ]surface\s+(?:model|prop|asset|weapon)|3d\s+(?:model|asset|scene|character|prop|rig|mesh|shader|render|export))\b|بلندر|بليندر|مجسم(?:ات)?\s*(?:ثلاثي|3d)|موديل(?:ينج|نج)?\s*(?:ثلاثي|3d)|نحت\s*(?:ثلاثي|3d)|ريتو?بول?وجي|توبولوجي|خامات\s*pbr|عقد\s*الهندسة|إكساء\s*ثلاثي|تحريك\s*(?:شخصي[ةه]|ثلاثي)|تصدير\s*(?:لـ?\s*)?(?:unity|unreal|godot|glb|gltf|fbx)|زجاجة\s*عطر\s*(?:ثلاثي[ةه]|3d|بلندر)/iu.test(q);
}
