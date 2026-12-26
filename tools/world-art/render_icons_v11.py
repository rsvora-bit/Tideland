# Icons of build_items_v11.py: like render_icons_v7.py (part 0/1 renders all), with the rod and the bar on the diagonal and fish from above. Same arguments.
src11 = open('tools/world-art/render_icons_v7.py').read().replace("'spear','arrow','bow'}", "'spear','arrow','bow','fishingRod','pryBar'}").replace("FLAT={", "FLAT={'rawFish','cookedFish',")
exec(compile(src11, 'icons11', 'exec'))
