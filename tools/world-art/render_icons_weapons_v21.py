# Icons of build_weapons_v21.py: like render_icons_v7.py. Guns on the diagonal, the suit and the frames from above. Same arguments.
srcw = open('tools/world-art/render_icons_v7.py').read().replace("FLAT={", "FLAT={'hazmatSuit','semiAutoBody','smgBody','rifleBody',").replace("'spear','arrow','bow'}", "'spear','arrow','bow','crossbow','pipeShotgun','pumpShotgun','semiAutoPistol','semiAutoRifle','fieldSmg','huntingRifle','assaultRifle','silencer','weaponFlashlight'}")
# Guns are seen from their right side, muzzle up and handle below.
srcw = "GUNS={'crossbow','pipeShotgun','pumpShotgun','semiAutoPistol','semiAutoRifle','fieldSmg','huntingRifle','assaultRifle','weaponFlashlight'}\n" + srcw.replace("exec(compile(src,'icons','exec'))", "src=src.replace('Vector([1.0 if t == min', 'Vector([(-1.0 if i in GUNS else 1.0) if t == min'); exec(compile(src,'icons','exec'))")
exec(compile(srcw, 'iconsw', 'exec'))
