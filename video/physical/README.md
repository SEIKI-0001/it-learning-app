# Physical educational assets

Blender Python models and PBR materials in meters, with sourced dimensions in `library/spec.json`. The `.blend` collection `Pico | sourced educational asset` and `pico.glb` are reusable independently of this episode. Original model, no reference-film meshes or footage copied.

Requirements: Blender 5.x, Node 22, ffmpeg/ffprobe, existing `video/shorts` npm dependencies and localhost VOICEVOX Engine (speaker 2). Run from repository root:

```
npm ci --prefix video/shorts
node video/physical/run.mjs
```

Set `BLENDER_BIN` for other installations. `fetch-assets.mjs` downloads only the manifest-pinned CC0 environment (about 18 MB), verifies its SHA256, and refuses unreviewed external licenses. No paid APIs, upload, scheduler or production database calls. The 12 s / 24 fps 3D camera and exploded-view study is rendered at native 1080×1920 with EEVEE; six static views, including an explicitly labeled shield cutaway, use Cycles. Remotion composes measured VOICEVOX audio, captions, BGM and the footage into a 45–90 s pilot.

`node video/physical/run.mjs --compose-only` reuses rendered images and audio. It fails on missing inputs. A changed episode must be prepared again; verification rejects a stale script hash.

Outputs under ignored `out/`: MP4, VTT, editable packed `.blend`, GLB, source/measurement report, representative frames and quality report. `review_required` is intentional: the automatic checks do not certify engineering fidelity or educational effectiveness. Do not pass this pilot to the live uploader until its model, material, composition, motion and teaching review is recorded.

## Reuse and provenance

- `assets/manifest.json`: asset author/source/license/SHA; binary downloads excluded from Git.
- `library/materials.py`: steel, gold, solder, PCB soldermask, FR4, resin, ceramic, optical glass. Glass is available for other models and is not incorrectly fitted to this board.
- `library/geometry.py`: beveled envelopes, cylindrical drills, annular pads, silkscreen.
- `library/spec.json`: sourced board dimensions, explicit estimated parts. Component interiors/routing are not fabricated.
- Asset export uses the assembled state, not the exploded animation pose. Bring it into Blender/Three.js/R3F at its meter scale.

## Review procedure

Read `docs/video-automation/PHYSICAL-3D.md`. Render representative frames before motion; reject unreadable silhouettes/materials/cropping even if encoding passes. Compare with the manufacturer drawing. Inspect start/middle/end of each shot and listen to narration before approving publishing. Never mark a generic schematic as a physical field or electron trajectory.
