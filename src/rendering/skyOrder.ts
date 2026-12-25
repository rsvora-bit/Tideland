/** The sky and the distant massif are drawn after the solid world, so they cost nothing where land covers them. */
export const SKY_ORDER=40;
/** Put behind everything the camera can see: whatever wrote depth stays in front, as when the sky was painted first. */
export const FARTHEST='gl_Position.z=gl_Position.w*.999999;';
