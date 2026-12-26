# Icons of build_items_v14.py: like render_icons_v7.py, with the paddle on the diagonal. Same arguments.
src14 = open('tools/world-art/render_icons_v7.py').read().replace("'spear','arrow','bow'}", "'spear','arrow','bow','fishingRod','pryBar','paddle'}").replace("FLAT={", "FLAT={'divingFins',")
exec(compile(src14, 'icons14', 'exec'))
