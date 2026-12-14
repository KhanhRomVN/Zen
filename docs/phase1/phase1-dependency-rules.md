# Phase 1: Dependency Direction Rules

**Baseline commit**: 46fbfe15959d8ec576ab9ed604bc6228d929585a
**Source**: docs/CHAT_CLEAN_CODE_SOLID_RESTRUCTURE_PLAN.md section 2.2

## Overview

Chat module dependency graph follows layered architecture with strict import direction:

```
Host application / external features
        ↓  (public Chat API, typed props, host ports)
ChatPanel.tsx + Chat components
        ↓
React hooks (presentation controllers / lifecycle)
        ↓
Chat services (application coordination)
        ↓                         \
Pure processing / types       Injected host ports
(parsers, validators,         (storage, extension host,
transformers, layout)         network/event transport)
        ↑                          ↑
Tool parser / renderer      Adapter implementation
/ executor definitions     at Chat boundary or shared platform
        ↓
Tool registry composes IDs + parser + executor + renderer
```

---

## Forbidden Import Patterns (Checklist)

These rules prevent dependency cycles, type pollution, and violation of layer boundaries.

### 1. types/ Layer Rules

**Forbidden imports**:
- ❌ `types/` MUST NOT import runtime parser implementations (processing/parsers/*/*.parser.ts)
- ❌ `types/` MUST NOT import React components (components/)
- ❌ `types/` MUST NOT import hooks (hooks/)
- ❌ `types/` MUST NOT import services (services/)
- ❌ `types/` MUST NOT import stores (stores/)
- ❌ `types/` MUST NOT import tool.registry.ts
- ❌ `types/` MUST NOT import host implementation (window.storage, extensionService)

**Allowed imports**:
- ✅ Other type files within types/
- ✅ Literal constants (tool-ids.ts, chat.constants.ts for non-function exports)
- ✅ Type-only imports from external shared types

**Rationale**: Types define contracts. They must be pure and not drag in runtime dependencies.

### 2. processing/ Layer Rules

**Forbidden imports**:
- ❌ `processing/` MUST NOT import React hooks (hooks/)
- ❌ `processing/` MUST NOT import React components (components/)
- ❌ `processing/` MUST NOT import Zustand stores (stores/)
- ❌ `processing/` MUST NOT import extensionService or window.storage
- ❌ `processing/` MUST NOT import browser APIs (localStorage, DOM, EventSource) except via injected ports
- ❌ `processing/` MUST NOT import tool.registry.ts (use tool-ids.ts for IDs)

**Allowed imports**:
- ✅ types/ (pure type contracts)
- ✅ Other processing/ modules
- ✅ tool-ids.ts for literal IDs
- ✅ Pure utility functions from utils/ that have no side effects

**Rationale**: Processing layer is pure transformation. No side effects, no React, no global state.

### 3. tools/*/*.parser.ts Rules

**Forbidden imports**:
- ❌ Parser files MUST NOT import `tools/tool.registry.ts`
- ❌ Parser files MUST NOT import their own executor
- ❌ Parser files MUST NOT import their own renderer
- ❌ Parser files MUST NOT import React (parsers are pure, not components)

**Allowed imports**:
- ✅ `tools/tool-ids.ts` for tool ID constants
- ✅ types/ for type contracts
- ✅ processing/parsers/ shared parsing utilities
- ✅ Other tool parsers if genuinely shared parsing logic exists

**Rationale**: Prevents circular dependency. Registry imports parsers; parsers must not import registry.

### 4. components/ Layer Rules

**Forbidden imports**:
- ❌ Components MUST NOT call window.storage directly
- ❌ Components MUST NOT call extensionService.postMessage directly
- ❌ Components MUST NOT import services/ and call service methods directly (use hooks as intermediary)
- ❌ Components MUST NOT import host transport implementation

**Allowed imports**:
- ✅ hooks/ (component controllers)
- ✅ types/ (props, state contracts)
- ✅ stores/ (via hooks or direct zustand usage)
- ✅ utils/ pure helpers
- ✅ Shared UI components from @/shared/components
- ✅ Other components/ for composition

**Rationale**: Components render. Data fetching, side effects, and host communication go through hooks.

### 5. services/ Layer Rules

**Forbidden imports**:
- ❌ Services MUST NOT import React components (components/)
- ❌ Services MUST NOT import React hooks (hooks/)
- ❌ Services MUST NOT import window.storage or extensionService directly (use injected adapters)

**Allowed imports**:
- ✅ types/ (service contracts)
- ✅ processing/ (pure transformations)
- ✅ Injected port interfaces (storage adapter, host adapter, event transport)
- ✅ Other services/ for composition
- ✅ stores/ if service genuinely owns store updates (but prefer hooks owning stores)

**Rationale**: Services orchestrate use cases. They don't render UI and shouldn't directly access global singletons.

### 6. prompts/ Layer Rules

**Forbidden imports**:
- ❌ Prompt definitions MUST NOT import React
- ❌ Prompt definitions MUST NOT import UI components
- ❌ Prompt definitions MUST NOT import Zustand stores directly
- ❌ Prompt definitions MUST NOT import hooks

**Allowed imports**:
- ✅ types/ (prompt context contracts)
- ✅ Other prompts/ modules for shared sections
- ✅ tool-ids.ts for tool ID references in prompt text
- ✅ Literal constants (agent types, tool names)

**Rationale**: Prompts are text templates + configuration. They don't depend on UI lifecycle.

### 7. stores/ Layer Rules

**Forbidden imports**:
- ❌ Stores MUST NOT import components/
- ❌ Stores MUST NOT import hooks/
- ❌ Stores MUST NOT implement persistence logic directly (use injected storage adapter)

**Allowed imports**:
- ✅ types/ (state contracts)
- ✅ Other stores/ for composed state
- ✅ utils/ pure helpers

**Rationale**: Stores hold in-memory state. They don't own persistence or UI logic.

### 8. Tool Registry Rules

**Rule**: `tools/tool.registry.ts` is a composition point. It imports:
- ✅ tool-ids.ts (literal IDs)
- ✅ Each tool's parser/executor/renderer lazy loaders
- ✅ types/ (ToolDefinition contract)

**Rule**: Parser/executor/renderer files import:
- ✅ tool-ids.ts (NOT registry)
- ✅ types/
- ✅ Their own dependencies

**Circular dependency prevention**: Registry → parser (via import), parser → tool-ids (not registry).

---

## Cross-Feature Import Rules

### External features importing Chat

**Allowed**:
- ✅ Import from `@/features/chat` (default export ChatPanel)
- ✅ Import from `@/features/chat/chat.exports` (public API)
- ✅ Import types from chat.exports

**Discouraged but not enforced in Phase 1**:
- ⚠️ Deep imports like `@/features/chat/stores/workflow.store` (bypasses public API)
- ⚠️ Direct imports from chat internals (mcp/, hooks/, utils/)

**Recommendation**: Phase 2+ should evaluate whether deep-imported modules (ProviderConnectionStore, workflow.store, MCP functions) belong in chat/ or should be elevated to shared platform.

### Chat importing external features

**Allowed**:
- ✅ Import from `@/shared/*` (platform services, components, types)
- ✅ Import from `@/context/*` (global context providers)
- ✅ Import from `@/features/composer` public exports only
- ✅ Import from `@/features/marketplace` public types only

**Forbidden**:
- ❌ Chat MUST NOT import internal implementation of other features
- ❌ Chat MUST NOT own Model/Account/UploadedFile types if they exist in shared/

---

## Import Cycle Detection

Phase 1 task 5 will configure import cycle detection. Target tool: ESLint + eslint-plugin-import with `import/no-cycle: error` rule.

If ESLint is not available, fallback options:
- **madge**: `npx madge --circular --extensions ts,tsx src/webview-ui/src/features/chat`
- **dpdm**: `npx dpdm --exit-code circular:1 src/webview-ui/src/features/chat`
- Manual: grep-based dependency graph analysis

---

## Validation Commands (Phase 1 Baseline)

These commands establish whether rules are currently violated:

```bash
# Check if types/ imports runtime parsers
grep -r "from.*processing/parsers.*\.parser" src/webview-ui/src/features/chat/types/

# Check if processing/ imports React
grep -r "from ['\"]react" src/webview-ui/src/features/chat/processing/

# Check if parsers import registry
grep -r "tool\.registry" src/webview-ui/src/features/chat/tools/*/**.parser.ts

# Check if components call storage directly
grep -r "window\.storage" src/webview-ui/src/features/chat/components/

# Check if services import hooks
grep -r "from.*hooks/" src/webview-ui/src/features/chat/services/

# Check if prompts import React
grep -r "from ['\"]react" src/webview-ui/src/features/chat/prompts/
```

**Phase 1 does NOT fix existing violations**. Phase 1 only documents baseline state. Fixing violations is Phase 2+.

---

## Summary

Key principles:
1. **Types are contracts, not implementations**
2. **Processing is pure, no side effects**
3. **Registry composes, parsers don't import registry**
4. **Components render, hooks coordinate**
5. **Services orchestrate, don't render**
6. **Prompts are text, not UI**
7. **Stores hold state, don't own persistence**
8. **Host dependencies are injected, not global singletons**