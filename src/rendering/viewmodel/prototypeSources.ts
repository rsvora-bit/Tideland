import armsUrl from './assets/fp_arms_proto.glb?url';
import hatchetUrl from './assets/stone_hatchet_proto.glb?url';
import pickaxeUrl from './assets/stone_pickaxe_proto.glb?url';
import rockUrl from './assets/held_rock_proto.glb?url';
import torchUrl from './assets/hand_torch_proto.glb?url';
import hammerUrl from './assets/builders_hammer_proto.glb?url';
import bowUrl from './assets/hunting_bow_proto.glb?url';
import spearUrl from './assets/field_spear_proto.glb?url';
import revolverUrl from './assets/salvage_revolver_proto.glb?url';

/** CP03 prototype models. Only the QA comparison loads them; production builds do not contain them. */
export const PROTOTYPE_URLS=[armsUrl,hatchetUrl,pickaxeUrl,rockUrl,torchUrl,hammerUrl,bowUrl,spearUrl,revolverUrl] as const;
