import { describe, expect, it } from "vitest";
import { englishSpeechParts, selectEnglishVoice } from "@/lib/english-speech";

const voice = (name: string, lang = "en-US") => ({ name, lang, localService: true, default: false });
describe("natural English speech", () => {
  it("prefers natural English over legacy voices and never selects Thai", () => {
    const natural = voice("Microsoft Jenny Online (Natural)");
    expect(selectEnglishVoice([voice("Thai Natural", "th-TH"), voice("Microsoft David"), natural])).toBe(natural);
  });
  it("keeps native British English if it is the only English voice", () => {
    const british = voice("Daniel", "en-GB");
    expect(selectEnglishVoice([voice("Thai", "th-TH"), british])).toBe(british);
    expect(selectEnglishVoice([voice("Thai", "th-TH")])).toBeUndefined();
  });
  it("preserves dialogue pauses and punctuation without pronouncing numbered blanks", () => {
    expect(englishSpeechParts("Jane: You look worried. ____(1)____?\nJoy: I have a presentation. [img:q1]"))
      .toEqual(["Jane: You look worried. … ?", "Joy: I have a presentation."]);
  });
});