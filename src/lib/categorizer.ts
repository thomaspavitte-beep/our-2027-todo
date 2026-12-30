import type { Assignee, Bucket, Category, HouseholdSettings } from '../types';
import { addDaysIso, getNextWeekdayIso, nextWeekendIso, toIsoDate, todayIso } from './dates';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'our',
  'into',
  'out',
  'get',
  'need',
  'needs',
  'make',
  'new',
  'old',
  'some',
  'about',
  'before',
  'after',
  'check',
  'find',
  'start',
  'more',
  'very',
  'just',
  'also',
  'then',
  'when',
  'what',
  'will',
  'have',
  'has',
  'can',
  'all',
  'are',
  'for',
  'not',
  'but',
  'you',
  'your',
  'off',
  'over',
  'back',
  'down',
  'next',
  'week',
  'month',
  'today',
  'tomorrow',
]);

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemSimple(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

export interface AutoCategoryResult {
  categoryId: string;
  source: 'learned' | 'keyword' | 'fallback';
  matchedKeyword?: string;
}

export function suggestCategory(
  text: string,
  categories: Category[],
  learnedKeywords: Record<string, string>
): AutoCategoryResult {
  const normalized = normalizeText(text);
  const fallbackId = categories.find((c) => c.id === 'general')?.id ?? categories[0]?.id ?? 'general';

  if (!normalized) {
    return { categoryId: fallbackId, source: 'fallback' };
  }

  const words = normalized.split(' ').filter(Boolean);
  const stemmedWords = new Set(words.map(stemSimple));
  const padded = ` ${normalized} `;

  const validCategoryIds = new Set(categories.map((c) => c.id));
  const scores: Record<string, { score: number; matched: string; source: 'learned' | 'keyword' }> = {};

  const addScore = (
    catId: string,
    points: number,
    matched: string,
    source: 'learned' | 'keyword'
  ) => {
    if (!validCategoryIds.has(catId)) return;
    const prev = scores[catId];
    if (!prev) {
      scores[catId] = { score: points, matched, source };
    } else {
      prev.score += points;
      if (source === 'learned') prev.source = 'learned';
      if (matched.length > prev.matched.length) prev.matched = matched;
    }
  };

  // 1. Check user-learned keywords (highest priority)
  for (const [phrase, catId] of Object.entries(learnedKeywords)) {
    const cleanPhrase = normalizeText(phrase);
    if (!cleanPhrase) continue;
    if (cleanPhrase.includes(' ')) {
      if (padded.includes(` ${cleanPhrase} `)) {
        addScore(catId, 12, cleanPhrase, 'learned');
      }
    } else if (words.includes(cleanPhrase) || stemmedWords.has(stemSimple(cleanPhrase))) {
      addScore(catId, 8, cleanPhrase, 'learned');
    }
  }

  // 2. Check category keyword lists
  for (const cat of categories) {
    for (const kw of cat.keywords) {
      const cleanKw = normalizeText(kw);
      if (!cleanKw) continue;
      if (cleanKw.includes(' ')) {
        if (padded.includes(` ${cleanKw} `)) {
          addScore(cat.id, 6, cleanKw, 'keyword');
        }
      } else {
        if (words.includes(cleanKw)) {
          addScore(cat.id, 4, cleanKw, 'keyword');
        } else if (stemmedWords.has(stemSimple(cleanKw))) {
          addScore(cat.id, 3, cleanKw, 'keyword');
        }
      }
    }
  }

  let bestCatId = fallbackId;
  let bestScore = 0;
  let bestMatch: string | undefined;
  let bestSource: 'learned' | 'keyword' | 'fallback' = 'fallback';

  for (const [catId, data] of Object.entries(scores)) {
    if (data.score > bestScore) {
      bestScore = data.score;
      bestCatId = catId;
      bestMatch = data.matched;
      bestSource = data.source;
    }
  }

  return {
    categoryId: bestCatId,
    source: bestSource,
    matchedKeyword: bestMatch,
  };
}

/**
 * Extracts memorable keywords from a task title when a user manually overrides its category.
 * Keeps up to 3 most descriptive words so future similar tasks sort automatically.
 */
export function extractLearnableKeywords(title: string): string[] {
  const words = normalizeText(title)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const unique = Array.from(new Set(words.map(stemSimple)));
  return unique.slice(0, 3);
}

export interface ParsedQuickAdd {
  cleanTitle: string;
  detectedAssignee: Assignee | null;
  detectedDueDate: string | null;
  detectedBucket: Bucket | null;
  detectedCategoryId: string | null;
  detectedStarred: boolean;
}

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

export function parseQuickAddInput(
  raw: string,
  settings: HouseholdSettings
): ParsedQuickAdd {
  let working = raw;
  let detectedAssignee: Assignee | null = null;
  let detectedDueDate: string | null = null;
  let detectedBucket: Bucket | null = null;
  let detectedCategoryId: string | null = null;
  let detectedStarred = false;

  const myName = settings.profiles.me.name.toLowerCase().trim();
  const partnerName = settings.profiles.partner.name.toLowerCase().trim();

  // 1. Parse @mentions
  working = working.replace(/(^|\s)@([a-zA-Z0-9_-]+)/g, (match, lead, handleRaw) => {
    const handle = handleRaw.toLowerCase();
    if (handle === 'both' || handle === 'us' || handle === 'together') {
      detectedAssignee = 'both';
      return lead;
    }
    if (
      handle === 'partner' ||
      handle === 'jasmine' ||
      (partnerName && (handle === partnerName || partnerName.startsWith(handle)))
    ) {
      detectedAssignee = 'partner';
      return lead;
    }
    if (
      handle === 'me' ||
      handle === 'mine' ||
      (myName && myName !== 'me' && (handle === myName || myName.startsWith(handle)))
    ) {
      detectedAssignee = 'me';
      return lead;
    }
    if (handle === 'anyone' || handle === 'open') {
      detectedAssignee = 'unassigned';
      return lead;
    }
    return match;
  });

  // 2. Parse #category tags
  working = working.replace(/(^|\s)#([a-zA-Z0-9_-]+)/g, (match, lead, tagRaw) => {
    const tag = tagRaw.toLowerCase();
    const found = settings.categories.find(
      (c) =>
        c.id.toLowerCase() === tag ||
        c.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(tag) ||
        c.id.toLowerCase().includes(tag)
    );
    if (found) {
      detectedCategoryId = found.id;
      return lead;
    }
    return match;
  });

  // 3. Parse natural date phrases (e.g. "tomorrow", "by fri", "next week", "jan 20")
  if (/\b(today)\b/i.test(working)) {
    detectedDueDate = todayIso();
    detectedBucket = 'this-week';
    working = working.replace(/\b(by\s+)?today\b/gi, '');
  } else if (/\b(tomorrow|tmrw)\b/i.test(working)) {
    detectedDueDate = addDaysIso(1);
    detectedBucket = 'this-week';
    working = working.replace(/\b(by\s+)?(tomorrow|tmrw)\b/gi, '');
  } else if (/\b(this\s+)?weekend\b/i.test(working)) {
    detectedDueDate = nextWeekendIso();
    detectedBucket = 'this-week';
    working = working.replace(/\b(by\s+)?(this\s+)?weekend\b/gi, '');
  } else if (/\bnext\s+week\b/i.test(working)) {
    detectedDueDate = addDaysIso(7);
    detectedBucket = 'upcoming';
    working = working.replace(/\b(by\s+)?next\s+week\b/gi, '');
  } else {
    // Check explicit weekday like "by fri" or "next tuesday" or trailing "fri"
    const weekdayRegex =
      /\b(?:by|on|next)\s+(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/i;
    const wdMatch = working.match(weekdayRegex);
    if (wdMatch) {
      const wdNum = WEEKDAYS[wdMatch[1].toLowerCase()];
      if (wdNum !== undefined) {
        detectedDueDate = getNextWeekdayIso(wdNum);
        detectedBucket = 'this-week';
        working = working.replace(weekdayRegex, '');
      }
    } else {
      // Check Month + Day like "feb 14" or "14 feb"
      const monthDayRegex =
        /\b(?:by\s+|on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/i;
      const mdMatch = working.match(monthDayRegex);
      if (mdMatch) {
        const monthIdx = MONTHS[mdMatch[1].toLowerCase()];
        const dayNum = Number(mdMatch[2]);
        if (monthIdx !== undefined && dayNum >= 1 && dayNum <= 31) {
          const now = new Date();
          let year = now.getFullYear();
          const candidate = new Date(year, monthIdx, dayNum);
          if (candidate.getTime() < now.getTime() - 24 * 3600 * 1000) {
            year += 1;
          }
          detectedDueDate = toIsoDate(new Date(year, monthIdx, dayNum));
          detectedBucket = 'upcoming';
          working = working.replace(monthDayRegex, '');
        }
      }
    }
  }

  // 4. Trailing priority marker "!"
  if (/\s!$/.test(working) || working.endsWith('!!')) {
    detectedStarred = true;
    working = working.replace(/\s*!+$/, '');
  }

  const cleanTitle = working.replace(/\s+/g, ' ').trim();

  return {
    cleanTitle: cleanTitle || raw.trim(),
    detectedAssignee,
    detectedDueDate,
    detectedBucket,
    detectedCategoryId,
    detectedStarred,
  };
}
