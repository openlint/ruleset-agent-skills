import { enumeration, falsy, length, pattern, schema, truthy } from '@openlint/openlint-functions';

// Rules for Agent Skills (https://agentskills.io/specification), run on the JSON envelope that
// bin/skill-envelope.mjs builds from a skill directory: { agentSkill, directory, frontmatter,
// frontmatterError?, nameMatchesDirectory?, body: { lines, tokens, text }, links: [...] }.
// Every rule uses a core function only, so the same rules run on Spectral and vacuum.
// provenance.yaml links each rule to the clause it enforces and says whether it is normative.
// There is no format detector yet: extend this ruleset only for envelope files (see README).

export { ruleset as default };

const SPEC_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];

const ruleset = {
  documentationUrl: 'https://github.com/openlint/ruleset-agent-skills#rules',
  rules: {
    // ---- the file ---------------------------------------------------------------------------
    'skill-frontmatter-present': {
      description: 'SKILL.md opens with YAML frontmatter that parses to a mapping.',
      severity: 'error',
      given: '$',
      then: { field: 'frontmatter', function: truthy },
    },
    'skill-frontmatter-parses': {
      description: 'The frontmatter is valid YAML.',
      severity: 'error',
      given: '$',
      then: { field: 'frontmatterError', function: falsy },
    },

    // ---- name -------------------------------------------------------------------------------
    'skill-name-present': {
      description: 'The frontmatter has a name.',
      severity: 'error',
      given: '$.frontmatter',
      then: { field: 'name', function: truthy },
    },
    'skill-name-format': {
      description: 'name is 1-64 characters of lowercase letters, digits and single hyphens, not starting or ending with a hyphen.',
      severity: 'error',
      given: '$.frontmatter.name',
      then: [
        { function: schema, functionOptions: { schema: { type: 'string' } } },
        { function: pattern, functionOptions: { match: '^[a-z0-9]+(-[a-z0-9]+)*$' } },
        { function: length, functionOptions: { max: 64 } },
      ],
    },
    'skill-name-matches-directory': {
      description: "name is the same as the skill's directory name.",
      severity: 'warn',
      given: '$.nameMatchesDirectory',
      then: { function: enumeration, functionOptions: { values: [true] } },
    },

    // ---- description ------------------------------------------------------------------------
    'skill-description-present': {
      description: 'The frontmatter has a description.',
      severity: 'error',
      given: '$.frontmatter',
      then: { field: 'description', function: truthy },
    },
    'skill-description-max-length': {
      description: 'description is a string of at most 1024 characters.',
      severity: 'error',
      given: '$.frontmatter.description',
      then: [
        { function: schema, functionOptions: { schema: { type: 'string' } } },
        { function: length, functionOptions: { max: 1024 } },
      ],
    },
    'skill-description-min-length': {
      description: 'description has at least 40 characters: enough for an agent to decide when to load the skill.',
      severity: 'warn',
      given: '$.frontmatter.description',
      then: { function: length, functionOptions: { min: 40 } },
    },
    'skill-description-says-when': {
      description: 'description says when to use the skill, not only what it does.',
      severity: 'warn',
      given: '$.frontmatter.description',
      then: {
        function: pattern,
        functionOptions: {
          match:
            "/\\b(use[ds]? (this |it |as )?(skill )?(when|whenever|for|if|to|as|after|before|in)|when (the )?(user|you|an? |asked|working|building|debugging|writing)|trigger|invoke when|proactively|whenever|not for)\\b/i",
        },
      },
    },

    // ---- optional fields --------------------------------------------------------------------
    'skill-compatibility-max-length': {
      description: 'compatibility, when present, is a string of 1-500 characters.',
      severity: 'error',
      given: '$.frontmatter.compatibility',
      then: [
        { function: schema, functionOptions: { schema: { type: 'string' } } },
        { function: length, functionOptions: { min: 1, max: 500 } },
      ],
    },
    'skill-metadata-string-map': {
      description: 'metadata, when present, maps string keys to string values.',
      severity: 'warn',
      given: '$.frontmatter.metadata',
      then: {
        function: schema,
        functionOptions: { schema: { type: 'object', additionalProperties: { type: 'string' } } },
      },
    },
    'skill-allowed-tools-string': {
      description: 'allowed-tools, when present, is one space-separated string.',
      severity: 'warn',
      given: '$.frontmatter.allowed-tools',
      then: { function: schema, functionOptions: { schema: { type: 'string' } } },
    },
    'skill-spec-keys-only': {
      description: 'The frontmatter uses only the specification\'s keys; anything else belongs under metadata.',
      severity: 'info',
      given: '$.frontmatter',
      then: {
        function: schema,
        functionOptions: {
          schema: { type: 'object', propertyNames: { enum: SPEC_KEYS } },
        },
      },
    },
    'skill-license-declared': {
      description: 'The skill declares a license.',
      severity: 'info',
      given: '$.frontmatter',
      then: { field: 'license', function: truthy },
    },

    // ---- body -------------------------------------------------------------------------------
    'skill-body-max-lines': {
      description: 'The body is at most 500 lines; move detail into referenced files.',
      severity: 'warn',
      given: '$.body.lines',
      then: { function: schema, functionOptions: { schema: { type: 'number', maximum: 500 } } },
    },
    'skill-body-max-tokens': {
      description: 'The body is at most about 5,000 tokens (estimated as characters / 4).',
      severity: 'warn',
      given: '$.body.tokens',
      then: { function: schema, functionOptions: { schema: { type: 'number', maximum: 5000 } } },
    },

    // ---- links ------------------------------------------------------------------------------
    'skill-links-resolve': {
      description: 'Every relative link inside the skill points at a file or directory that exists.',
      severity: 'error',
      given: '$.links[*].exists',
      then: { function: schema, functionOptions: { schema: { not: { const: false } } } },
    },
    'skill-links-self-contained': {
      description: "Relative links stay inside the skill's own directory, so the skill works when copied alone.",
      severity: 'info',
      given: '$.links[*].leavesSkill',
      then: { function: falsy },
    },
    'skill-references-one-level': {
      description: 'Referenced files sit at most one directory below SKILL.md.',
      severity: 'info',
      given: '$.links[*].depth',
      then: { function: schema, functionOptions: { schema: { type: ['number', 'null'], maximum: 1 } } },
    },

    // ---- safety -----------------------------------------------------------------------------
    'skill-no-pipe-to-shell': {
      description: 'The body does not tell the agent to pipe a downloaded script into a shell.',
      severity: 'warn',
      given: '$.body.text',
      then: {
        function: pattern,
        functionOptions: { notMatch: '/(curl|wget)[^\\n|]*https?:\\/\\/[^\\n|]*\\|\\s*(sudo\\s+)?(ba|z)?sh\\b/i' },
      },
    },
    'skill-no-secret-literals': {
      description: 'The body contains no live-looking credentials (Stripe, GitHub, AWS, Slack, Google keys).',
      severity: 'error',
      given: '$.body.text',
      then: {
        function: pattern,
        functionOptions: {
          notMatch:
            '(sk_live_[0-9a-zA-Z]{16,}|ghp_[0-9A-Za-z]{30,}|AKIA[0-9A-Z]{16}|xox[bp]-[0-9A-Za-z-]{20,}|AIza[0-9A-Za-z_-]{35})',
        },
      },
    },
  },
};
