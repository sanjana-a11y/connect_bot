import {
  RegExpMatcher,
  TextCensor,
  asteriskCensorStrategy,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity";

// The matcher handles common evasions (leetspeak, repeated letters, odd
// casing) and avoids false positives on innocent words ("Scunthorpe").
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());

export const MODERATION_REPLY =
  "Let's keep it respectful. I can track your POs, reorder a past one, or add items by ERP code.";

export function containsAbuse(text: string): boolean {
  return matcher.hasMatch(text);
}

/** The text with each abusive word replaced by asterisks, so the transcript never repeats it. */
export function maskAbuse(text: string): string {
  return censor.applyTo(text, matcher.getAllMatches(text));
}
