# Third-Party Notices

This repository incorporates and adapts skill specifications, pipeline standards, and reference documents from open-source third-party projects:

## blender-skills (v1.3.0)

- **Source:** https://github.com/arjun988/blender-skills
- **License:** MIT License (full license text included at [`src/data/blender/LICENSE`](src/data/blender/LICENSE))
- **Copyright:** Copyright (c) 2026 blender-skills contributors
- **Integration locations:** `src/data/blender/`, `src/utils/blenderSkills.ts`, `src/utils/blenderIntent.ts`, `src/workspace/BlenderSkillsPanel.tsx`, `src/workspace/blenderStrings.ts`
- **Modifications:** Bundled as structured JSON indexes/documents for browser-local browsing, planning, and `bpy` script generation inside Shaheen Workspace; third-party client/assistant brand references inside visitor-facing Markdown guides were replaced with neutral local-execution wording while preserving the original technical workflows and MIT license notice.
