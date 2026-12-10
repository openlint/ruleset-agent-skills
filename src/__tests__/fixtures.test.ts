import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import ruleset from '../index';
import { createWithRules } from './__helpers__/tester';
// @ts-ignore -- plain ESM script, no types
import { envelope } from '../../bin/skill-envelope.mjs';

// valid/: skill directories that must lint clean.
// invalid/: skills with planted defects. Together they must fire every rule, so a rule whose
// selector silently matches nothing fails this suite instead of passing everything.
const dir = path.join(__dirname, '__fixtures__');
const skills = (kind: string) =>
  fs.readdirSync(path.join(dir, kind)).map(name => ({ name, body: JSON.stringify(envelope(path.join(dir, kind, name))) }));
const ruleNames = Object.keys(ruleset.rules) as (keyof typeof ruleset.rules)[];

describe('valid skills', () => {
  for (const { name, body } of skills('valid')) {
    it(`${name} has no findings`, async () => {
      const results = await createWithRules(ruleNames).run(body);
      expect(results.filter(r => r.code.toString().startsWith('skill-'))).toEqual([]);
    });
  }
});

describe('invalid skills', () => {
  it('fire every rule', async () => {
    const fired = new Set<string>();
    for (const { body } of skills('invalid')) {
      for (const r of await createWithRules(ruleNames).run(body)) fired.add(String(r.code));
    }
    expect(ruleNames.filter(n => !fired.has(n))).toEqual([]);
  });

  it('a link outside the skill is unknown, never broken', async () => {
    const env = envelope(path.join(dir, 'invalid', 'wrong-dir'));
    const outside = env.links.find((l: { href: string }) => l.href.startsWith('..'));
    expect(outside).toMatchObject({ exists: null, leavesSkill: true });
    const results = await createWithRules(['skill-links-resolve']).run(JSON.stringify(env));
    expect(results.filter(r => r.code === 'skill-links-resolve')).toHaveLength(1); // only references/missing.md
  });
});
