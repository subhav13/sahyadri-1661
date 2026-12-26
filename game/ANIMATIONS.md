## AnimationLibrary_Godot_Standard.glb

Clips

A_TPose, Crouch_Fwd_Loop, Crouch_Idle_Loop, Dance_Loop, Death01, Driving_Loop, Fixing_Kneeling, Hit_Chest, Hit_Head, Idle_Loop, Idle_Talking_Loop, Idle_Torch_Loop, Interact, Jog_Fwd_Loop, Jump_Land, Jump_Loop, Jump_Start, PickUp_Table, Pistol_Aim_Down, Pistol_Aim_Neutral, Pistol_Aim_Up, Pistol_Idle_Loop, Pistol_Reload, Pistol_Shoot, Punch_Cross, Punch_Enter, Punch_Jab, Push_Loop, Roll, Roll_RM, Sitting_Enter, Sitting_Exit, Sitting_Idle_Loop, Sitting_Talking_Loop, Spell_Simple_Enter, Spell_Simple_Exit, Spell_Simple_Idle_Loop, Spell_Simple_Shoot, Sprint_Loop, Swim_Fwd_Loop, Swim_Idle_Loop, Sword_Attack, Sword_Attack_RM, Sword_Idle, Walk_Formal_Loop, Walk_Loop

Rig nodes

DEF-head, DEF-neck, DEF-f_index.03.L, DEF-f_index.02.L, DEF-f_index.01.L, DEF-f_middle.03.L, DEF-f_middle.02.L, DEF-f_middle.01.L, DEF-f_pinky.03.L, DEF-f_pinky.02.L, DEF-f_pinky.01.L, DEF-f_ring.03.L, DEF-f_ring.02.L, DEF-f_ring.01.L, DEF-thumb.03.L, DEF-thumb.02.L, DEF-thumb.01.L, DEF-hand.L, DEF-forearm.L, DEF-upper_arm.L, DEF-shoulder.L, DEF-f_index.03.R, DEF-f_index.02.R, DEF-f_index.01.R, DEF-f_middle.03.R, DEF-f_middle.02.R, DEF-f_middle.01.R, DEF-f_pinky.03.R, DEF-f_pinky.02.R, DEF-f_pinky.01.R, DEF-f_ring.03.R, DEF-f_ring.02.R, DEF-f_ring.01.R, DEF-thumb.03.R, DEF-thumb.02.R, DEF-thumb.01.R, DEF-hand.R, DEF-forearm.R, DEF-upper_arm.R, DEF-shoulder.R, DEF-spine.003, DEF-spine.002, DEF-spine.001, DEF-toe.L, DEF-foot.L, DEF-shin.L, DEF-thigh.L, DEF-toe.R, DEF-foot.R, DEF-shin.R, DEF-thigh.R, DEF-hips, root, Mannequin, Rig

## UAL2_Standard.glb

Clips

A_TPose, Chest_Open, ClimbUp_1m_RM, Consume, Farm_Harvest, Farm_PlantSeed, Farm_Watering, Hit_Knockback, Hit_Knockback_RM, Idle_FoldArms_Loop, Idle_Lantern_Loop, Idle_No_Loop, Idle_Rail_Call, Idle_Rail_Loop, Idle_Shield_Break, Idle_Shield_Loop, Idle_TalkingPhone_Loop, LayToIdle, Melee_Hook, Melee_Hook_Rec, NinjaJump_Idle_Loop, NinjaJump_Land, NinjaJump_Start, OverhandThrow, Shield_Dash_RM, Shield_OneShot, Slide_Exit, Slide_Loop, Slide_Start, Sword_Block, Sword_Dash_RM, Sword_Regular_A, Sword_Regular_A_Rec, Sword_Regular_B, Sword_Regular_B_Rec, Sword_Regular_C, Sword_Regular_Combo, TreeChopping_Loop, Walk_Carry_Loop, Yes, Zombie_Idle_Loop, Zombie_Scratch, Zombie_Walk_Fwd_Loop

Rig nodes

Head, neck_01, index_04_leaf_l, index_03_l, index_02_l, index_01_l, middle_04_leaf_l, middle_03_l, middle_02_l, middle_01_l, pinky_04_leaf_l, pinky_03_l, pinky_02_l, pinky_01_l, ring_04_leaf_l, ring_03_l, ring_02_l, ring_01_l, thumb_04_leaf_l, thumb_03_l, thumb_02_l, thumb_01_l, hand_l, lowerarm_l, upperarm_l, clavicle_l, index_04_leaf_r, index_03_r, index_02_r, index_01_r, middle_04_leaf_r, middle_03_r, middle_02_r, middle_01_r, pinky_04_leaf_r, pinky_03_r, pinky_02_r, pinky_01_r, ring_04_leaf_r, ring_03_r, ring_02_r, ring_01_r, thumb_04_leaf_r, thumb_03_r, thumb_02_r, thumb_01_r, hand_r, lowerarm_r, upperarm_r, clavicle_r, spine_03, spine_02, spine_01, ball_leaf_l, ball_l, foot_l, calf_l, thigh_l, ball_leaf_r, ball_r, foot_r, calf_r, thigh_r, pelvis, root, Mannequin, Armature

## Mannequin_F.glb

Clips



Rig nodes

Head, neck_01, index_04_leaf_l, index_03_l, index_02_l, index_01_l, middle_04_leaf_l, middle_03_l, middle_02_l, middle_01_l, pinky_04_leaf_l, pinky_03_l, pinky_02_l, pinky_01_l, ring_04_leaf_l, ring_03_l, ring_02_l, ring_01_l, thumb_04_leaf_l, thumb_03_l, thumb_02_l, thumb_01_l, hand_l, lowerarm_l, upperarm_l, clavicle_l, index_04_leaf_r, index_03_r, index_02_r, index_01_r, middle_04_leaf_r, middle_03_r, middle_02_r, middle_01_r, pinky_04_leaf_r, pinky_03_r, pinky_02_r, pinky_01_r, ring_04_leaf_r, ring_03_r, ring_02_r, ring_01_r, thumb_04_leaf_r, thumb_03_r, thumb_02_r, thumb_01_r, hand_r, lowerarm_r, upperarm_r, clavicle_r, spine_03, spine_02, spine_01, ball_leaf_l, ball_l, foot_l, calf_l, thigh_l, ball_leaf_r, ball_r, foot_r, calf_r, thigh_r, pelvis, root, Mannequin_F, Armature

### Mapping

scripts/sample.mjs reads the two Standard GLBs. Jog_Fwd_Loop drives the legs. Sword_Regular_A and Sword_Regular_B blend with authored right-arm poses for the strike chain. Hit_Knockback and Idle_Shield_Break accent the arm during flinch and stun. The rest of the joint transforms including shield placement, spin, bowing, falls and dodge are authored in rig.ts. Root motion belongs to the simulation.

## Universal Base Characters, male glTF

0 clips. Nodes include Head, neck_01, index_04_leaf_l, index_03_l, index_02_l, index_01_l, middle_04_leaf_l, middle_03_l, middle_02_l, middle_01_l, pinky_04_leaf_l, pinky_03_l, pinky_02_l, pinky_01_l, ring_04_leaf_l, ring_03_l, ring_02_l, ring_01_l, thumb_04_leaf_l, thumb_03_l, thumb_02_l, thumb_01_l, hand_l, lowerarm_l, upperarm_l, clavicle_l, index_04_leaf_r, index_03_r, index_02_r, index_01_r, middle_04_leaf_r, middle_03_r, middle_02_r, middle_01_r, pinky_04_leaf_r, pinky_03_r, pinky_02_r, pinky_01_r, ring_04_leaf_r, ring_03_r, ring_02_r, ring_01_r, thumb_04_leaf_r, thumb_03_r, thumb_02_r, thumb_01_r, hand_r, lowerarm_r, upperarm_r, clavicle_r, spine_03, spine_02, spine_01, ball_leaf_l, ball_l, foot_l, calf_l, thigh_l, ball_leaf_r, ball_r, foot_r, calf_r, thigh_r, pelvis, root, Eyebrows, Eyes, SuperHero_Male, Armature
