# Umberkhind | Game design and porting reference

## What must survive the port

Early February 1661, in a narrow wooded pass in western India. A much smaller Maratha force ambushes a Mughal column. Keep the closed pass, hidden archers and negotiated surrender. The playable character is a fictional adult Maratha officer serving under Shivaji Maharaj, who stays off screen. Both forces are disciplined and human. The standards and duel are dramatic inventions. Do not imitate an actor or animate a historical public figure.

Use this exact opening card.

> Inspired by the Battle of Umberkhind, 1661. Some events are dramatised.

No blood, wounds, gore, dismemberment, humiliation, caricature, religious imagery or slogans. Use wordless exertions. Beaten soldiers drop weapons, withdraw, kneel or move clear. On player defeat, allied shields close around the officer, the drums fall silent and the game displays “Regroup and strike again”.

## Route and pacing

The hero starts at the western cairn and advances east through about 180 m of pass, 14–35 m wide, bounded by roughly 30 m basalt walls. A shallow crossing catches the sun. A broken cart at the fallen trees and a rock shelf higher up should each change how a fight plays. Preserve flanking routes and clean silhouettes.

Web coordinates use right X and forward Z in metres. A convenient UE mapping is X = web Z × 100, Y = web X × 100, Z = height × 100 in centimetres. Check the skeleton's rest orientation separately. The current native arena stops near 42 m forward. Extend its bounds, environment, collision, navigation and camera before placing later objectives.

| Beat | Desired play | Key evidence |
|---|---|---|
| Opening | Skippable 8 s reveal. Plume, horn and echo, then 60 allies descend. Flow directly into play. | No camera jump or input held across skip. |
| Close the pass | Defend for 60 s. Lose on escape number 25. The first shield teaches shove. | Count and remaining time always clear. No more than four words in a contextual tip. |
| Three standards | Take in any order. Riverbed at −5, 44 m. Fallen trees at 6, 84 m. Boulder ledge at −5, 124 m. | Approaches emphasise shields, matchlocks behind cover, then both. No duplicate capture rewards. |
| Rout | Officer yields. Standard falls, formation wavers, gear hits earth, nearby troops retreat. | Within 14 m ordinary troops break, together with the assigned guard. Restore 35 HP up to 100 and one volley. Add 1,500 points. |
| Captain | Duel at 165 m surrounded by 80 reactive spectators. Captain starts at 500 HP. | Shield phase, then six reinforcements at 335 HP, then shield discarded at 160 HP with a delayed third cut. Each transition once. |
| Surrender | Captain kneels and offers the sword. White flag rises and surviving troops yield. | Combat ceases. Wind and birds return. Show time, longest chain, parries, hits, allies standing and next rank gap. |
| Hold the Pass | Separate 90 s score mode. Increase pressure every 18 s. | Chain multiplier up to 6×, local best score, one-button replay. |

Use a stage checkpoint and aim for a warm retry under two seconds. Test the third-standard transition with the player at every possible final site. Target three to four minutes for an unaided player. The reference bots finish faster.

## Controls and tuning

| Action | Keyboard / mouse | Controller | Starting behaviour |
|---|---|---|---|
| Move / look | WASD / mouse | Sticks | 6 m/s run. Clear aim and controlled stopping. |
| Focus | T or middle click | View | Lock a readable target, release on death or excess range. |
| Strike | Left click or J | X | 18 / 18 / 30. A 100° arc at 2.2 m. Third blow launches 2.5 m. |
| Block / parry | Right click or K | LB or LT | 140° front. Last 180 ms parries, staggering for 1.5 s. Mark a melee counter opportunity. |
| Sweep | F | Y | 360°, 2.8 m radius, 14 damage, 0.9 s cooldown. |
| Shove | Q | B | Up to four targets in a 68° cone within 4 m. Opens shields for 2.6 s. |
| Dodge | Space | A | 4 m over 350 ms. First 200 ms invulnerable. |
| Volley | E | RB | Three initial charges. A 5 m radius, an 800 ms warning, arrows from the slopes. |
| Patta Storm | R | RT | At 100 resolve, six seconds at 3.5 m. Gain four per ordinary hit and twelve per parry. |
| Pause / score restart | Esc / Enter | Start / menu action | Clear buffered input when leaving a menu. |

Start with 100 HP and a 150 ms input buffer. Prefer the nearest appropriate target within 60° of input or camera, with explicit priority for focus and riposte. Block or dodge can cancel recovery. Register input to first visible motion in under 80 ms on the target PC. Tune hit stop from 30 ms light and 60 ms heavy. Use brief 40% speed for a parry. Gate directional sound, dust, contact spark, reaction, rumble and camera response from the same resolved contact.

Native prototype differences matter. Q currently sweeps, R restarts and T cycles import orientation. Move the last function to a development setting, remove the binding conflicts and document migration. The early native HUD and health units are placeholders. The web name “Officer” on a mesh means the player. An enemy standard bearer is a separate role. The captain design is shared in the prototype.

## Intelligence and crowd

Start with 60 Hz rules and staggered 10 Hz intent decisions. Update impacts, interrupts and line-of-fire checks on the simulation tick. Keep nearby full AI, middle-distance simplified motion, and background formations separately countable. Target at least 100 active on-screen fighters, with 140 as the desktop starting budget plus a scalable distant column. Scale costly animation and rendering before reducing combat feedback.

| Soldier | HP | Wind-up | Behaviour to prove |
|---|---|---|---|
| Infantry | 30 | 600 ms | Hold a loose 3–5 m ring, pick a free angle and commit to a readable strike. |
| Shield | 45 | 720 ms | Block frontal cuts, screen a living officer, expose a flank on a failed advance. |
| Matchlock | 20 | 1,400 ms | Signal with ember and aim. Recheck cover and friendlies at discharge. Relocate if blocked. |
| Standard bearer | 160 | 680 ms | Rally a local guard and threaten a two-hit sequence. |
| Captain | 500 | 780 ms initially | Adapt by phase, recover after the combo, telegraph the delayed third strike. |

Share at most four melee commitments and one firearm commitment across the encounter. Recovery, cancellation and surrender must release the reservation. Use spatial bins or local crowd queries for separation, attack positions and force transfer. Give actors reaction delays, obstacle-aware sight, short-lived sound cues and decay on lost targets. AI must respond to visible behaviour without reading raw player input. Test flanking under a held guard, bottlenecks, recoveries, near misses, crowd knock-on effects and off-screen warnings.

## Historical and production discipline

Use the hero's saffron plume, cream jama, madder sash, dark four-boss dhal and curved sword as a stable silhouette. Dress both sides with regionally plausible textile, armour, headwear and equipment variations. Document museum or scholarly references used to change them. Separate verified history from dramatic choices. Avoid uniform grime, generic fantasy armour, luminous metal and a row of identical faces. Idle behaviour should have a purpose, such as seeking a signal, shifting grip, shielding a neighbour or scanning a bank.
