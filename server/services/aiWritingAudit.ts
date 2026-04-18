/**
 * AI Writing Audit — detect and rewrite AI-isms
 *
 * Based on conorbronsdon/avoid-ai-writing (MIT, v3.3.1)
 * 109-entry word table across 3 tiers, 36 pattern categories,
 * 3 severity levels (P0/P1/P2), 6 context profiles.
 *
 * Two modes:
 *   - detect: flag AI patterns with severity, return issues list
 *   - rewrite: flag + rewrite via LLM with two-pass audit
 */

import { invokeLLM } from "../_core/llm";

// ─── Types ──────────────────────────────────────────────────────────────────────

export type AuditMode = "detect" | "rewrite";
export type ContextProfile = "linkedin" | "blog" | "technical-blog" | "investor-email" | "docs" | "casual";
export type Severity = "P0" | "P1" | "P2";

export interface AuditIssue {
  severity: Severity;
  category: string;
  matchedText: string;
  suggestion: string;
}

export interface AuditResult {
  mode: AuditMode;
  profile: ContextProfile;
  issues: AuditIssue[];
  counts: { p0: number; p1: number; p2: number; total: number };
  rewritten?: string;
  changeSummary?: string;
  secondPassNotes?: string;
}

// ─── Word Tables ────────────────────────────────────────────────────────────────

interface WordEntry {
  find: RegExp;
  label: string;
  replacement: string;
}

/** Tier 1 — Always flag */
const TIER1_WORDS: WordEntry[] = [
  { find: /\bdelve(?:s|d)?\s*(?:into)?\b/gi, label: "delve / delve into", replacement: "explore, dig into, look at" },
  { find: /\blandscape\b/gi, label: "landscape (metaphor)", replacement: "field, space, industry" },
  { find: /\btapestry\b/gi, label: "tapestry", replacement: "(describe the actual complexity)" },
  { find: /\brealm\b/gi, label: "realm", replacement: "area, field, domain" },
  { find: /\bparadigm\b/gi, label: "paradigm", replacement: "model, approach, framework" },
  { find: /\bembark(?:s|ed|ing)?\b/gi, label: "embark", replacement: "start, begin" },
  { find: /\bbeacon\b/gi, label: "beacon", replacement: "(rewrite entirely)" },
  { find: /\btestament\s+to\b/gi, label: "testament to", replacement: "shows, proves, demonstrates" },
  { find: /\brobust\b/gi, label: "robust", replacement: "strong, reliable, solid" },
  { find: /\bcomprehensive\b/gi, label: "comprehensive", replacement: "thorough, complete, full" },
  { find: /\bcutting[- ]edge\b/gi, label: "cutting-edge", replacement: "latest, newest, advanced" },
  { find: /\bleverage(?:s|d)?\b/gi, label: "leverage (verb)", replacement: "use" },
  { find: /\bpivotal\b/gi, label: "pivotal", replacement: "important, key, critical" },
  { find: /\bunderscores?\b/gi, label: "underscores", replacement: "highlights, shows" },
  { find: /\bmeticulous(?:ly)?\b/gi, label: "meticulous(ly)", replacement: "careful, detailed, precise" },
  { find: /\bseamless(?:ly)?\b/gi, label: "seamless(ly)", replacement: "smooth, easy, without friction" },
  { find: /\bgame[- ]chang(?:er|ing)\b/gi, label: "game-changer", replacement: "describe what changed" },
  { find: /\bhits?\s+different(?:ly)?\b/gi, label: "hit differently", replacement: "(say what changed, or cut)" },
  { find: /\butilize(?:s|d)?\b/gi, label: "utilize", replacement: "use" },
  { find: /\bwatershed\s+moment\b/gi, label: "watershed moment", replacement: "turning point, shift" },
  { find: /\bmarking\s+a\s+pivotal\s+moment\b/gi, label: "marking a pivotal moment", replacement: "(state what happened)" },
  { find: /\bthe\s+future\s+looks\s+bright\b/gi, label: "the future looks bright", replacement: "(cut — say something specific)" },
  { find: /\bonly\s+time\s+will\s+tell\b/gi, label: "only time will tell", replacement: "(cut — say something specific)" },
  { find: /\bnestled\b/gi, label: "nestled", replacement: "is located, sits" },
  { find: /\bvibrant\b/gi, label: "vibrant", replacement: "(describe what makes it active)" },
  { find: /\bthriving\b/gi, label: "thriving", replacement: "growing, active" },
  { find: /\bdespite\s+challenges.*?continues?\s+to\s+thrive\b/gi, label: "despite challenges…thrive", replacement: "(name the challenge and response)" },
  { find: /\bshowcasing\b/gi, label: "showcasing", replacement: "showing, demonstrating" },
  { find: /\bdeep\s+dive\b/gi, label: "deep dive", replacement: "look at, examine" },
  { find: /\bdive(?:s)?\s+into\b/gi, label: "dive into", replacement: "look at, examine" },
  { find: /\bunpack(?:s|ed|ing)?\b/gi, label: "unpack", replacement: "explain, break down" },
  { find: /\bbustling\b/gi, label: "bustling", replacement: "busy, active" },
  { find: /\bintricate\b|\bintricacies\b/gi, label: "intricate / intricacies", replacement: "complex, detailed" },
  { find: /\bcomplexities\b/gi, label: "complexities", replacement: "(name the actual complexities)" },
  { find: /\bever[- ]evolving\b/gi, label: "ever-evolving", replacement: "changing, growing" },
  { find: /\benduring\b/gi, label: "enduring", replacement: "lasting, long-running" },
  { find: /\bdaunting\b/gi, label: "daunting", replacement: "hard, difficult" },
  { find: /\bholistic(?:ally)?\b/gi, label: "holistic(ally)", replacement: "complete, full, whole" },
  { find: /\bactionable\b/gi, label: "actionable", replacement: "practical, useful, concrete" },
  { find: /\bimpactful\b/gi, label: "impactful", replacement: "effective, significant" },
  { find: /\blearnings\b/gi, label: "learnings", replacement: "lessons, findings, takeaways" },
  { find: /\bthought\s+leader(?:ship)?\b/gi, label: "thought leader(ship)", replacement: "expert, authority" },
  { find: /\bbest\s+practices\b/gi, label: "best practices", replacement: "what works, proven methods" },
  { find: /\bat\s+its\s+core\b/gi, label: "at its core", replacement: "(cut — just state the thing)" },
  { find: /\bsynerg(?:y|ies)\b/gi, label: "synergy", replacement: "(describe the combined effect)" },
  { find: /\binterplay\b/gi, label: "interplay", replacement: "relationship, connection" },
  { find: /\bin\s+order\s+to\b/gi, label: "in order to", replacement: "to" },
  { find: /\bdue\s+to\s+the\s+fact\s+that\b/gi, label: "due to the fact that", replacement: "because" },
  { find: /\bserves?\s+as\b/gi, label: "serves as", replacement: "is" },
  { find: /\bfeatures\b(?=\s+(?:a|an|the|its|several|many|multiple|various))/gi, label: "features (verb)", replacement: "has, includes" },
  { find: /\bboasts?\b/gi, label: "boasts", replacement: "has" },
  { find: /\bcommence(?:s|d)?\b/gi, label: "commence", replacement: "start, begin" },
  { find: /\bascertain(?:s|ed)?\b/gi, label: "ascertain", replacement: "find out, determine" },
  { find: /\bendeavou?r\b/gi, label: "endeavor", replacement: "effort, attempt, try" },
  { find: /\bsymphony\b/gi, label: "symphony (metaphor)", replacement: "(describe the coordination)" },
  { find: /\bembrace(?:s|d)?\b(?=\s+(?:a|an|the|this|new|modern|digital))/gi, label: "embrace (metaphor)", replacement: "adopt, accept, use" },
];

/** Tier 2 — Flag when 2+ appear in same paragraph */
const TIER2_WORDS: WordEntry[] = [
  { find: /\bharness(?:es|ed|ing)?\b/gi, label: "harness", replacement: "use, take advantage of" },
  { find: /\bnavigate?\b|\bnavigating\b/gi, label: "navigate", replacement: "work through, handle" },
  { find: /\bfoster(?:s|ed|ing)?\b/gi, label: "foster", replacement: "encourage, support, build" },
  { find: /\belevate(?:s|d)?\b/gi, label: "elevate", replacement: "improve, raise, strengthen" },
  { find: /\bunleash(?:es|ed)?\b/gi, label: "unleash", replacement: "release, enable, unlock" },
  { find: /\bstreamline(?:s|d)?\b/gi, label: "streamline", replacement: "simplify, speed up" },
  { find: /\bempower(?:s|ed|ing)?\b/gi, label: "empower", replacement: "enable, let, allow" },
  { find: /\bbolster(?:s|ed)?\b/gi, label: "bolster", replacement: "support, strengthen" },
  { find: /\bspearhead(?:s|ed)?\b/gi, label: "spearhead", replacement: "lead, drive, run" },
  { find: /\bresonate(?:s)?\b|\bresonates?\s+with\b/gi, label: "resonate", replacement: "connect with, appeal to" },
  { find: /\brevolutionize(?:s|d)?\b/gi, label: "revolutionize", replacement: "change, transform" },
  { find: /\bfacilitate(?:s|d)?\b/gi, label: "facilitate", replacement: "enable, help, allow" },
  { find: /\bunderpin(?:s|ned)?\b/gi, label: "underpin", replacement: "support, form the basis of" },
  { find: /\bnuanced\b/gi, label: "nuanced", replacement: "specific, subtle, detailed" },
  { find: /\bcrucial\b/gi, label: "crucial", replacement: "important, key, necessary" },
  { find: /\bmultifaceted\b/gi, label: "multifaceted", replacement: "(describe the facets)" },
  { find: /\becosystem\b/gi, label: "ecosystem (metaphor)", replacement: "system, community, network" },
  { find: /\bmyriad\b/gi, label: "myriad", replacement: "many, numerous" },
  { find: /\bplethora\b/gi, label: "plethora", replacement: "many, a lot of" },
  { find: /\bencompass(?:es|ed)?\b/gi, label: "encompass", replacement: "include, cover, span" },
  { find: /\bcatalyze(?:s|d)?\b/gi, label: "catalyze", replacement: "start, trigger, accelerate" },
  { find: /\breimagine(?:s|d)?\b/gi, label: "reimagine", replacement: "rethink, redesign" },
  { find: /\bgalvanize(?:s|d)?\b/gi, label: "galvanize", replacement: "motivate, rally, push" },
  { find: /\baugment(?:s|ed)?\b/gi, label: "augment", replacement: "add to, expand" },
  { find: /\bcultivate(?:s|d)?\b/gi, label: "cultivate", replacement: "build, develop, grow" },
  { find: /\billuminate(?:s|d)?\b/gi, label: "illuminate", replacement: "clarify, explain, show" },
  { find: /\belucidate(?:s|d)?\b/gi, label: "elucidate", replacement: "explain, clarify" },
  { find: /\bjuxtapose(?:s|d)?\b/gi, label: "juxtapose", replacement: "compare, contrast" },
  { find: /\bparadigm[- ]shifting\b/gi, label: "paradigm-shifting", replacement: "(describe what shifted)" },
  { find: /\btransformative\b|\btransformation\b/gi, label: "transformative", replacement: "(describe what changed)" },
  { find: /\bcornerstone\b/gi, label: "cornerstone", replacement: "foundation, basis, key part" },
  { find: /\bparamount\b/gi, label: "paramount", replacement: "most important, top priority" },
  { find: /\bpoised\s+(?:to|for)\b/gi, label: "poised (to)", replacement: "ready, set, about to" },
  { find: /\bburgeoning\b/gi, label: "burgeoning", replacement: "growing, emerging" },
  { find: /\bnascent\b/gi, label: "nascent", replacement: "new, early-stage" },
  { find: /\bquintessential\b/gi, label: "quintessential", replacement: "typical, classic, defining" },
  { find: /\boverarching\b/gi, label: "overarching", replacement: "main, central, broad" },
  { find: /\bunderpinning(?:s)?\b/gi, label: "underpinnings", replacement: "basis, foundation" },
];

/** Tier 3 — Flag only at high density */
const TIER3_WORDS: WordEntry[] = [
  { find: /\bsignificant(?:ly)?\b/gi, label: "significant(ly)", replacement: "replace with specifics" },
  { find: /\binnovati(?:ve|on)\b/gi, label: "innovative/innovation", replacement: "describe what is new" },
  { find: /\beffective(?:ly)?\b/gi, label: "effective(ly)", replacement: "say how or cite a metric" },
  { find: /\bdynamic(?:s)?\b/gi, label: "dynamic(s)", replacement: "name the forces or changes" },
  { find: /\bscalable?\b|\bscalability\b/gi, label: "scalable/scalability", replacement: "describe what scales" },
  { find: /\bcompelling\b/gi, label: "compelling", replacement: "say why it compels" },
  { find: /\bunprecedented\b/gi, label: "unprecedented", replacement: "name the precedent it breaks" },
  { find: /\bexceptional(?:ly)?\b/gi, label: "exceptional(ly)", replacement: "cite what makes it an exception" },
  { find: /\bremarkable?\b|\bremarkably\b/gi, label: "remarkable/remarkably", replacement: "say what is worth remarking on" },
  { find: /\bsophisticated\b/gi, label: "sophisticated", replacement: "describe the sophistication" },
  { find: /\binstrumental\b/gi, label: "instrumental", replacement: "say what role it played" },
  { find: /\bworld[- ]class\b|\bstate[- ]of[- ]the[- ]art\b|\bbest[- ]in[- ]class\b/gi, label: "world-class/state-of-the-art", replacement: "cite a benchmark" },
];

// ─── Pattern Detectors ──────────────────────────────────────────────────────────

interface PatternDef {
  category: string;
  severity: Severity;
  find: RegExp;
  suggestion: string;
}

const PATTERNS: PatternDef[] = [
  // P0 — Credibility killers
  { category: "Cutoff disclaimer", severity: "P0", find: /as of my last (?:update|training|knowledge)/gi, suggestion: "Remove model limitation leak" },
  { category: "Cutoff disclaimer", severity: "P0", find: /while specific details are limited/gi, suggestion: "Remove — find the info or cut" },
  { category: "Cutoff disclaimer", severity: "P0", find: /I don'?t have access to real[- ]time data/gi, suggestion: "Remove model limitation" },
  { category: "Chatbot artifact", severity: "P0", find: /I hope this helps!?/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /Certainly!/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /Absolutely!/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /Great question!/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /Feel free to reach out/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /Let me know if you need anything else/gi, suggestion: "Remove chatbot tic" },
  { category: "Chatbot artifact", severity: "P0", find: /In this article,?\s+we will explore/gi, suggestion: "Remove AI meta-narration" },
  { category: "Chatbot artifact", severity: "P0", find: /Let'?s dive in!?/gi, suggestion: "Remove AI opener" },
  { category: "Sycophantic tone", severity: "P0", find: /Excellent point!/gi, suggestion: "Remove sycophancy" },
  { category: "Sycophantic tone", severity: "P0", find: /You'?re absolutely right!/gi, suggestion: "Remove sycophancy" },
  { category: "Sycophantic tone", severity: "P0", find: /That'?s a really insightful observation/gi, suggestion: "Remove sycophancy" },
  { category: "Vague attribution", severity: "P0", find: /\bexperts?\s+believe\b/gi, suggestion: "Name the expert or drop the attribution" },
  { category: "Vague attribution", severity: "P0", find: /\bstudies?\s+show\b/gi, suggestion: "Cite the study" },
  { category: "Vague attribution", severity: "P0", find: /\bresearch\s+suggests?\b/gi, suggestion: "Cite the research" },
  { category: "Vague attribution", severity: "P0", find: /\bindustry\s+leaders?\s+agree\b/gi, suggestion: "Name the leader" },
  { category: "Significance inflation", severity: "P0", find: /marking\s+a\s+(?:pivotal|watershed|historic)\s+moment\s+in\s+the\s+(?:evolution|history|development)\s+of/gi, suggestion: "State what happened — let reader judge significance" },
  { category: "Acknowledgment loop", severity: "P0", find: /You'?re asking about\b/gi, suggestion: "Remove — just answer" },
  { category: "Acknowledgment loop", severity: "P0", find: /To answer your question\b/gi, suggestion: "Remove — just answer" },
  { category: "Reasoning chain artifact", severity: "P0", find: /Let me think step by step/gi, suggestion: "Remove chain-of-thought leak" },
  { category: "Reasoning chain artifact", severity: "P0", find: /Breaking this down\b/gi, suggestion: "Remove reasoning scaffold" },
  { category: "Reasoning chain artifact", severity: "P0", find: /To approach this systematically/gi, suggestion: "Remove reasoning scaffold" },
  { category: "Reasoning chain artifact", severity: "P0", find: /Here'?s my thought process/gi, suggestion: "Remove reasoning scaffold" },

  // P1 — Obvious AI smell
  { category: "Template phrase", severity: "P1", find: /a\s+\w+\s+step\s+(?:towards?|forward\s+for)\b/gi, suggestion: "Describe the specific capability or outcome" },
  { category: "Template phrase", severity: "P1", find: /Whether you'?re\s+\w+\s+or\s+\w+/gi, suggestion: "False breadth — pick the actual audience" },
  { category: "Template phrase", severity: "P1", find: /I recently had the pleasure of/gi, suggestion: "Just say what happened" },
  { category: "Let's construction", severity: "P1", find: /\bLet'?s\s+(?:explore|take\s+a\s+look|break\s+this\s+down|examine|consider|discuss)\b/gi, suggestion: "Remove false-collaborative opener — start with the point" },
  { category: "Formulaic opening", severity: "P1", find: /In the rapidly evolving (?:world|landscape|field) of/gi, suggestion: "Lead with the news or insight, not broad context" },
  { category: "Formulaic opening", severity: "P1", find: /In today'?s\s+\w+/gi, suggestion: "Cut or state specific context" },
  { category: "Formulaic opening", severity: "P1", find: /In an era where\b/gi, suggestion: "Cut or state specific context" },
  { category: "Transition phrase", severity: "P1", find: /\bMoreover\b/gi, suggestion: "Use 'and', 'also', or restructure" },
  { category: "Transition phrase", severity: "P1", find: /\bFurthermore\b/gi, suggestion: "Use 'and', 'also', or restructure" },
  { category: "Transition phrase", severity: "P1", find: /\bAdditionally\b/gi, suggestion: "Use 'and', 'also', or restructure" },
  { category: "Filler phrase", severity: "P1", find: /It is important to note that\b/gi, suggestion: "Just state it" },
  { category: "Filler phrase", severity: "P1", find: /It'?s worth noting that\b/gi, suggestion: "Just state it" },
  { category: "Filler phrase", severity: "P1", find: /\bNotably\b/gi, suggestion: "Just state the fact" },
  { category: "Filler phrase", severity: "P1", find: /The reality is that\b/gi, suggestion: "Just state the claim" },
  { category: "Filler phrase", severity: "P1", find: /\bIn terms of\b/gi, suggestion: "Rewrite directly" },
  { category: "Hollow intensifier", severity: "P1", find: /\bgenuine(?:ly)?\b/gi, suggestion: "Cut — just state the fact" },
  { category: "Hollow intensifier", severity: "P1", find: /\btruly\b/gi, suggestion: "Cut" },
  { category: "Hollow intensifier", severity: "P1", find: /\bquite frankly\b/gi, suggestion: "Cut" },
  { category: "Hollow intensifier", severity: "P1", find: /\bto be honest\b/gi, suggestion: "Cut" },
  { category: "Hollow intensifier", severity: "P1", find: /\blet'?s be clear\b/gi, suggestion: "Cut" },
  { category: "Hedging", severity: "P1", find: /\bcould potentially\b/gi, suggestion: "Make the point directly" },
  { category: "Hedging", severity: "P1", find: /\bit'?s important to note that\b/gi, suggestion: "Just state it" },
  { category: "Reader-steering frame", severity: "P1", find: /Here'?s what'?s interesting/gi, suggestion: "Let content signal its own importance" },
  { category: "Reader-steering frame", severity: "P1", find: /Here'?s what caught my eye/gi, suggestion: "Let content signal its own importance" },
  { category: "Reader-steering frame", severity: "P1", find: /Here'?s what stood out/gi, suggestion: "Let content signal its own importance" },
  { category: "Emotional flatline", severity: "P1", find: /What surprised me most\b/gi, suggestion: "Show, don't tell — let the content convey surprise" },
  { category: "Emotional flatline", severity: "P1", find: /I was fascinated to discover\b/gi, suggestion: "Present the thing directly" },
  { category: "Emotional flatline", severity: "P1", find: /What struck me was\b/gi, suggestion: "Present the thing directly" },
  { category: "Novelty inflation", severity: "P1", find: /the failure mode nobody'?s naming/gi, suggestion: "Assume it is not novel — frame accordingly" },
  { category: "Novelty inflation", severity: "P1", find: /what nobody tells you about/gi, suggestion: "Remove engagement-bait framing" },
  { category: "Confidence calibration", severity: "P1", find: /\bInterestingly\b/gi, suggestion: "Let the fact speak for itself" },
  { category: "Confidence calibration", severity: "P1", find: /\bSurprisingly\b/gi, suggestion: "Let the fact speak for itself" },
  { category: "Confidence calibration", severity: "P1", find: /\bImportantly\b/gi, suggestion: "Let the fact speak for itself" },
  { category: "Confidence calibration", severity: "P1", find: /\bUndoubtedly\b/gi, suggestion: "Let the fact speak for itself" },
  { category: "Confidence calibration", severity: "P1", find: /\bWithout a doubt\b/gi, suggestion: "Let the fact speak for itself" },

  // P2 — Stylistic polish
  { category: "Generic conclusion", severity: "P2", find: /\bOne thing is certain\b/gi, suggestion: "Cut — make the conclusion specific" },
  { category: "Generic conclusion", severity: "P2", find: /\bAs we move forward\b/gi, suggestion: "Cut — filler disguised as conclusion" },
  { category: "Generic conclusion", severity: "P2", find: /\bIn conclusion\b/gi, suggestion: "Your conclusion should be obvious" },
  { category: "Generic conclusion", severity: "P2", find: /\bIn summary\b/gi, suggestion: "Your conclusion should be obvious" },
  { category: "Generic conclusion", severity: "P2", find: /\bTo summarize\b/gi, suggestion: "Your conclusion should be obvious" },
  { category: "Transition phrase", severity: "P2", find: /\bWhen it comes to\b/gi, suggestion: "Talk about the thing directly" },
  { category: "Transition phrase", severity: "P2", find: /\bAt the end of the day\b/gi, suggestion: "Cut" },
  { category: "Transition phrase", severity: "P2", find: /\bThat (?:being )?said\b/gi, suggestion: "Use 'but' or 'however'" },
  { category: "Rhetorical question", severity: "P2", find: /But what does this mean for\b/gi, suggestion: "If you know the answer, just say it" },
  { category: "Rhetorical question", severity: "P2", find: /So why should you care\?/gi, suggestion: "Just explain why it matters" },
  { category: "Rhetorical question", severity: "P2", find: /What'?s next\?/gi, suggestion: "State what is next" },
  { category: "False concession", severity: "P2", find: /While\s+\w+\s+is\s+impressive,?\s+\w+\s+remains?\s+a\s+challenge/gi, suggestion: "Make both halves specific or pick a side" },
  { category: "Promotional language", severity: "P2", find: /a vibrant hub of\b/gi, suggestion: "Replace with plain description" },
  { category: "Numbered list inflation", severity: "P2", find: /(?:Three|Four|Five|Six|Seven)\s+key\s+takeaways/gi, suggestion: "Only use numbered lists for genuinely discrete items" },
  { category: "Worth-verbing", severity: "P1", find: /\bworth\s+(?:reading|paying\s+attention\s+to|a\s+look|exploring|checking\s+out|your\s+time)\b/gi, suggestion: "Say why it matters instead of generic endorsement" },
];

// ─── Em dash detector ───────────────────────────────────────────────────────────

function countEmDashes(text: string): number {
  const emDash = (text.match(/\u2014/g) || []).length;
  const doubleDash = (text.match(/--/g) || []).length;
  return emDash + doubleDash;
}

// ─── Profile tolerance ──────────────────────────────────────────────────────────

type RuleAction = "strict" | "relaxed" | "skip" | "extra-strict" | "p0-only";

const PROFILE_OVERRIDES: Record<ContextProfile, Partial<Record<string, RuleAction>>> = {
  linkedin: {
    "Em dash": "relaxed", "Bold overuse": "relaxed", "Emoji": "relaxed",
    "Excessive bullets": "skip", "Transition phrase": "skip",
    "Uniform paragraph length": "skip", "Numbered list inflation": "relaxed",
    "Rhetorical question": "relaxed", "Generic conclusion": "skip",
    "Promotional language": "relaxed", "Copula avoidance": "skip",
  },
  blog: {},
  "technical-blog": {
    "Excessive bullets": "relaxed", "Hedging": "relaxed", "Copula avoidance": "relaxed",
  },
  "investor-email": {
    "Promotional language": "extra-strict", "Significance inflation": "extra-strict",
    "Generic conclusion": "extra-strict",
  },
  docs: {
    "Em dash": "relaxed", "Bold overuse": "relaxed", "Emoji": "skip",
    "Excessive bullets": "skip", "Copula avoidance": "skip",
    "Uniform paragraph length": "relaxed", "Significance inflation": "relaxed",
    "Generic conclusion": "skip",
  },
  casual: {
    "Em dash": "skip", "Bold overuse": "skip", "Emoji": "skip",
    "Excessive bullets": "skip", "Transition phrase": "skip",
    "Copula avoidance": "skip", "Uniform paragraph length": "skip",
    "Numbered list inflation": "skip", "Rhetorical question": "skip",
    "Generic conclusion": "skip", "Promotional language": "skip",
  },
};

// ─── Profile auto-detection ─────────────────────────────────────────────────────

export function detectProfile(text: string): ContextProfile {
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 300 && /#\w+|@\w+/.test(text)) return "linkedin";
  if (/```|`[^`]+`|API|endpoint|SDK|function\s*\(/.test(text)) return "technical-blog";
  if (/^(?:Hi|Dear|Hello)\s+\w+/i.test(text) && /investor|fundrais|round|valuation/i.test(text)) return "investor-email";
  if (/step[- ]by[- ]step|README|parameter|usage:|install/i.test(text)) return "docs";
  return "blog";
}

// ─── Core Audit Logic ───────────────────────────────────────────────────────────

function shouldSkip(category: string, profile: ContextProfile): boolean {
  const overrides = PROFILE_OVERRIDES[profile];
  const action = overrides[category];
  return action === "skip";
}

function runLocalAudit(text: string, profile: ContextProfile): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const paragraphs = text.split(/\n\n+/);

  // ── Tier 1 words (always flag) ──
  if (!shouldSkip("Word table", profile)) {
    for (const entry of TIER1_WORDS) {
      // Technical-blog exceptions
      if (profile === "technical-blog" && /robust|comprehensive|seamless|ecosystem|leverage|facilitate|underpin|streamline/i.test(entry.label)) continue;
      const matches = text.match(entry.find);
      if (matches) {
        for (const m of matches) {
          issues.push({ severity: "P1", category: "Tier 1 word", matchedText: m, suggestion: `Replace "${entry.label}" with: ${entry.replacement}` });
        }
      }
    }
  }

  // ── Tier 2 words (flag when 2+ in same paragraph) ──
  if (!shouldSkip("Word table", profile)) {
    for (const para of paragraphs) {
      const tier2Hits: { entry: WordEntry; match: string }[] = [];
      for (const entry of TIER2_WORDS) {
        if (profile === "technical-blog" && /ecosystem|facilitate|underpin|streamline/i.test(entry.label)) continue;
        const m = para.match(entry.find);
        if (m) tier2Hits.push({ entry, match: m[0] });
      }
      if (tier2Hits.length >= 2) {
        for (const hit of tier2Hits) {
          issues.push({ severity: "P1", category: "Tier 2 cluster", matchedText: hit.match, suggestion: `Replace "${hit.entry.label}" with: ${hit.entry.replacement}` });
        }
      }
    }
  }

  // ── Tier 3 words (flag by density) ──
  if (!shouldSkip("Word table", profile)) {
    const wordCount = text.split(/\s+/).length;
    for (const entry of TIER3_WORDS) {
      const matches = text.match(entry.find);
      if (matches && matches.length / wordCount > 0.03) {
        issues.push({ severity: "P2", category: "Tier 3 density", matchedText: `"${entry.label}" appears ${matches.length}x in ${wordCount} words`, suggestion: entry.replacement });
      }
    }
  }

  // ── Pattern detectors ──
  for (const pat of PATTERNS) {
    if (shouldSkip(pat.category, profile)) continue;
    const matches = text.match(pat.find);
    if (matches) {
      for (const m of matches) {
        issues.push({ severity: pat.severity, category: pat.category, matchedText: m, suggestion: pat.suggestion });
      }
    }
  }

  // ── Em dash check ──
  if (!shouldSkip("Em dash", profile)) {
    const emCount = countEmDashes(text);
    const wordCount = text.split(/\s+/).length;
    const maxAllowed = profile === "linkedin" ? 2 : Math.max(1, Math.floor(wordCount / 1000));
    if (emCount > maxAllowed) {
      issues.push({ severity: "P1", category: "Em dash overuse", matchedText: `${emCount} em dashes in ${wordCount} words (max ${maxAllowed})`, suggestion: "Replace with commas, periods, or rewrite as two sentences" });
    }
  }

  return issues;
}

// ─── LLM Rewrite ────────────────────────────────────────────────────────────────

const REWRITE_SYSTEM_PROMPT = `You are an expert writing editor specialising in removing AI writing patterns ("AI-isms") from text.

You follow the avoid-ai-writing methodology (v3.3.1):
- Replace Tier 1 words on sight (delve, leverage, robust, comprehensive, seamless, etc.)
- Flag Tier 2 words when they cluster in the same paragraph
- Remove chatbot artifacts, sycophantic tone, reasoning chain leaks
- Cut filler phrases, hollow intensifiers, hedging
- Replace vague attributions with specific citations or remove them
- Vary sentence and paragraph length — break the AI metronomic rhythm
- Use plain, direct language. Default to "is" and "has" over fancy copula substitutes
- Preserve all factual content, names, dates, numbers, and technical details exactly
- Use British English spelling conventions

CRITICAL: Return ONLY the rewritten text. No explanations, no commentary, no section headers.`;

export async function auditText(
  text: string,
  mode: AuditMode = "detect",
  profile?: ContextProfile,
): Promise<AuditResult> {
  const resolvedProfile = profile || detectProfile(text);
  const issues = runLocalAudit(text, resolvedProfile);

  const counts = {
    p0: issues.filter(i => i.severity === "P0").length,
    p1: issues.filter(i => i.severity === "P1").length,
    p2: issues.filter(i => i.severity === "P2").length,
    total: issues.length,
  };

  if (mode === "detect") {
    return { mode, profile: resolvedProfile, issues, counts };
  }

  // ── Rewrite mode ──
  const issuesSummary = issues.map(i => `- [${i.severity}] ${i.category}: "${i.matchedText}" → ${i.suggestion}`).join("\n");

  const userPrompt = `The following text has ${counts.total} AI writing issues detected (${counts.p0} P0, ${counts.p1} P1, ${counts.p2} P2).

Issues found:
${issuesSummary}

Context profile: ${resolvedProfile}

Please rewrite the following text to fix all identified issues while preserving the original meaning, structure, and all factual content:

---
${text}
---`;

  let rewritten = text;
  let changeSummary = "";
  let secondPassNotes = "";

  try {
    const resp = await invokeLLM({
      messages: [
        { role: "system", content: REWRITE_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    });
    const rawContent = resp.choices?.[0]?.message?.content;
    rewritten = (typeof rawContent === "string" ? rawContent.trim() : text);

    // Generate change summary
    const summaryResp = await invokeLLM({
      messages: [
        { role: "system", content: "You are a writing editor. Briefly list the major changes made between the original and rewritten versions. Be concise — 3-5 bullet points max. Return only the summary." },
        { role: "user", content: `Original:\n${text}\n\nRewritten:\n${rewritten}` },
      ],
    });
    const summaryContent = summaryResp.choices?.[0]?.message?.content;
    changeSummary = (typeof summaryContent === "string" ? summaryContent.trim() : "");

    // Second pass — check the rewrite for surviving patterns
    const secondPassIssues = runLocalAudit(rewritten, resolvedProfile);
    if (secondPassIssues.length > 0) {
      const secondPassPrompt = `The rewritten text still has ${secondPassIssues.length} surviving AI patterns:
${secondPassIssues.map(i => `- [${i.severity}] ${i.category}: "${i.matchedText}"`).join("\n")}

Fix these remaining issues in the text below. Return ONLY the corrected text:

---
${rewritten}
---`;

      const secondResp = await invokeLLM({
        messages: [
          { role: "system", content: REWRITE_SYSTEM_PROMPT },
          { role: "user", content: secondPassPrompt },
        ],
      });
      const secondRaw = secondResp.choices?.[0]?.message?.content;
      const secondRewrite = typeof secondRaw === "string" ? secondRaw.trim() : undefined;
      if (secondRewrite) {
        secondPassNotes = `Second pass fixed ${secondPassIssues.length} surviving patterns: ${secondPassIssues.map(i => i.category).join(", ")}`;
        rewritten = secondRewrite;
      }
    } else {
      secondPassNotes = "Second pass: clean — no surviving AI patterns detected.";
    }
  } catch (err: any) {
    changeSummary = `Rewrite failed: ${err.message}. Returning original text with issues flagged.`;
    rewritten = text;
  }

  return {
    mode,
    profile: resolvedProfile,
    issues,
    counts,
    rewritten,
    changeSummary,
    secondPassNotes,
  };
}

/**
 * Quick helper for pipeline integration — rewrites text and returns the clean version.
 * Returns original text if no issues found or if rewrite fails.
 */
export async function cleanAiWriting(text: string, profile?: ContextProfile): Promise<string> {
  if (!text || text.trim().length < 50) return text; // Skip very short text
  const result = await auditText(text, "rewrite", profile);
  return result.rewritten || text;
}
