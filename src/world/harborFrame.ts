/**
 * The Harbor in the frame of its site: x along the shore, z out to sea, height 0 = the quay. The yard ends at QUAY, a pier leads to the head, and the freighter lies before that.
 * Built by tools/world-art/build_harbor_v22.py; docs/v0.22/HARBOR.md.
 */
export const HARBOR={LEVEL:2.6,HALF_X:34,BACK:-26,QUAY:16,PIER:4.5,HEAD:[62,72.6],HEAD_X:26,SHIP:82,/** Levelled ground: its middle, the flat part and the slope around it. */YARD_Z:-8,INNER:36,OUTER:58,GATE:-26,NO_BUILD:44,/** Water under the hull at the pier, and along the way in and out. */DEEP:5.4,LANE:5.0,FROM_START:200,FROM_PLACES:150} as const;
