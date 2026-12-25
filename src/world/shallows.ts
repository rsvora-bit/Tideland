/**
 * The edge of the sea in worlds of revision 6 and later. The sea is drawn solid, since a see-through one would have the whole sky drawn
 * behind it. So where only a thin sheet covers the ground, the water takes the colour of the wet sand below by itself, and the hard line
 * between them disappears. Lace of foam lies on the last centimetres and low waves run in, higher in a storm.
 * Part of the fragment shader in `atmosphere.ts`; uses its `p`, `terrain`, `bounds`, `waterDepth`, `foamNoise`, `foamLight`, `fres` and `n`.
 */
export const SHALLOWS=`if(revision6>.5&&bounds>.5&&waterDepth<6.&&underwater<.5){
  float sheet=max(0.,vWorld.y-terrain);vec3 seen=exp(-sheet*vec3(2.1,1.15,1.25));
  float web=abs(n(p*1.9+vec2(clock*.22,-clock*.17))-n(mat2(.8,.6,-.6,.8)*p*2.3-clock*.19)),light=(1.-smoothstep(.0,.16,web))*smoothstep(.05,.3,sheet)*daylight*(1.-weather*.8);
  vec3 bed=foamLight*vec3(.37,.295,.195)*(.88+.24*n(p*2.7))*(1.+light*.5);
  water=mix(water,bed+water*.10,seen*(1.-fres*.55)*.94);
  float lace=smoothstep(.40,.62,foamNoise*.6+n(p*1.3+vec2(clock*.06,-clock*.05))*.5),edge=smoothstep(.0,.015,sheet)*(1.-smoothstep(.03,.17+.08*n(p*.7),sheet));
  float crest=pow(max(0.,sin(waterDepth*2.3+clock*(.62+storm*.2)+n(p*.06)*5.)),9.)*smoothstep(.10,.45,waterDepth)*(1.-smoothstep(1.4,3.4+storm*2.,waterDepth));
  float broken=crest*smoothstep(.34,.66,foamNoise*.7+n(p*.55-clock*.05)*.45)*(.42+weather*.12+storm*.4);
  water=mix(water,foamLight,clamp(max(edge*lace*.72,broken),0.,.85));
}`.replace(/\n\s*/g,'');
