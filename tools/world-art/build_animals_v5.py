# Tideland world art (v0.19): fox, hare, mountain goat and brown bear. Original, procedural sculpt + rig + clips; no external sources.
# blender -b --factory-startup -P tools/world-art/build_animals_v5.py -- <outDir> <species>[,<species>]     species: islandFox islandHare mountainGoat brownBear
# Uses the sculpting, skinning, IK and clip code of build_animals.py unchanged; this file only adds bodies, coats, gaits and horns. Each animal is authored about one metre long and scaled by SPECIES.scale,
# so the detail thresholds of the shared code hold. metresPerSecond in <species>.json is for the authored size: multiply by the scale (GAITS in worldArtCatalog.ts).
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'build_animals.py')).read().split("if __name__ == '__main__':")[0]
KIN = {'islandFox': 'islandWolf', 'islandHare': 'islandWolf', 'brownBear': 'islandWolf', 'mountainGoat': 'islandDeer'}  # whose feet, claws and clip shapes are shared
def swap(a, b, n=None):
    global src; assert a in src and (n is None or src.count(a) == n), (a, src.count(a)); src = src.replace(a, b)
swap("    if sp == 'islandDeer':\n        for sx", "    extras(sp, A, add, V)\n    if sp == 'DEER':\n        for sx", 1)
swap("flex=.18)}[sp]", "flex=.18)}.get(sp) or GAIT[sp]", 1); swap(".15)}[sp]\n    def trot", ".15)}.get(sp) or TROT[sp]\n    def trot", 1); swap("(-1.05, -.72, .42)}[sp]", "(-1.05, -.72, .42)}.get(sp) or DOWN[sp]", 1); swap("ph = {'HL': 0, 'FL': .75, 'HR': .5, 'FR': .25}", "ph = PHASE.get(sp) or {'HL': 0, 'FL': .75, 'HR': .5, 'FR': .25}", 1); swap("pr = {'HL': 0, 'HR': .90, 'FL': .52, 'FR': .40}", "pr = BOUND.get(sp) or {'HL': 0, 'HR': .90, 'FL': .52, 'FR': .40}", 1); swap("}[sp]; look", "}.get(sp) or IRIS[sp]; look", 1)
src = src.replace("}[sp]", "}[KIN[sp]]").replace("sp == 'island", "KIN[sp] == 'island").replace("sp != 'island", "KIN[sp] != 'island").replace("sp == 'coastal", "KIN[sp] == 'coastal").replace("sp != 'coastal", "KIN[sp] != 'coastal")
exec(compile(src, 'build_animals', 'exec'))
SP.update({
 'islandFox': dict(torso=[(-.52, .60, .04, .055), (-.46, .595, .085, .10), (-.34, .585, .108, .128), (-.18, .575, .102, .122), (0, .565, .112, .14), (.16, .555, .122, .158), (.30, .565, .118, .158), (.41, .60, .090, .13), (.49, .63, .055, .08)],
   neck=[((0, .24, .63), .10, .13), ((0, .37, .69), .108, .130), ((0, .47, .75), .100, .112), ((0, .54, .79), .084, .088)], head=[((0, .49, .79), .080, .074), ((0, .57, .805), .100, .084), ((0, .64, .785), .074, .062), ((0, .70, .762), .042, .040), ((0, .79, .742), .027, .026), ((0, .84, .735), .019, .019)], jaw=[((0, .59, .748), .046, .022), ((0, .71, .724), .026, .015), ((0, .80, .712), .015, .010)],
   F=[(.075, .29, .56), (.085, .235, .385), (.078, .27, .20), (.078, .258, .065), (.078, .315, .020)], H=[(.076, -.35, .59), (.088, -.235, .39), (.078, -.445, .235), (.076, -.405, .065), (.076, -.345, .020)], fr=[.066, .038, .025, .022, .034], hr=[.098, .052, .024, .021, .033], tail=[((0, -.47, .62), .034), ((0, -.62, .54), .076), ((0, -.80, .44), .098), ((0, -.98, .36), .030)], ear=((.058, .530, .865), (.098, .505, 1.010), .056), eye=(.060, .640, .800, .0115), vox=.0115),
 'islandHare': dict(torso=[(-.44, .40, .05, .06), (-.39, .42, .125, .15), (-.27, .455, .165, .205), (-.12, .475, .165, .200), (.04, .455, .145, .172), (.18, .43, .125, .150), (.29, .425, .100, .125), (.36, .44, .060, .08)],
   neck=[((0, .18, .47), .095, .12), ((0, .28, .53), .085, .105), ((0, .36, .60), .078, .09), ((0, .41, .645), .070, .075)], head=[((0, .36, .655), .070, .070), ((0, .43, .675), .088, .090), ((0, .50, .668), .080, .082), ((0, .56, .650), .060, .062), ((0, .61, .632), .044, .044), ((0, .632, .626), .028, .028)], jaw=[((0, .46, .612), .045, .026), ((0, .54, .597), .034, .020), ((0, .595, .594), .020, .012)],
   F=[(.070, .22, .42), (.082, .160, .270), (.074, .205, .140), (.074, .198, .050), (.074, .262, .020)], H=[(.105, -.24, .47), (.150, -.020, .330), (.118, -.375, .165), (.118, -.255, .045), (.118, -.115, .022)], fr=[.058, .034, .024, .021, .029], hr=[.150, .085, .034, .030, .036], tail=[((0, -.42, .46), .040), ((0, -.47, .50), .056), ((0, -.505, .54), .046), ((0, -.52, .575), .016)], ear=((.036, .420, .752), (.082, .300, 1.060), .044), eye=(.076, .505, .690, .0160), vox=.0115),
 'brownBear': dict(torso=[(-.52, .62, .07, .09), (-.46, .63, .17, .19), (-.32, .645, .225, .245), (-.14, .64, .225, .250), (.04, .645, .225, .255), (.20, .675, .225, .275), (.33, .68, .205, .265), (.43, .66, .155, .215), (.51, .64, .09, .13)],
   neck=[((0, .26, .72), .17, .22), ((0, .40, .73), .165, .200), ((0, .50, .735), .145, .165), ((0, .57, .735), .125, .135)], head=[((0, .50, .745), .125, .120), ((0, .59, .755), .142, .130), ((0, .67, .730), .115, .104), ((0, .74, .695), .070, .066), ((0, .82, .670), .057, .052), ((0, .862, .660), .040, .038)], jaw=[((0, .61, .670), .075, .040), ((0, .73, .636), .048, .028), ((0, .81, .622), .030, .018)],
   F=[(.145, .30, .62), (.165, .245, .40), (.150, .270, .205), (.150, .262, .070), (.150, .350, .025)], H=[(.150, -.33, .62), (.170, -.215, .39), (.150, -.395, .205), (.150, -.372, .066), (.150, -.268, .025)], fr=[.140, .092, .068, .058, .072], hr=[.185, .112, .066, .056, .070], tail=[((0, -.49, .70), .045), ((0, -.535, .67), .045), ((0, -.56, .63), .034), ((0, -.57, .60), .014)], ear=((.100, .555, .850), (.128, .540, .925), .052), eye=(.070, .690, .765, .0095), vox=.015),
 'mountainGoat': dict(torso=[(-.52, .80, .05, .07), (-.46, .79, .125, .155), (-.32, .775, .170, .210), (-.12, .755, .180, .225), (.08, .755, .182, .240), (.24, .785, .165, .250), (.37, .815, .130, .205), (.46, .84, .070, .12)],
   neck=[((0, .25, .85), .135, .20), ((0, .38, .93), .115, .165), ((0, .48, 1.02), .092, .125), ((0, .545, 1.09), .074, .095)], head=[((0, .52, 1.115), .066, .066), ((0, .59, 1.125), .080, .078), ((0, .67, 1.085), .066, .068), ((0, .755, 1.03), .050, .053), ((0, .83, .985), .042, .042), ((0, .858, .968), .030, .030)], jaw=[((0, .615, 1.045), .046, .030), ((0, .73, .985), .034, .022), ((0, .81, .945), .024, .015)],
   F=[(.115, .29, .73), (.128, .230, .515), (.115, .262, .285), (.115, .248, .085), (.115, .285, .028)], H=[(.118, -.36, .75), (.135, -.230, .53), (.118, -.455, .325), (.114, -.410, .085), (.114, -.372, .028)], fr=[.112, .068, .038, .030, .033], hr=[.150, .085, .038, .030, .033], tail=[((0, -.49, .86), .040), ((0, -.545, .87), .044), ((0, -.585, .84), .034), ((0, -.605, .80), .012)], ear=((.066, .565, 1.150), (.170, .530, 1.175), .032), eye=(.070, .660, 1.115, .0135), vox=.013),
})
def lower(sp, dy, dz):  # moves the head and the upper neck of a body as one piece
    A = SP[sp]; n = len(A['neck']); A['neck'] = [((x, y + dy * i / (n - 1), z + dz * i / (n - 1)), a, b) for i, ((x, y, z), a, b) in enumerate(A['neck'])]
    for k in ('head', 'jaw'): A[k] = [((x, y + dy, z + dz), a, b) for (x, y, z), a, b in A[k]]
    e0, e1, r = A['ear']; A['ear'] = ((e0[0], e0[1] + dy, e0[2] + dz), (e1[0], e1[1] + dy, e1[2] + dz), r); x, y, z, r = A['eye']; A['eye'] = (x, y + dy, z + dz, r)
SP['islandHare']['ear'] = ((.036, .420, .752), (.080, .310, 1.040), .062); lower('islandHare', -.045, -.085)
GAIT = {'islandFox': dict(ws=.40, wT=.86, wl=.065, rs=1.00, rT=.42, rl=.14, flex=.24), 'islandHare': dict(ws=.30, wT=.62, wl=.10, rs=1.25, rT=.38, rl=.20, flex=.34), 'brownBear': dict(ws=.40, wT=1.20, wl=.055, rs=.86, rT=.56, rl=.13, flex=.15), 'mountainGoat': dict(ws=.46, wT=1.10, wl=.08, rs=1.05, rT=.46, rl=.20, flex=.15)}
TROT = {'islandFox': (.56, .42, .085), 'islandHare': (.62, .42, .15), 'brownBear': (.52, .60, .075), 'mountainGoat': (.66, .50, .12)}
DOWN = {'islandFox': (-.62, -.45, .20), 'islandHare': (-.70, -.45, .28), 'brownBear': (-.42, -.30, .10), 'mountainGoat': (-.85, -.60, .34)}
IRIS = {'islandFox': (.70, .42, .08), 'islandHare': (.22, .11, .04), 'brownBear': (.14, .08, .04), 'mountainGoat': (.50, .36, .12)}
PHASE = {'islandHare': {'HL': 0, 'HR': .03, 'FL': .50, 'FR': .56}}; BOUND = {'islandHare': {'HL': 0, 'HR': .03, 'FL': .50, 'FR': .60}}
base_coat = coat; KIN.update({k: k for k in ('islandWolf', 'coastalBoar', 'islandDeer')})
def coat(sp):
    n1 = lambda p, f: noise.fractal(p * f, .7, 2, 3) * .5 + .5
    if sp == 'islandFox':
        def c(p, n):
            k = n1(p, 5); b = mix((.62, .27, .085), (.47, .19, .065), k); b = mix(b, (.30, .13, .06), sst(.45, .95, n.z) * sst(.60, .72, p.z) * .55); b = mix(b, (.80, .74, .64), sst(.05, -.65, n.z) * sst(.30, .46, p.z) * .9); b = mix(b, (.065, .05, .045), sst(.31, .20, p.z) * (1 if p.y > -.5 else 0))
            if p.y > .52: b = mix(b, (.84, .79, .70), sst(.775, .735, p.z)); b = mix(b, (.06, .05, .045), sst(.90, .97, p.z))
            if p.y < -.56: b = mix(b, (.24, .13, .08), .45 * k); b = mix(b, (.88, .84, .77), sst(-.83, -.89, p.y))
            return mix(b, tuple(x * .72 for x in b), n1(p, 17) * .4)
    elif sp == 'islandHare':
        def c(p, n):
            k = n1(p, 7); b = mix((.46, .35, .22), (.31, .23, .15), k); b = mix(b, (.16, .12, .09), n1(p, 22) * .45); b = mix(b, (.80, .76, .68), sst(-.10, -.7, n.z)); b = mix(b, (.50, .33, .19), sst(.30, .18, p.z) * .5)
            if p.y > .31: b = mix(b, (.66, .55, .40), sst(.62, .54, p.z) * .6); b = mix(b, (.05, .045, .04), sst(.87, .94, p.z))
            if p.y < -.43 and p.z > .42: b = mix(b, (.90, .88, .84), sst(-.44, -.48, p.y))
            return b
    elif sp == 'brownBear':
        def c(p, n):
            k = n1(p, 4); b = mix((.235, .145, .085), (.135, .082, .052), k); b = mix(b, (.34, .235, .145), sst(.35, .95, n.z) * sst(.72, .92, p.z) * .55 * k); b = mix(b, (.065, .045, .035), sst(.40, .14, p.z) * .85)
            if p.y > .66: b = mix(b, (.42, .30, .20), sst(.70, .78, p.y) * .75)
            return mix(b, tuple(x * .62 for x in b), n1(p, 15) * .55)
    elif sp == 'mountainGoat':
        def c(p, n):
            k = n1(p, 4); b = mix((.74, .69, .59), (.60, .53, .42), k); b = mix(b, (.45, .36, .26), sst(.4, .95, n.z) * sst(.85, 1.0, p.z) * .5 * (1 if p.y < .4 else .4)); b = mix(b, (.38, .30, .22), sst(.42, .15, p.z) * .7)
            if p.y > .56: b = mix(b, (.32, .25, .19), sst(.045, .0, abs(p.x)) * .55); b = mix(b, (.22, .17, .14), sst(.79, .86, p.y))
            return mix(b, tuple(x * .74 for x in b), n1(p, 16) * .5)
    else: return base_coat(sp)
    return lambda p, n: tuple(x * 1.42 for x in c(p, n))
def extras(sp, A, add, V):
    if sp != 'mountainGoat': return
    ring = lambda p, n: tuple(x * (.78 + .40 * (.5 + .5 * math.sin((p.y * 1.0 - p.z * .55) * 210))) for x in mix((.30, .245, .18), (.17, .135, .105), sst(.40, .20, p.y)))
    for sx in (1, -1):  # ridged horns sweep up, back and slightly out
        P = [(.034, .605, 1.180), (.046, .575, 1.265), (.070, .505, 1.335), (.100, .410, 1.350), (.128, .325, 1.305), (.146, .270, 1.235)]; b = bmesh.new(); loft(b, [((x * sx, y, z), r, r * 1.35) for (x, y, z), r in zip(P, (.030, .028, .024, .019, .012, .003))], 10, Y); add(b, 'head', ring)
    r = random.Random(3); b = bmesh.new()
    for i in range(16): x, y = r.gauss(0, .010), .745 - i * .007; L = r.uniform(.07, .13) * (1 - abs(i - 6) * .05); loft(b, [((x, y, .985), .011, .013), ((x * 1.2, y - .010, .985 - L * .55), .008, .009), ((x * 1.5 + r.gauss(0, .006), y - .025, .985 - L), .0015, .0015)], 6, Y)
    add(b, 'jaw', (.40, .32, .23))
for sp in argv[1].split(','): bpy.ops.wm.read_factory_settings(use_empty=True); rig, info, C, bones = animal(sp); export(rig, sp, info, C)
