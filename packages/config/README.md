# packages/config — shared configuration

Shared configuration for every FORGE application and package, so build,
linting, formatting and type-checking conventions are defined once.

## Contents

| Path                     | Purpose                                       |
| ------------------------ | --------------------------------------------- |
| `typescript/base.json`   | Strict base `tsconfig` shared by all packages |
| `typescript/nextjs.json` | Next.js application preset                    |
| `typescript/node.json`   | Node service preset                           |

## Usage

Extend a preset from a workspace package:

```json
{
  "extends": "@forge/config/typescript/nextjs.json"
}
```

Formatting is configured once at the repository root (`.prettierrc.json`);
linting is configured in `packages/config` when the linter lands in a later
increment.

Secrets never belong here. See the repository `.gitignore` and
[CONTRIBUTING.md](../../CONTRIBUTING.md).
