# v0.20: garments and hides from above, long tools on the diagonal; otherwise like render_icons_v6.py.
# render_icons_v4.py with see-through glass and the enamel brightness of the game, for the models of build_stations_v6.py. Same arguments.
import sys
src=open('tools/world-art/render_icons_v4.py').read()
i=src.index("G = {}\n")
src=src.replace("d = Vector((.62, -1, .62)).normalized() if not thin","thin = thin or i in TOOLS; d = Vector((.20, -.75, 1.25)).normalized() if i in FLAT else Vector((.62, -1, .62)).normalized() if not thin")
src="FLAT={'hide','rainCape','shirt','pants','warmJacket','leather','relayAccessCard','furRug','sheetMetal'}; TOOLS={'steelHatchet','steelPickaxe','huntingKnife','fieldShotgun','spear','arrow','bow'}\n"+src
i=src.index("G = {}\n")
src=src[:i]+"""
for n_ in (slots['enamel'].node_tree.nodes if 'enamel' in slots else ()):
    if n_.type=='VECT_MATH' and n_.operation=='MULTIPLY': n_.inputs[1].default_value=(.36,.36,.36)
if 'glass' in slots:
    nt=slots['glass'].node_tree; nt.nodes.clear(); o_=nt.nodes.new('ShaderNodeOutputMaterial'); b_=nt.nodes.new('ShaderNodeBsdfPrincipled'); b_.inputs['Base Color'].default_value=(.62,.74,.70,1); b_.inputs['Roughness'].default_value=.1; b_.inputs['Alpha'].default_value=.38; nt.links.new(b_.outputs[0],o_.inputs[0]); slots['glass'].surface_render_method='BLENDED'
"""+src[i:]
exec(compile(src,'icons','exec'))
