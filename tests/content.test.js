// Checks every answer key in the content against the answer-checking engine (CLAUDE.md 4.6).
// Uses the files written by "npm run content".
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { gradeError, gradeBlank, joinTokens, isBlankToken, tokenize } from '../src/lib/engine.js';

let deletionCases = 0;

const DIR = path.resolve('public/content/grammar');
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const units = index.units.map((u) => JSON.parse(fs.readFileSync(path.join(DIR, `${u.tag}.json`), 'utf8')));

const allErrors = [];
const allBlanks = [];
const mixedDrills = index.mixedDrills.map((u) => JSON.parse(fs.readFileSync(path.join(DIR, `${u.tag}.json`), 'utf8')));
for (const u of [...units, ...mixedDrills])
  for (const d of u.drills) {
    const byNo = new Map(d.sentences.map((s) => [s.no, s.tokens]));
    for (const e of d.errors) allErrors.push({ drill: d.id, tokens: byNo.get(e.sentence), e });
    for (const b of d.blanks) allBlanks.push({ drill: d.id, b });
  }

describe('content files', () => {
  it('has all 12 units, 120 drills, 265 errors and 259 blanks', () => {
    expect(units.length).toBe(12);
    expect(units.reduce((n, u) => n + u.drills.length, 0)).toBe(120);
    const inUnits = (id) => !id.startsWith("MIX");
    expect(allErrors.filter((x) => inUnits(x.drill)).length).toBe(265);
    expect(allBlanks.filter((x) => inUnits(x.drill)).length).toBe(259);
  });
  it('has 2 mixed drills, each with one drill (no rules or cards), with 5-6 errors and 3 blanks', () => {
    expect(mixedDrills.length).toBe(2);
    for (const l of mixedDrills) {
      expect(l.sections).toEqual([]);
      expect(l.cards).toEqual([]);
      expect(l.drills.length).toBe(1);
      expect([5, 6]).toContain(l.drills[0].errors.length);
      expect(l.drills[0].blanks.length).toBe(3);
      expect(l.drills[0].mixed).toBe(true);
    }
  });
});

describe('every planted error', () => {
  it.each(allErrors.map((x) => [x.e.id, x]))('%s', (_id, { tokens, e }) => {
    const a = e.start;
    const b = e.end;
    expect(a).toBeGreaterThanOrEqual(0);
    expect(joinTokens(tokens.slice(a, b))).toBe(joinTokens(e.wrongText.match(/\[\[B\d\]\]|\$?\d+(?:,\d{3})*(?:\.\d+)?%?|[A-Za-z’'\-–]+%?|[^\sA-Za-z\d]/g)));

    // Left untouched: missed.
    expect(gradeError(tokens, e, []).status).toBe('missed');

    // Retyping the original: wrong.
    expect(gradeError(tokens, e, [{ start: a, end: b, text: e.wrongText }]).status).toBe('wrong');

    // A selection one word wider on each side (where possible), extra words retyped unchanged.
    const from = a > 0 && !isBlankToken(tokens[a - 1]) ? a - 1 : a;
    const to = b < tokens.length && !isBlankToken(tokens[b]) ? b + 1 : b;

    for (const fix of e.fixes) {
      // Typed over exactly wrong_text: fixed.
      expect(gradeError(tokens, e, [{ start: a, end: b, text: fix }]).status, `fix "${fix}"`).toBe('fixed');
      const wide = [joinTokens(tokens.slice(from, a)), fix, joinTokens(tokens.slice(b, to))].filter(Boolean).join(' ');
      expect(gradeError(tokens, e, [{ start: from, end: to, text: wide }]).status, `wide fix "${wide}"`).toBe('fixed');
      // Capital letters do not matter.
      expect(gradeError(tokens, e, [{ start: a, end: b, text: fix.toUpperCase() }]).status).toBe('fixed');

      // When the fix is the wrong text with some words left out, deleting just those words also works.
      const wrong = tokens.slice(a, b);
      const fixToks = tokenize(fix);
      for (let i = 0; i < wrong.length; i++)
        for (let j = i + 1; j <= wrong.length; j++) {
          const rest = [...wrong.slice(0, i), ...wrong.slice(j)];
          if (rest.length && rest.join(' ').toLowerCase() === fixToks.join(' ').toLowerCase()) {
            deletionCases += 1;
            expect(gradeError(tokens, e, [{ start: a + i, end: a + j, text: '' }]).status, `delete "${wrong.slice(i, j).join(' ')}"`).toBe('fixed');
          }
        }
    }
  });
});

describe('deleting words', () => {
  it('covers the errors whose fix is a deletion', () => {
    console.log(`  (${deletionCases} fixes can be made by deleting words)`);
    expect(deletionCases).toBeGreaterThan(0);
  });
});

describe('every blank', () => {
  it.each(allBlanks.map((x) => [x.b.id, x]))('%s', (_id, { b }) => {
    expect(b.answers.length).toBeGreaterThanOrEqual(2);
    for (const ans of b.answers) expect(gradeBlank(ans, b.answers), ans).toBe(true);
    expect(gradeBlank('', b.answers)).toBe(false);
  });
});

describe('students never see unit tags', () => {
  it('hints and explanations use unit names', () => {
    const tags = index.units.map((u) => u.tag).join('|');
    const re = new RegExp(`\\((${tags})\\)|\\bUnit \\d+,`);
    for (const { e } of allErrors) {
      expect(re.test(e.hint), e.id + ' hint').toBe(false);
      expect(re.test(e.explanation), e.id + ' explanation').toBe(false);
    }
  });
});
