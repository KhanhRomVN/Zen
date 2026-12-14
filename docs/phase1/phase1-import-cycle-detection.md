# Phase 1: Import Cycle Detection Setup

**Baseline commit**: 46fbfe15959d8ec576ab9ed604bc6228d929585a
**Task**: Phase 1 task 5 — Configure import cycle detection

## Current ESLint Configuration

**File**: `eslint.config.mjs`

**Status**: ESLint is installed and configured with:
- `@typescript-eslint/eslint-plugin`
- `@typescript-eslint/parser`
- Minimal rules (naming-convention, curly, eqeqeq, no-throw-literal, semi)

**Missing**: `eslint-plugin-import` is NOT installed

## Recommended Solution (Without Installing New Packages)

Per Phase 1 constraints: "KHÔNG cài package mới"

Since `eslint-plugin-import` is not available and we cannot install it in Phase 1, we document **alternative detection methods**:

---

## Alternative 1: madge (Runtime Check)

**Tool**: madge — static module dependency graph analysis

**Usage**:
```bash
# Check for circular dependencies in chat module
npx madge --circular --extensions ts,tsx src/webview-ui/src/features/chat

# Output JSON for programmatic analysis
npx madge --circular --json --extensions ts,tsx src/webview-ui/src/features/chat > docs/phase1/circular-deps.json

# Generate visual graph (requires graphviz)
npx madge --circular --extensions ts,tsx --image docs/phase1/circular-deps.svg src/webview-ui/src/features/chat
```

**Exit code**: madge exits with 0 if no cycles found, non-zero if cycles exist

**Pros**:
- No installation (uses npx)
- Fast, accurate cycle detection
- Can generate visual dependency graph
- Works with TypeScript path aliases if configured

**Cons**:
- Not integrated into lint workflow
- Must be run manually or in CI

---

## Alternative 2: dpdm (Dependency Path Matrix)

**Tool**: dpdm — circular dependency detector

**Usage**:
```bash
# Detect circular dependencies and exit with error code
npx dpdm --exit-code circular:1 src/webview-ui/src/features/chat/**/*.ts

# Output tree view
npx dpdm --tree src/webview-ui/src/features/chat/tools/tool.registry.ts

# Check specific file and its dependencies
npx dpdm src/webview-ui/src/features/chat/types/message.types.ts
```

**Pros**:
- No installation
- Clear error messages
- Can be integrated into npm scripts
- Exit codes for CI/CD

**Cons**:
- Slower than madge on large codebases
- Less mature tooling

---

## Alternative 3: Manual Grep-Based Analysis

**Strategy**: Build dependency graph via grep, detect back-edges

**Script** (bash):
```bash
#!/bin/bash
# File: scripts/check-circular-deps.sh

TARGET="src/webview-ui/src/features/chat"
OUTPUT="docs/phase1/import-graph.txt"

echo "Building import graph for $TARGET..." > "$OUTPUT"

for file in $(find "$TARGET" -name '*.ts' -o -name '*.tsx'); do
  echo "\n=== $file ===" >> "$OUTPUT"
  grep -E "^import .* from ['\"]" "$file" | \
    sed -E "s/.*from ['\"](.*)['\"].*/  -> \1/" >> "$OUTPUT"
done

echo "\nImport graph written to $OUTPUT"
echo "Manual review required to identify cycles."
```

**Usage**:
```bash
bash scripts/check-circular-deps.sh
cat docs/phase1/import-graph.txt
```

**Pros**:
- Zero dependencies
- Full control over output format
- Can be customized for specific patterns

**Cons**:
- Manual cycle detection required
- No automated enforcement
- Maintenance burden

---

## Recommended Approach for Phase 1

**Use madge as the primary detection tool** because:
1. No installation required (npx)
2. Accurate TypeScript + TSX support
3. Fast execution
4. Clear output format
5. Can be integrated into package.json scripts for Phase 2+

**Command to run**:
```bash
npx madge --circular --extensions ts,tsx src/webview-ui/src/features/chat
```

**Expected output if cycles exist**:
```
Cyclical dependencies found!

src/webview-ui/src/features/chat/types/message.types.ts > \
  src/webview-ui/src/features/chat/processing/parsers/response/response.parser.ts > \
  src/webview-ui/src/features/chat/types/message.types.ts

src/webview-ui/src/features/chat/tools/send-message/send-message.parser.ts > \
  src/webview-ui/src/features/chat/tools/tool.registry.ts > \
  src/webview-ui/src/features/chat/tools/send-message/send-message.parser.ts
```

**Expected output if no cycles**:
```
(no output, exit code 0)
```

---

## Integration for Phase 2+

Once Phase 1 baseline is established, Phase 2 can:

**Option A**: Install eslint-plugin-import
```bash
npm install --save-dev eslint-plugin-import
```

Add to `eslint.config.mjs`:
```javascript
import importPlugin from 'eslint-plugin-import';

export default [{
    files: ["src/webview-ui/src/features/chat/**/*.ts", "src/webview-ui/src/features/chat/**/*.tsx"],
    plugins: {
        "import": importPlugin,
    },
    rules: {
        "import/no-cycle": ["error", { maxDepth: 10 }],
    },
}];
```

**Option B**: Add madge to npm scripts
```json
{
  "scripts": {
    "lint:cycles": "madge --circular --extensions ts,tsx src/webview-ui/src/features/chat",
    "lint:cycles:fail": "madge --circular --extensions ts,tsx src/webview-ui/src/features/chat || exit 1"
  }
}
```

Run in CI:
```yaml
- name: Check circular dependencies
  run: npm run lint:cycles:fail
```

---

## Known Circular Dependencies (Baseline)

Based on grep analysis in Bước 5:

### Cycle 1: types ↔ parsers
- `types/message.types.ts` imports `ParsedResponse` from `processing/parsers/response/response.parser.ts`
- `types/renderer.types.ts` imports `ToolAction` from `processing/parsers/response/response.parser.ts`
- Parser may import types back (needs madge confirmation)

**Impact**: Type pollution — types layer depends on parser implementation

### Cycle 2: tool parsers ↔ registry
- Registry imports all parser modules
- 6 parser files import `TOOL_REGISTRY` back:
  - `send-message.parser.ts`
  - `delete-agent.parser.ts`
  - `create-agent.parser.ts`
  - `receive-message.parser.ts`
  - And 2 more

**Impact**: Circular dependency — registry cannot be tree-shaken, parsers tightly coupled

---

## Validation Command (Phase 1 Baseline)

```bash
# Run madge and capture output
npx madge --circular --extensions ts,tsx src/webview-ui/src/features/chat > docs/phase1/phase1-circular-deps-baseline.txt 2>&1

# Check exit code
if [ $? -ne 0 ]; then
  echo "Circular dependencies detected (expected in Phase 1 baseline)"
else
  echo "No circular dependencies found"
fi
```

This will be run in Bước 8 as part of baseline quality gate.

---

## Summary

**Phase 1 Decision**: Use **madge** via npx (no installation) as the circular dependency detection tool.

**Rationale**:
- Meets "KHÔNG cài package mới" constraint
- Provides accurate TypeScript analysis
- Can be run immediately without config changes
- Establishes baseline for Phase 2 fixes

**Next Steps**:
- Run madge in Bước 8 (baseline quality gate)
- Document baseline circular dependencies
- Phase 2 will add eslint-plugin-import OR npm script integration