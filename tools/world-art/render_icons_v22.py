# Icons of build_garden_v22.py: like render_icons_v21.py. Feathers from above, the small planter standing on its feet. Same arguments.
src22 = open('tools/world-art/render_icons_v7.py').read().replace("FLAT={", "FLAT={'feather','fieldNotebook',").replace("src=open('tools/world-art/render_icons_v4.py').read()", "src=open('tools/world-art/render_icons_v4.py').read().replace('> 2.6 *', '> 3.4 *')")
exec(compile(src22, 'icons22', 'exec'))
