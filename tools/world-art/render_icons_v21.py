# Icons of build_items_v21.py: like render_icons_v16.py. Cards, sheets and the open kit from above, long tools on the diagonal. Same arguments.
src21 = open('tools/world-art/render_icons_v7.py').read().replace("FLAT={", "FLAT={'blueprint','blueAccessCard','redAccessCard','sewingKit','medicalSyringe','electricFuse',").replace("'spear','arrow','bow'}", "'spear','arrow','bow','salvagedAxe','salvagedIcepick'}")
exec(compile(src21, 'icons21', 'exec'))
