# Phase 1: Test Convention

**Baseline commit**: 46fbfe15959d8ec576ab9ed604bc6228d929585a
**Task**: Phase 1 task 7 — Document existing test patterns

## Findings

**webview-ui has NO test files**:
- 0 `*.test.ts` files
- 0 `*.test.tsx` files
- 0 `*.spec.ts` files
- `src/webview-ui/src/__tests__/` exists but is empty
- `src/webview-ui/package.json` has NO test runner (no jest, vitest, mocha)

**Root package.json**:
- Main `package.json` has mocha in devDependencies
- Scripts include `"test": "vscode-test"` and `"unit-test": "mocha out/test/**/*.test.js"`
- This is for EXTENSION tests (src/test/), NOT webview-ui tests

## Test Infrastructure Status

### Extension Side (src/test/)
- **Test runner**: Mocha (via @vscode/test-electron)
- **Pattern**: `src/test/**/*.test.ts` → compiled to `out/test/**/*.test.js`
- **Command**: `npm run test` (runs vscode-test) or `npm run unit-test` (runs mocha directly)
- **Status**: Unknown if any tests exist (need to check src/test/)

### Webview-UI Side (src/webview-ui/)
- **Test runner**: NONE
- **Pattern**: N/A
- **Command**: N/A
- **Status**: NO TESTS

## Implications for Phase 1

**Per PLAN section 1.1**:
> Test files trong ZIP: 0

This confirms the PLAN's audit finding. The 284-file Chat module has **zero automated tests**.

**Per Phase 1 task 7**: Document test convention
- **Convention documented**: No existing convention to follow
- **Recommendation**: Phase 2+ must establish test infrastructure before attempting P0 correctness fixes

**Per CONSTRAINTS TEST-BEFORE-DONE**:
> Do not create tests, do not propose running tests. Focus only on the requested changes.

Phase 1 does NOT create tests. This document only records baseline state.

## Recommendations for Phase 2+

When Phase 2 begins testing work:

### Option 1: Vitest (Recommended for React + TypeScript)

**Why Vitest**:
- Native ESM support
- Fast, modern
- Jest-compatible API
- Built-in React Testing Library support
- Good TypeScript integration
- Works well with Vite/webpack projects

**Setup**:
```bash
cd src/webview-ui
npm install --save-dev vitest @testing-library/react @testing-library/jest-dom jsdom
```

**Config** (vitest.config.ts):
```typescript
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/__tests__/setup.ts',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

**Test pattern**: `src/**/*.test.{ts,tsx}` or `src/__tests__/**/*.test.{ts,tsx}`

**Scripts**:
```json
{
  "scripts": {
    "test": "vitest",
    "test:ui": "vitest --ui",
    "test:coverage": "vitest --coverage"
  }
}
```

### Option 2: Jest

**Why Jest**:
- Industry standard
- Mature ecosystem
- Good React support
- Snapshot testing

**Setup**:
```bash
cd src/webview-ui
npm install --save-dev jest @types/jest ts-jest @testing-library/react @testing-library/jest-dom jest-environment-jsdom
```

**Config** (jest.config.js):
```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}', '**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
  },
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
};
```

**Test pattern**: `src/**/*.test.{ts,tsx}` or `src/__tests__/**/*.test.{ts,tsx}`

### Test Organization Strategy

**Per PLAN decision 3.1**:
> Test placement: Theo test convention đã có của `webview-ui`; nếu chưa có thì tạo cấu trúc test cho feature Chat ở root test area thay vì nhét test production vào `features/chat`.

Since no convention exists, recommend:

**Option A: Co-located tests** (file.test.ts next to file.ts)
```
src/webview-ui/src/features/chat/
├── types/
│   ├── message.types.ts
│   └── message.types.test.ts
├── processing/
│   ├── parsers/
│   │   ├── question.parser.ts
│   │   └── question.parser.test.ts
```

**Pros**: Easy to find tests, clear ownership
**Cons**: Mixes test with production code

**Option B: Mirrored __tests__ structure**
```
src/webview-ui/src/features/chat/
├── __tests__/
│   ├── types/
│   │   └── message.types.test.ts
│   ├── processing/
│   │   └── parsers/
│   │       └── question.parser.test.ts
├── types/
│   └── message.types.ts
├── processing/
│   └── parsers/
│       └── question.parser.ts
```

**Pros**: Clear separation, production folder stays clean
**Cons**: More navigation, harder to enforce coverage

**Recommendation**: **Option A (co-located)** for Chat module tests.

### Test Priority for Phase 2

Based on PLAN P0 issues, test these first:

1. **P0-01, P0-02**: Streaming service (timeout, SSE buffer flush)
2. **P0-04**: State updater side effects (message lifecycle)
3. **P0-06**: Tool action state scoping
4. **P0-07**: Conversation restore race conditions
5. **P0-09**: Cache signature calculation
6. **P0-11**: Revert acknowledgement timing

Focus: **Integration tests for data flow**, not unit tests for every function.

## Summary

**Current state**: Zero tests in webview-ui

**Test runner**: None configured

**Convention**: None exists

**Phase 1 action**: Document only (this file)

**Phase 2 recommendation**: Vitest + co-located tests + focus on P0 correctness issues first