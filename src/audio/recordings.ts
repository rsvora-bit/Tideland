/** Engines and horns of the trains: real CC0 recordings, cut into loops by `tools/audio/build-train-sounds.mjs`. Authors: public/assets/licenses/train-sounds.md. */
const FILES={diesel:'diesel-idle',dieselWork:'diesel-work',heavyIdle:'heavy-idle',heavyWork:'heavy-work',engineStart:'engine-start',hornHigh:'horn-high',hornLow:'horn-low'} as const;
export type RecordedLoop=keyof typeof FILES;
export const RECORDED=Object.keys(FILES) as RecordedLoop[];
export const isRecorded=(kind:string):kind is RecordedLoop=>kind in FILES;
export const recordingUrl=(kind:RecordedLoop):string=>`${import.meta.env.BASE_URL}assets/audio/trains/${FILES[kind]}.flac`;
