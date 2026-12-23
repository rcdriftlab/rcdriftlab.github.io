# tex/ultra credits (Ultra lighting sandbox, Dec 15 2026)

Loaded only when a player turns on the opt-in "Ultra lighting (test)" switch. From Astra's "Parking-Lot-Dusk" pack, made to our brief on Dec 15 2026.
Its README says: all assets are original procedural work released under CC0 1.0 Universal, no stock photos, third-party art, logos or attribution requirements.

- dusk_2k.hdr: the pack's Sky/Dusk-2K.hdr (2048 x 1024 Radiance RGBE), unchanged.
- wetasphalt_d / _n / _r / _ao.webp: the pack's Asphalt/1K set (BaseColor, NormalGL, Roughness, AO). Changed here: PNG converted to WebP.
- perimeter.glb (Dec 16): Astra's "Parking Lot Dusk · Perimeter" pack (CC0 1.0, original procedural work, no attribution required). 11 of its 14 GLBs merged into one file with gltf-transform (merge --merge-scenes, dedup, prune) so the shared textures are stored once: Elm, Poplar, Boxwood, Silver-Sage, Sodium-Arc, Sodium-Twin, Fence-Bay, Fence-End, Curb-Wet, Wheel-Stop-Wet, Skyline-2K. Geometry, vertex colours and PNG textures unchanged. Not used: Curb-Dry, Wheel-Stop-Dry, Skyline-1K.

Nothing from the older Astra handoff kit (RC-Drift-Lab/pack) is in this folder any more. That kit's car model (a real 1999 Japanese coupe, CC BY 4.0) and pine tree (CC BY 4.0) were never ported.

## Tabletop room (Dec 17, tabletop lane): tt_*
All from Poly Haven (polyhaven.com), CC0 1.0, no attribution required. Downloaded at 1k; GLB packs made with gltf-pipeline, textures resized (1024 for big pieces, 512 for small), geometry unchanged.
- Models: tt_sofa_02 (sofa_02), tt_CoffeeTable_01, tt_television_02, tt_modern_wooden_cabinet, tt_steel_frame_shelves_02, tt_wooden_bookshelf_worn, tt_metal_tool_chest, tt_desk_lamp_arm_01, tt_hanging_industrial_lamp, tt_ceiling_fan, tt_wall_clock, tt_hanging_picture_frame_01 / _02, tt_potted_plant_04, tt_bar_chair_round_01, tt_cardboard_box_01, tt_plastic_crate_01, tt_spray_paint_bottles, tt_lubricant_spray, tt_gamepad.
- Surfaces (_d diffuse / _n GL normal / _r roughness): tt_floor = laminate_floor_02, tt_wall = painted_plaster_wall, tt_plank = dark_wooden_planks, tt_walnut = american_walnut_veneer, tt_asph = clean_asphalt, tt_rug = dirty_carpet.
- tt_sky.jpg: the suburban_garden HDRI, tone-mapped to a 4096 x 2048 JPEG (the view out of the window).

## Triple Stack Vegas look (Dec 23)
- tex/sky_vegas.jpg + sky_vegas_env.jpg: Poly Haven "kiara_5_noon" HDRI (CC0), horizon rebuilt (tools/overpass/lv_sky.py)
- tex/lvdirt_*.jpg: Poly Haven "dry_ground_rocks" (CC0), re-graded
- tex/lv_mtn_*.webp: rendered from Mapzen/AWS Terrain Tiles (public elevation data: USGS 3DEP/SRTM, public domain) by tools/overpass/lv_mountains.py
