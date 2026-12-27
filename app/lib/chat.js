// Hides swearing, links, email addresses and long numbers in chat.
import { RegExpMatcher, TextCensor, asteriskCensorStrategy, englishDataset, englishRecommendedTransformers } from "obscenity";

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());
const HIDDEN = [/\b(?:https?:\/\/|www\.)\S+/gi, /\S+@\S+\.\S+/g, /\b[\w-]+\s?(?:\.|\(dot\)|\bdot\b)\s?(?:com|gg|net|org|io|me|co|xyz|app|tv|link)\b\S*/gi, /(?:\d[\s().-]*){7,}/g];

export function cleanChat(text) {
  const plain = HIDDEN.reduce((t, r) => t.replace(r, "####"), text.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " "));
  return censor.applyTo(plain, matcher.getAllMatches(plain));
}
