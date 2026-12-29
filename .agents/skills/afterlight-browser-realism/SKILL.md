---
name: afterlight-browser-realism
description: Improve realism in playable browser games with reference-based art direction, baked indirect light, dynamic shadows, PBR materials, reflections, motion and audio. Use for Three.js or WebGL scenes, lighting and camera defects, visual regression checks, or requests to apply the Afterlight approach to Sahyadri 1661.
---

# Afterlight browser realism

Start with the place the player can reach and the action they need to read. Choose a small playable route with an approach, a close inspection, a turn and a return trip. Preserve controls and game rules while comparing renders. In Sahyadri, read [the route and implementation notes](references/sahyadri.md).

## Establish the visual target

1. Study a few relevant photographs or supplied references. Pick a known dimension for scale. Mark the sun direction, shadow softness, material transitions and the brightest and darkest legible details. Use original geometry and properly licensed assets.
2. Run the game early. Save a repeatable camera pose, field of view, viewport, internal pixel size, quality level, seed, simulation tick and exposure. Capture the view in both directions and while moving. Label any concept art separately.
3. Identify the most visible mismatch. State a physical hypothesis and what should change on screen. For example, a shaded face near a sunlit track should pick up warm light from below while the direct shadow edge stays put. Change one cause and return to the saved view.

## Assign each effect to the right place

| Situation | Implementation | Evidence |
| --- | --- | --- |
| Fixed sun and static surfaces | Bake diffuse interreflection offline into linear lightmaps. Retain separate direct, sky and bounce terms. For custom transport, sample surface paths with albedo, angle and visibility. Begin with a low-resolution convergence test. | Switch bounce on and off at fixed exposure. Shade should pick up nearby color without moving the sun patch or brightening every surface uniformly. |
| Characters, props and moving cover | Interpolate irradiance probes near moving objects. Reject samples across solid barriers. Keep moving shadows dynamic and reuse static shadow data where valid. | Walk from open sky into cover. Watch for floating feet, shadow lag, probe seams and light leaks. |
| Glossy and wet materials | Keep base color free of directional highlights. Set normal, roughness, metalness and wear by physical cause. Sample reflection probes for broad gloss. Reserve mirrored camera passes for prominent flat water where the budget permits. | Strafe and look down. Highlights track the view, wet edges sharpen and dry grit breaks up reflections. Verify mirrored visibility and clipping separately. |
| Moving local light | When relevant, estimate a single bounce from visible lit patches, with occlusion and a bounded update region. Tune volumetric scattering against visible surface detail. | Aim across an opening and then at an opaque partition. Check for light through the wall or haze that hides the surface. |
| Fine clutter and repeated textures | Anchor erosion, dampness, debris and damage to drainage, contact, use or breakage. Instance small pieces and cull by projected size. Budget which pieces cast shadows. | Inspect at foot level, at combat distance and from the reverse direction. Look for repeating stains and abrupt disappearances. |

Share the scene description between baking and runtime. Version cached data against static geometry, material reflectance, sun direction, sky and bake settings. Rebuild affected data after changes. For a moving sun or destructible environment, revisit which terms can stay fixed before investing in a bake.

Keep lighting calculations linear. Decode color maps as sRGB where appropriate and use raw data for normals and roughness. Tone-map once for the target display. Distinguish a high-range intermediate buffer from verified HDR display output. Lock exposure for comparisons and restore the intended adaptation for play.

## Check movement and sound

Derive cadence from grounded travel after collisions. Synchronize audible footfalls, surface effects and subtle camera movement. Stop against a wall, change footing, and stop after running. Listen for environmental cues through openings and check the mix during the busiest action. Preserve camera shake and audio accessibility settings.

## Reproduce and measure

- Record a reported defect with position, travel direction and view direction. When reflections fragment, check coplanar surfaces and depth precision before retuning lighting. When a whole view blinks, inspect culling, fog distance, cached scenery, exposure and level-of-detail transitions.
- Freeze the clock, random effects, grain and resolution. Capture the two sides of a suspect boundary with a tiny equal camera step. Repeat facing back. Capture a same-size step nearby as a control. Inspect both pairs and keep the case as a regression test.
- Optional measurement with Python and Pillow: run `python3 scripts/frame_delta.py left.png right.png --crop X Y WIDTH HEIGHT` from this skill directory. Supply numeric pixel coordinates. Compare the affected area against a control pair. Only set `--max-mean` after establishing a repeatable baseline. A difference score cannot judge realism.
- Measure normal gameplay separately from fixed-clock captures. Report render path, actual internal dimensions, population, device, duration and frame timing. Measure traversal and heavy action. Test the lower-cost path too. Keep gameplay cues readable as rendering cost drops.
- Deliver the playable route, matched evidence, remaining defects and test limits. Describe which effects were implemented, approximated or deferred. Label recordings with their capture method.

Adapted from [Thomas Ricouard’s Afterlight case study](https://developers.openai.com/blog/building-afterlight-with-astra). This is an independent workflow for original games. The article’s scene, sample counts and hardware are specific to that project.
