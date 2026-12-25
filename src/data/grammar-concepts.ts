import type { GrammarCategory, GrammarConcept } from "../types/index.js";
import { CORE_GRAMMAR_CONCEPTS } from "./grammar-core-concepts.js";
import { PARTICLE_GRAMMAR_CONCEPTS } from "./grammar-particle-concepts.js";

export const GRAMMAR_CATEGORY_LABELS: Record<GrammarCategory, string> = {
  foundations: "1. Foundations",
  "verbs-questions": "2. Core Verbs, Negation & Questions",
  "nouns-connectors": "3. Nouns, Classifiers & Connectors",
  "location-aspect": "4. Location, Aspect & Modals",
  particles: "5. Sentence-Final Particles",
};

export const GRAMMAR_CATEGORY_ORDER: GrammarCategory[] = [
  "foundations",
  "verbs-questions",
  "nouns-connectors",
  "location-aspect",
  "particles",
];

export const GRAMMAR_CONCEPTS: GrammarConcept[] = [
  ...CORE_GRAMMAR_CONCEPTS,
  ...PARTICLE_GRAMMAR_CONCEPTS,
];
