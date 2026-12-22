/** What the player typed into World seed: a number is used as it is, any other text becomes a number, and nothing means a random island. */
export function parseWorldSeed(text:string):number|undefined{
  const value=text.trim();if(!value)return undefined;const number=Number(value);if(Number.isSafeInteger(Math.floor(number)))return Math.floor(number);
  let hash=2166136261;for(const char of value.toLowerCase())hash=Math.imul(hash^char.codePointAt(0)!,16777619)>>>0;return hash%1_000_000_000;
}
