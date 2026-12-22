# Gameplay fixes in game.html

Found by playing the real game in a headless browser and by an automated bot (all levels).

## Pipes
- A pipe now lasts about 40 swings (was about 13, i.e. only ~4 zombies). One pipe kills 6+ zombies.
- Regular zombies take 2 hits (was 3). Swing reach and angle are a little more forgiving.
- Every pipe has a glowing light beam so it can be spotted from far away (it fades when you are close).
- A pipe in EVERY room: L1 server room, hallway, far hallway; L2 all four rooftops; L3 ward (right at the start),
  records room, ICU, vault; L4 start, mid-tunnel platforms, ambush room; L5 yard, corridor, generator hall;
  L6 corridor, arena, synthesis room.

## Zombie speed and damage (player walks at 3.6)
| | before | after |
|---|---|---|
| walkers | 1.5 | 1.15 |
| runners / night runners | 3.4 | 2.3 |
| survivors (L4) | 2.3 | 1.8 |
| Surgeon walk / charge | 2.1-3.4 / 9-11 | 1.5-2.5 / 6-7.5 (longer warning, longer stun) |
| Architect | 1.8 | 1.4 |
| zombies notice you from | 12 | 9 (4 when crouching) |
| bite damage | 12 per second | 8 every 1.4 s |
| first seconds of each level | instant chase | 4 s calm |

## Getting stuck
- All held keys are released when a level starts/retries and whenever the window loses focus
  (a key stuck "down", for example crouch, makes you crawl).
- If the player is ever inside a wall or furniture they are put back on the last free spot.
- Replaying levels 1-3 after reaching level 4 no longer keeps level 4's raised platforms.
- Level 3: one zombie spawned inside a bed (could never move); the first zombies now start further
  from the spawn, and a pipe lies right in front of the start.
