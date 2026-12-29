# Sahyadri 1661 review route

Paths below start at the repository root. Recheck the current branch before relying on the baseline. Coordinates refer to gameplay space. The Three.js world uses negative Z for forward travel.

| Stop | What to check | Where to look |
| --- | --- | --- |
| Western cairn | Turn away from the dawn sun, then back. Preserve the officer’s dark hair, shield profile, cloth folds and incoming-strike marker against a dense column. | game/src/main.ts, light.ts, lens.ts, crowd.ts |
| Riverbed at x −5, z 44 | Follow a stone from dry earth to the waterline. Strafe at eye height, inspect at a grazing angle and return. A rock should occlude its reflection at the right edge. Look for depth flicker and wetness that extends uphill. | game/src/stream.ts, world.ts, banks.ts, footfall.ts |
| Fallen trees at x 6, z 84 | Walk into shade, stop against an obstacle and pivot. Compare face and fabric fill, ground contact, fog and footsteps. | game/src/valley.ts, world.ts, audio.ts, footfall.ts |
| Boulder ledge at x −5, z 124 and captain at z 165 | Reverse the approach. Check scenery density, silhouettes, crowd transitions, parry timing and shadows as reinforcements arrive. | game/src/missions.ts, crowd.ts, quality.ts, cache.ts |

At the browser release, stream.ts samples a sky texture with a view-dependent reflection vector. Nearby geometry reflections would need additional work. The ground shader projects canopy cover. A projected darkening pattern alone does not demonstrate indirect light. Lens uses a half-float intermediate on supported paths. Verify actual output separately.

A useful first experiment is to bake a small area around the riverbed with a fixed dawn sun. Test separate indirect irradiance on the bank and interpolated fill on the moving officer. Validate probe placement around the rocks and compare against the same camera with the extra contribution disabled. Measure bake time, payload and frame cost before extending it along the pass.

## Checks

From game/ with dependencies available, run the checks relevant to the change.

```sh
npm test
npm run replay
npm run offline
python3 scripts/browser_checks.py --mode cpu --measure
python3 scripts/browser_checks.py --mode cpu --touch
python3 scripts/browser_checks.py --mode low --software
```

The Python checks need Playwright and Chromium. They cover controls and a short battle. To inspect later landmarks, capture the campaign route separately with the same inputs in both builds. Use tools/compare.py from the repository root for matched constant-rate videos. Check that pose and simulation tick match before interpreting pixel deltas.

Fast view in game/src/fast.ts uses Canvas and directional sprite sheets. Preserve its threat cues, targeting, terrain readability and frame budget. Profile it independently of the WebGL path. Identify Godot and Unreal captures separately if those builds are tested.
