import { describe, expect, it } from 'vitest';
import { Document, IRuleResult, OpenLint, RulesetDefinition } from '@openlint/openlint-core';
import { httpAndFileResolver } from '@openlint/openlint-ref-resolver';
import ruleset from '../../index';

type RuleName = keyof typeof ruleset.rules;
type Scenario = ReadonlyArray<
  Readonly<{
    name: string;
    document: Record<string, unknown> | Document<any, any>;
    errors: ReadonlyArray<Partial<IRuleResult>>;
  }>
>;

export default (ruleName: RuleName, tests: Scenario): void => {
  describe(`Rule ${ruleName}`, () => {
    for (const testCase of tests) {
      it.concurrent(testCase.name, async () => {
        const s = createWithRules([ruleName]);
        const doc = testCase.document instanceof Document ? testCase.document : JSON.stringify(testCase.document);
        const errors = await s.run(doc);
        expect(errors.filter(({ code }) => code === ruleName)).toEqual(
          testCase.errors.map(error => expect.objectContaining(error) as unknown),
        );
      });
    }
  });
};

export function createWithRules(rules: RuleName[]): OpenLint {
  const s = new OpenLint({ resolver: httpAndFileResolver });

  s.setRuleset({
    extends: [[ruleset as RulesetDefinition, 'off']],
    rules: rules.reduce<Record<string, boolean>>((obj, name) => {
      obj[name] = true;
      return obj;
    }, {}),
  });

  return s;
}
