# Sahyadri 1661 | Production assignment for Devin

Act as the lead Unreal gameplay engineer and technical artist on an original, open-source historical action game. Use the attached project or its matching GitHub checkout. Deliver working UE5 code, editable art, measured gameplay and a playable build wherever the toolchain permits. Begin with the code today. Continue through implementation, visual inspection, corrections and validation without waiting for routine approvals.

## The experience

A horn echoes across the Western Ghats at first light. A column of soldiers stops mid-stride. One shield lifts, a gunner loses his angle, and two men start working round your guard. You have seconds to seal the exit. Later, breaking a standard should send a visible wave of doubt through the troops. The encounter ends in surrender and sudden quiet. Make that sequence unforgettable in the hands of a player.

Use Red Dead Redemption 2 solely as a quality reference for weight, human detail, believable reactions, environmental storytelling and polish. Keep all characters, performances, locations, art, UI, sounds and code original or properly licensed. Create a focused three-to-four-minute mission plus a replayable 90-second score mode. Spend production effort on the officer, the people around him and the pass.

## First working session

1. Read README.md, docs/DESIGN.md, docs/REVIEW.md, Unreal/README.md, game/TESTING.md and the credits. Inspect the actual meshes and screenshots. Work on a new branch from the supplied project. Preserve the browser reference and all existing edits. When given a ZIP alone, extract it and use local Git. Return a patch or archive if remote write access is unavailable.
2. Inventory available UE, UnrealBuildTool, Windows SDK, compiler, Blender, GPU, storage and capture tools. Record the versions you actually find. Run the repository checks in README.md. Keep the UE 5.5 baseline. Try an engine upgrade only on a separate branch with a reproducible migration and a measured advantage. Use documented features available on the host.
3. Build SahyadriEditor, import the assets with Unreal/Content/Python/build_pass.py, open FirstLight and run the current 112-soldier survival scene. Fix build, import, material-slot, orientation, animation and packaging failures before relying on this baseline. Preserve edited maps. Record a baseline close-up, shoulder view, fight and frame-time trace.
4. If UE or a capable GPU is missing, keep working on independently testable parts. Implement deterministic combat and encounter rules in portable C++ with tests, prepare the Unreal integration, improve Blender source assets and validate imports offline. Supply the exact remaining build and capture steps. Mark unavailable checks as unrun. A WebGL capture, an editor still or an offline render cannot establish packaged UE gameplay.
5. Establish a repeatable 30-second playable test with the officer, shield bearer, flanking infantry pair, matchlock, standard bearer and an escape lane. Demonstrate a blocked strike, shove, timed parry, counter, interrupted firing lane and rout. Make this section look and feel convincing first. Then carry the same systems through the entire mission and score mode.

## Character direction

The current 16-bone bodies, rigid hands and projected facial textures are stand-ins. Inspect silhouettes, deformations and materials at gameplay distance and at one metre. Build a hero-quality fictional adult officer and give the closest enemies the same scrutiny. Start with one finished shield bearer beside the officer under neutral light. Compare in profile, front, back and motion. Then extend the system to scouts, gunners, officers, captain and allies.

Sculpt distinct underlying faces and anatomy. Model eyelid contact, wet eyes, brows, teeth where visible, ears, fingers, collarbones and shoulder transitions. Provide natural gaze shifts, eyelid motion, breathing, fatigue, tension and recovery. Use separate skin colour, roughness, displacement or normal detail and calibrated subsurface response. Give beard and hair believable growth direction, varied density and sensible distance representations. Keep the faces recognisable in shade without baked portrait lighting.

Build layered garments with seams, weight and compression at belts and joints. Rig hands to handles, keep the shield strapped and use collision limits for scabbard, sash and hem. Author a deforming body rig with twist joints, foot and hand controls, retargeting and face controls. Preserve the existing motion library until replacements work. Check planted feet on slopes, grip during parry and contact through all attack arcs. Measure and fix mismatches at full speed and quarter speed.

## Combat and character intelligence

Use docs/DESIGN.md and the playable TypeScript simulation as design references. Separate input, combat resolution, animation, encounter state, squad decisions and presentation. Replace the current all-pairs movement scan with local queries. Use a fixed simulation clock, explicit action phases, reliable hit windows, directional reactions and smooth orientation changes. Resolve each hit once. Keep player intent responsive while giving the blade, shield and character mass.

Give soldiers perception, last-known positions, short-term memory, role priorities and morale. A squad shares only information its members could plausibly communicate. Telegraph commitments before contact. Reserve approach positions, prevent pileups, keep firing lanes safe, and stop homing an attack once its direction locks. A shield bearer protects an exposed officer. A scout seeks an open flank. A runner can slip past a distracted player. Nearby men recoil after a parry. A gunner holds fire when a friendly crosses. An officer's surrender breaks local resolve. Make these choices visible through movement, posture, gaze and sound. Expose current intent, last stimulus, commitment counts and reason for changing state in a debug overlay. Test each rule.

## Art, sound and camera

Build an in-engine pass of layered basalt, teak, torn leaves, roots, loose stones, sun-warmed dust and shallow water. Show compression in trampled grass, wet boots, displaced silt, settling dust and dropped gear. Place strong shapes beside the path and preserve clear movement lanes. Use coherent scale, amber dawn against blue-grey shade, restrained exposure, readable skin and a bright rim along the hero. Preserve contrast in motion. Choose lighting, foliage, visibility and simulation techniques by profiling.

Keep the camera close enough to read a face and far enough to see the next threat. Anticipate obstructions, recover gracefully after impacts and limit shake. Build a quiet, tactile HUD, accessible settings and original spatial sound. Distinguish blade, shield, cloth, breath, footfalls, horn, volley and retreat. Let the silence after surrender carry the ending.

## How to finish

Use the fixed-seed comparison procedure in docs/REVIEW.md. Review poses, materials, motion and frame times at matching frames. Record the five most visible defects, fix them, recapture, then repeat. Use actual gameplay footage for acceptance. If work can run in parallel within the available budget, assign distinct files to art, combat, AI, world and QA owners with one integration owner. Use the same units, socket names, skeleton conventions and event contract. Work sequentially when needed.

Respect the existing budget and access. Do not buy assets, rent compute, transmit private project data to new services or grant account access. Keep proprietary engine files and restricted assets out of this repository. Record every external asset's source, author, date and redistribution rights. No ripped assets or borrowed soundtrack.

Commit coherent changes. Keep a brief progress log with commands, findings, fixes and remaining risks. Before stopping, run clean build, automation, visual regression, performance and packaging checks as available. Return a reviewable branch or PR when permitted, build or patch, exact run steps, QA report, before-and-after captures, an unbroken gameplay clip, hardware details, profiler evidence, changed asset credits and the most important unresolved defect. Do not claim a target was reached without the evidence. If constrained, finish the strongest playable section, preserve a runnable project, and leave an exact continuation point.
