export type ReadingVoice = Pick<SpeechSynthesisVoice, "name" | "lang" | "localService" | "default">;

/** Prefer enhanced native voices over the first (often legacy) system voice. */
export function selectEnglishVoice<T extends ReadingVoice>(voices: T[]): T | undefined {
  const score = (voice: ReadingVoice) => {
    const name = voice.name.toLowerCase();
    return (/natural|neural|premium|enhanced/.test(name) ? 100 : 0)
      + (/google|aria|jenny|guy|samantha|ava|serena|daniel/.test(name) ? 30 : 0)
      + (/^en[-_]US$/i.test(voice.lang) ? 10 : 0)
      + (!voice.localService ? 5 : 0) + (voice.default ? 1 : 0);
  };
  return voices.filter((voice) => /^en(?:[-_]|$)/i.test(voice.lang))
    .sort((a, b) => score(b) - score(a))[0];
}

/** Keep sentence punctuation and line pauses; never read blank identifiers aloud. */
export function englishSpeechParts(text: string): string[] {
  return text
    .replace(/\[img:[^\]]*\]/g, " ")
    .replace(/_{2,}\s*(?:\(\d+(?:\.\d+)?\)\s*)?_{0,}/g, " … ")
    .replace(/\*\*|[{}^]/g, "")
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}