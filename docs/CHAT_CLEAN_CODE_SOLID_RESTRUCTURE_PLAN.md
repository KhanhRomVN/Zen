# Chat Module — Clean Code, SOLID & Architecture Restructure PLAN

> **Mục tiêu:** tái cấu trúc Chat module trong `src/webview-ui/src/features/chat/` thành một implementation ổn định, dễ kiểm thử và mở rộng; sửa các lỗi correctness đã phát hiện; loại bỏ dependency cycle, type contract yếu, side effect sai vị trí và trách nhiệm chồng lấn; giữ nguyên các hành vi sản phẩm đang được sử dụng.
>
> **Nguồn tham chiếu:** `src/webview-ui/src/features/chat_backup/` là bản source tham chiếu có thể mở lại bất cứ lúc nào để đối chiếu behavior, UI, prompt, tool contract và logic cũ. Thư mục này chỉ dùng để đọc/tham khảo; không phải runtime source và không phải nơi triển khai.
>
> **Đích triển khai duy nhất:** `src/webview-ui/src/features/chat/`. Mọi file mới, file được refactor, import nội bộ và test của Chat phải hướng về module này. Không tạo implementation mới trong `chat_backup/`.

---

## 0. Quy ước nguồn và phạm vi

### 0.1. Source aliases và vai trò

| Alias | Đường dẫn | Vai trò | Quy tắc |
|---|---|---|---|
| Backup reference | `src/webview-ui/src/features/chat_backup/` | Source cũ dùng để tra cứu behavior, UI, prompt, parser, tool và các quyết định trước đây. | Read-only trong PLAN này. Không import runtime từ `chat_backup`; không đổi tên, xóa hoặc di chuyển file tại đây. |
| Active target | `src/webview-ui/src/features/chat/` | Implementation Chat duy nhất được build và sử dụng bởi ứng dụng. | Mọi refactor và file mới chỉ thực hiện tại đây. |
| Source snapshot | Nội dung `chat(4).zip` đã kiểm kê | Snapshot gồm root module `ChatPanel.tsx`, `index.ts`, `chat.exports.ts` và các folder `components`, `hooks`, `services`, `processing`, `tools`, `prompts`, `mcp`, `stores`, `types`, `utils`... | Dùng làm baseline của audit. Phase 0 phải đối chiếu lại với working tree thật và `chat_backup/`. |
| Host application | `src/webview-ui/src/` và các feature/shared/context liên quan | Nơi Chat tích hợp với Composer, provider/model, extension host, files, workflow và backend connection. | Không sở hữu lại dependency của host app; chỉ phụ thuộc public contracts cần thiết. |

**Phân biệt bắt buộc:** `chat_backup` là nguồn tham khảo; `chat` là source runtime. Không đổi vai trò hai folder, không tạo symlink và không copy cả backup đè lên target. Việc tái sử dụng source phải đi qua từng vertical slice, có kiểm tra consumer và contract.

### 0.2. Quy tắc sử dụng `chat_backup/`

1. Có thể mở lại `chat_backup/` ở bất kỳ phase nào để xem implementation cũ, kiểm tra UI behavior, tìm logic đã bị bỏ sót hoặc so sánh prompt/tool output.
2. Không import từ `@/features/chat_backup/...` hoặc relative path trỏ sang `chat_backup/` trong implementation của `chat/`.
3. Không đưa `chat_backup/` vào barrel export, route, lazy import, test runtime hoặc production build.
4. Không xóa `chat_backup/` trong PLAN này. Chỉ thay đổi khi có yêu cầu riêng; việc hoàn thành PLAN không phụ thuộc vào việc xóa backup.
5. Khi behavior của backup và target khác nhau, không mặc định backup luôn đúng. Kiểm tra behavior hiện đang được host app gọi, product expectation và source history; ghi rõ quyết định giữ/thay đổi trong task.
6. Không dùng số dòng trong backup làm căn cứ patch trực tiếp. Số dòng là thông tin của snapshot audit; phải đọc lại file target trước khi sửa.

### 0.3. Phạm vi Chat module

Chat module bao gồm các trách nhiệm đã thấy trong source snapshot:

- Chat panel, header/footer và composer integration.
- Render conversation messages, AI/user messages, streaming state, tool sections, queued messages, search và scroll behavior.
- Conversation/session state, draft, restore, cache, persistence và external host events.
- Prompt building cho Code, Executor, Orchestrator, Planner, Reviewer và Tester roles.
- Response parsing cho XML/JSON, markdown, thinking, question, tool calls và provider-specific normalization.
- Tool registry, tool parser, executor, renderer, logic loading, question UI và tool-specific UI.
- MCP tool definitions, tool sets, project scope và bridge với host.
- Workflow/agent stores, provider connection state, sensitive-read state và agent scope.
- Shared type contracts, formatting utilities, permission rules và UI helpers thuộc riêng Chat.

Không chuyển trách nhiệm của Composer, Provider/Model selection, shared file services, extension host, terminal infrastructure hoặc application-level settings vào Chat nếu chúng đã có owner bên ngoài module.

### 0.4. Giới hạn source snapshot và giả định cần xác minh

| Nội dung | Điều đã xác minh từ ZIP | Cần xác minh tại working tree |
|---|---|---|
| Quy mô | 284 file: 229 `.ts`, 49 `.tsx`, 5 `.css`, 1 `.txt`; khoảng 32.702 LOC TypeScript/TSX theo audit snapshot. | File count/LOC có thay đổi sau thời điểm ZIP được tạo hay không. |
| Entry points | Có `ChatPanel.tsx`, `index.ts`, `chat.exports.ts`. | Toàn bộ importer/consumer bên ngoài module và contract mà host app đang sử dụng. |
| External dependencies | Có import `@/shared/platform`, `@/shared/files`, `@/shared/components`, `@/features/composer`, `@/context/*`, marketplace, shared hooks, React, Zustand và một số UI/runtime libraries. | Package versions, tsconfig aliases, bundler/lazy-import rules, CSS pipeline và test setup. |
| Runtime | Có `window.storage`, `extensionService`, browser APIs, EventSource/SSE, host message events, localStorage và React hooks. | Global type declarations, host message schema, extension-side acknowledgement semantics và lifecycle của webview. |
| Build/test | ZIP không chứa `package.json`, `tsconfig`, ESLint config, test config hoặc test files. | Lệnh lint/type-check/build/test thực tế của toàn `webview-ui`. |

**Không kết luận type-check, build, lint hoặc test pass chỉ từ ZIP.** Các quality gates phải chạy trong repository thật ở Phase 0 và sau mỗi phase.

---

## 1. Source audit — hiện trạng thực tế

### 1.1. Kiểm kê module trong source snapshot

| Chỉ số | Kết quả |
|---|---:|
| Tổng file | 284 |
| TypeScript (`.ts`) | 229 |
| TSX (`.tsx`) | 49 |
| CSS (`.css`) | 5 |
| Text fixture (`.txt`) | 1 |
| TypeScript/TSX LOC | Khoảng 32.702 |
| Root entry files | 3: `ChatPanel.tsx`, `index.ts`, `chat.exports.ts` |
| Test files trong ZIP | 0 |

### 1.2. Top-level ownership hiện tại

| Khu vực | Trách nhiệm hiện thấy | Nhận định |
|---|---|---|
| `components/` | ChatPanel UI composition, header/footer, message body, user/AI message và revert dialogs. | Giữ presentation ownership; một số component lớn đang trộn state, event và rendering. |
| `hooks/` | Conversation, LLM, message, tool, workflow, workspace, UI, cache và persistence hooks. | Giữ hook theo capability; cần bỏ trùng tên và tách hook orchestration lớn. |
| `services/` | Streaming, prompt builder, conversation save/cache, response processing, tool result/action. | Cần phân biệt orchestration với host/storage adapter và inject dependency. |
| `processing/` | Parser, normalizer, transformer và validator. | Hướng đúng cho pure processing; cần phá import cycle và chia parser lớn theo stage có contract. |
| `tools/` | Per-tool parser/executor/renderer/logic, question UI, shared tool components và registry. | Cấu trúc per-tool là điểm mạnh; giữ, chỉ chuẩn hóa registry và dependency direction. |
| `prompts/` | Prompt definitions theo Code/Executor/Orchestrator/Planner/Reviewer/Tester và shared sections. | Giữ tách theo agent role; tránh gộp thành prompt file lớn hoặc lặp shared rule. |
| `mcp/` | MCP definitions, tool sets, project ID và bridge. | Có thể giữ folder; bridge cần instance lifecycle, validation và injectable ports. |
| `stores/` | Workflow, provider connection, sensitive read và agent scope state. | Giữ store theo state owner; không dùng store thay repository/persistence contract. |
| `types/` | Message, chat, executor, renderer, tool, workspace, tag và agent types. | Type layer cần độc lập parser implementation và host implementation. |
| `constants/` | Chat constants và tool metadata hiện trộn lẫn. | Tách literal IDs và registry khỏi chat constants. |
| `utils/` | Question, renderer, permissions, tool, diff, handoff, formatting helpers. | Giữ pure helpers; không biến thành nơi tập trung service hoặc business workflow. |
| `executors/` | Executor compatibility entry point. | Giữ nếu host consumer đang import; rà lại sau khi refactor executor contract. |
| `__mock__/` | Mock response text đang được import bởi StreamingService. | Snapshot fixture rỗng; chỉ giữ nếu có mock workflow thực sự được hỗ trợ/test. |

### 1.3. Các lỗi P0 — correctness và trạng thái

| ID | File và vị trí trong snapshot | Vấn đề | Hướng xử lý |
|---|---|---|---|
| P0-01 | `services/streaming.service.ts:145–151` | Timeout gọi `AbortSignal.dispatchEvent()` thay vì hủy qua `AbortController.abort()`; tín hiệu có thể không chuyển sang `aborted`, request không dừng đúng. | Đổi contract để service nhận `AbortController` hoặc abort callback; timeout gọi `abort()` thật và cleanup timer. |
| P0-02 | `services/streaming.service.ts:251–296` | SSE buffer cuối được parse sau `onContent`; dòng `data:` không có newline cuối có thể không đến UI. Final line cũng chưa đi qua toàn bộ usage/metadata/error handling như vòng stream chính. | Tạo `processSseDataLine()` dùng chung; flush `TextDecoder` và buffer trước callback cuối. |
| P0-03 | `components/chatbody/ChatBody.tsx:962–984`, `MessageBox.tsx:268–302`, `ChatPanel.tsx:142–168` | Custom `React.memo` comparators bỏ sót props có ảnh hưởng UI/callback; có thể giữ render/callback cũ. | Gỡ comparator custom trước; chỉ viết lại khi profiler chứng minh cần và tests bao phủ toàn bộ props ảnh hưởng render. |
| P0-04 | `hooks/llm/useChatLLM.ts:1141–1217`; `hooks/handlers/useMessageHandlers.ts:200–231`; `hooks/llm/useMessageHandlers.ts:33–97`; `hooks/conversation/useConversationRestore.ts:294–330` | Side effect (persistence, UUID, timer, send request, sessionStorage/cache) nằm trong React state updater. | Updater chỉ trả state mới; side effect chạy trong event handler/effect được kiểm soát. Đồng bộ messages ref/revision để tránh race. |
| P0-05 | `components/chatbody/UserMessageBox.tsx:213–279` | Edit fallback gọi regenerate với messageId; nội dung người dùng vừa sửa không được truyền qua contract regenerate. | `onEditRequest` là contract bắt buộc khi enable Edit; không fallback sang regenerate. Disable action hoặc báo lỗi rõ nếu thiếu handler. |
| P0-06 | `hooks/tools/useToolActions.ts` | Tool action state có thể giữ từ conversation trước khi `conversationId` thay đổi. | Scope state theo conversation ID; reset/cancel pending action khi conversation đổi/unmount. |
| P0-07 | `hooks/conversation/useConversationRestore.ts` | Request restore cũ có thể hoàn tất muộn và ghi đè conversation hiện tại. | Thêm request generation/request ID hoặc AbortController; chỉ commit response còn hiệu lực. |
| P0-08 | `hooks/llm/useChatSession.ts` | `useMemo` dependencies chưa đại diện đủ dữ liệu được đọc. | Bỏ memo vô nghĩa hoặc sửa dependency theo immutable state/version. Không dùng length như identity của data. |
| P0-09 | `hooks/cache/useConversationCache.ts:55–63, 99–130` | `messagesSignature` chỉ dựa vào length, last message ID và content length; thay đổi message cũ hoặc content cùng độ dài không làm cache cập nhật. | Sử dụng revision/version được tăng theo mutation có kiểm soát hoặc cập nhật cache ngay tại state transition. |
| P0-10 | `services/conversation_cache.service.ts:29–33, 51–56, 73–81` | `questionAnswersStore` không bị dọn khi delete, clear hoặc LRU eviction của conversation cache. | Gộp question answers vào cache entry hoặc đồng bộ delete/clear/evict. |
| P0-11 | `hooks/messages/useMessageActions.ts:78–90, 113–175, 197–231` | Revert → gửi lại dựa trên `setTimeout(100)`; không bảo đảm host đã revert xong. | Dùng Promise/acknowledgement/request ID; nếu host chỉ có event, chờ completion event thay vì delay cố định. |

Không được chuyển sang chia nhỏ component/hook lớn trước khi P0 liên quan luồng dữ liệu đã có regression test.

### 1.4. Các vấn đề P1 — dependency, SRP và integration

| ID | File | Vấn đề | Hướng xử lý |
|---|---|---|---|
| P1-01 | `tools/tool.registry.ts` và `tools/*/*.parser.ts` | Registry import parser; một số parser import ngược registry để lấy ID → dependency cycle. | Tạo `tools/tool-ids.ts` làm module lá chứa literal IDs. Registry và parser chỉ import IDs; parser không import registry. |
| P1-02 | `constants/chat.constants.ts` | Chat constants phụ thuộc `TOOL_DEFS` và dựng tag/tool metadata; parser đi qua constants để quay lại registry. | Giữ chat-only constants; chuyển tool IDs sang `tool-ids.ts`, tag definitions sang `tool-tag.registry.ts`, tool behavior lookup ở registry. |
| P1-03 | `types/message.types.ts`, `types/renderer.types.ts`, `processing/parsers/response/response.types.ts`, parser barrel | Type model import từ parser barrel và kéo parser implementation ngược vào type dependency graph; `renderer.types`/`response.types` tham chiếu vòng nhau. | Tạo `types/question.types.ts` và `types/response.types.ts`; import type từ module thuần, không import parser barrel. |
| P1-04 | `types/tag.types.ts` | `ToolType`, `UITagType`, `TagType` đều alias `string`, không type-safe. | Derive literal union từ `TOOL_IDS` và `UI_TAG_IDS`. |
| P1-05 | `hooks/llm/useChatLLM.ts:74–1275` | Một hook gộp request validation/build, message lifecycle, attachment, prompt, streaming, parsing, tool state, persistence và error handling. | Giữ hook facade/session orchestration; tách sender hook, request builder, message factory và response pipeline. |
| P1-06 | `hooks/tools/useToolExecution.ts:50–728` | Gộp execution sequencing, permission, MCP/host interaction, result buffer, auto flush, single-line review và dangerous command approval. Hai nhánh flush có logic gần trùng. | Tách buffer, dangerous approval, single-line review; giữ execution coordinator và một đường flush duy nhất. |
| P1-07 | `components/chatbody/ChatBody.tsx:245–960` | Vừa tính layout/group/index, tìm message lân cận, xử lý UI state và render danh sách; lặp nhiều `find`/`findIndex` trong render, có thể O(n²). | Tạo layout builder pure và `ChatMessageList`; component còn orchestration/scroll/callback. |
| P1-08 | `processing/parsers/response/formats/xml-format.parser.ts:16–683` | Trộn tag scanning, thinking, markdown/code segmentation, question, tool, title, placeholder và debug; question parsing trùng `question.parser.ts`. | Tạo pipeline stage rõ; dùng chung question parser; không chia file nếu helper không có contract/test độc lập. |
| P1-09 | `tools/question/QuestionBlock.tsx:28–1009` | Trộn questionnaire state, draft, validation, pagination, summary, reset và navigation. Có nhánh `isCurrentAnswered()` unreachable với union hiện tại. | Tách `useQuestionnaireState` và `QuestionNavigationFooter`; xóa nhánh unreachable sau test. |
| P1-10 | `components/chatbody/UserMessageBox.tsx:130–821` | Trộn display/edit/copy/revert preview/host event/timeout/two drawers; logic preview gần trùng với RevertConfirmDrawer. | Tạo `useRevertPreview`; dùng một state dialog variant nếu hai workflow có chung lifecycle. |
| P1-11 | `services/conversation.service.ts:48–223` | `saveConversation()` có 13 positional args, đọc `window.storage`, ProviderConnectionStore, merge cache và host sync trong một hàm; `deleteConversation()` có thể trả `true` trước host acknowledgement. | Dùng `SaveConversationOptions`; tách storage adapter và host sync adapter; sửa semantics return value. |
| P1-12 | `types/executor.types.ts` | Type phụ thuộc `extensionService`/`messageDispatcher` implementation qua `typeof`; `ExecutorContext` quá rộng và `ToolExecutor.execute(action: any)`. | Khai báo ports/context contracts thuần; inject implementation ở composition boundary; context chỉ chứa capability executor cần. |
| P1-13 | `tools/tool-logic.ts` | Hook/module preload logic của tất cả tool; dynamic import code-splitting mất tác dụng; resolved Promise bị giữ trong pending map. | Load logic chỉ cho tool đang cần; xóa pending đúng lifecycle; giữ tool-specific lazy renderer/executor. |
| P1-14 | `mcp/mcp_bridge.ts` | Global EventSource/API/conversation scope, JSON.parse không guard, bridge tự phối hợp transport/validation/execution, context có no-op setter. | Instance lifecycle; inject transport/host/executor ports; validate event trước khi execute; bỏ no-op capability. |
| P1-15 | `services/prompt_builder.service.ts` | `hasMalformedError` không tạo reminder được dùng; `buildSkillsSection(homeDir)` nhận param không dùng; `SystemInfo as any` che lệch contract. | Sửa logic hoặc xóa dead branch; bỏ param thừa; cập nhật `SystemInfo` theo dữ liệu thực. |

### 1.5. Type, naming và dead code

| File/vị trí | Hiện trạng | Quyết định trong PLAN |
|---|---|---|
| `components/ChatHeader.tsx` | `displayedModel`, `currentAccount`, `messages` có `any`. | Dùng canonical Model/Account/Message type đã có trong host app; không tạo model/account trùng trong Chat. |
| `components/chatbody/MessageBox.tsx` | `action`, `files`, model/account dùng `any`; props thiếu `conversationId`/`onEditRequest` nhưng đọc qua cast. | Khai báo đầy đủ `MessageBoxProps`; dùng `ToolAction`, `UploadedFile`/canonical file type và shared model/account types. |
| `hooks/tools/useToolActions.ts` | `parsedMessages: any[]`. | Tạo `ParsedMessage` nếu chưa có canonical type; tránh lặp `Message + ParsedResponse` ở nhiều nơi. |
| `hooks/tools/useToolExecution.ts` | `action:any`, `actionOrActions:any`. | Dùng `ToolAction \| ToolAction[]`, `ToolExecutionResult` nếu result có contract riêng. |
| `services/streaming.service.ts` | model/account/meta/usage dùng `any`. | Type hóa `StreamConfig`, `StreamCallbacks`, `StreamMetadata`, `TokenUsage`. |
| `services/conversation_cache.service.ts` | model/account/action/question answers dùng `any`. | Dùng account/model canonical types, `ToolAction`, `QuestionAnswer`. |
| `services/prompt_builder.service.ts` | attached files/context callback dùng `any`. | Tạo `AttachedContextItem` discriminated union nếu host app chưa có type tương đương. |
| `hooks/conversation/useConversationRestore.ts` | meta/model/account `any`; ép `currentChat as any`. | Dùng `ChatSession` contract và shared types. |
| `mcp/mcp_bridge.ts` | MCP payload `data:any`. | Tạo `McpToolCallEvent` và runtime guard/schema validation. |
| `types/renderer.types.ts` | `Record<string, any>` ở answer/output props. | Dùng `QuestionAnswer`, `ToolOutputs`, `Record<string, unknown>` theo semantics thực tế. |
| `services/conversation.service.ts` | 13 positional args. | `SaveConversationOptions` object. |
| `components/chatbody/ChatBody.tsx` | `handleRetryRequest` thực chất là state setter. | Đổi thành `setPendingRetryId`. |
| `hooks/handlers/useMessageHandlers.ts` | Hook send/stop composer. | Đổi thành `useChatComposerActions`. |
| `hooks/llm/useMessageHandlers.ts` | Host message action/status events. | Di chuyển/đổi thành `hooks/events/useMessageActionEvents`. Không hợp nhất hai hook. |
| `components/ChatHeader.tsx` | `SqButton` không có call site. | Xóa sau khi search toàn workspace. |
| `components/ChatFooter.tsx` | `renderCountRef`, `responseRange` không được dùng; `footerPaddingBottom` truyền nhưng render padding bằng 0; `onReviewClick` no-op. | Xóa dead values/props hoặc nối behavior thật; không giữ callback giả. |
| `hooks/llm/useChatLLM.ts` | `handleToolAction` rỗng. | Xóa callback khỏi return/props/call chain sau khi tìm hết consumer. |
| `tools/question/QuestionBlock.tsx` | Debug counters chỉ tăng, không có consumer. | Xóa instrumentation thừa. |
| `xml-format.parser.ts` | Debug counters/nhánh rỗng không tiêu thụ. | Xóa debug residue; giữ instrumentation có consumer thực tế. |
| `hooks/llm/useConversationRefs.ts` | Debug refs không có consumer. | Xóa nếu global search xác nhận không đọc. |
| `hooks/tools/useToolExecution.ts` | `autoFlushCountRef` không có consumer. | Xóa sau xác minh. |

**Quy tắc:** không tạo type mới chỉ vì một file đang dùng `any`. Trước tiên tìm canonical types ở `src/webview-ui/src/features/*`, `shared`, composer/provider và host contracts. Type mới chỉ thuộc Chat khi concept được Chat sở hữu hoặc cần một contract riêng có ranh giới rõ.

---

## 2. Mục tiêu kiến trúc

### 2.1. Nguyên tắc

1. **Single runtime target:** chỉ `features/chat/` chứa code được build. `chat_backup/` là reference-only.
2. **Behavior-first migration:** không thay đổi UX, prompt semantics, tool payload, conversation metadata hoặc host message protocol chỉ vì đang tái cấu trúc file.
3. **Correctness trước decomposition:** sửa streaming, state updater, conversation race, edit semantics, cache lifecycle và revert acknowledgement trước.
4. **Feature boundary:** Chat không sở hữu Composer, Provider Account, shared file service, ExtensionHost, backend connection hoặc global settings; Chat consume public contracts của các owner này.
5. **Presentation separation:** components render; hooks gắn React lifecycle và UI state; services/application workflows phối hợp use cases; processing là pure transformation.
6. **Tool plugin boundary:** mỗi tool sở hữu parser/executor/renderer/logic riêng; central registry chỉ compose definitions, không là source cho IDs mà parser cần import ngược.
7. **Prompt boundary:** prompt role folders giữ ownership theo agent role; các section dùng chung nằm trong `prompts/shared/`; prompt text không phụ thuộc React UI.
8. **Typed contracts:** types không import parser barrel, React component, host implementation hoặc service runtime.
9. **Host dependency inversion:** storage, extension message, EventSource, clipboard/file APIs và provider API được đi qua contract/adapters; không giả lập API response trong core workflow.
10. **Immutable state transitions:** React updater và Zustand updates không chạy side effect; cache/persistence/host sync có lifecycle riêng.
11. **Explicit async lifecycle:** stream, timer, EventSource, listener, pending resolver và request phải có owner, cancellation và cleanup rõ.
12. **No over-abstraction:** không tạo folder/interface/factory chỉ để đạt tên Clean Architecture. Mỗi abstraction phải bảo vệ một boundary hoặc làm behavior có thể test.
13. **Compatibility at module edge:** giữ public exports và host integration ổn định trong quá trình migration; thay đổi contract chỉ sau khi consumer đã được cập nhật.
14. **No hidden fallback:** không dùng no-op function, `as any`, fallback sang regenerate hay `setTimeout(100)` để che thiếu contract.
15. **Incremental migration:** mỗi phase có acceptance criteria; không chuyển một lần toàn bộ 284 file nếu chưa có build/test gate.

### 2.2. Dependency direction

```text
Host application / external features
        |  public Chat API, typed props, host ports
        v
ChatPanel.tsx + Chat components
        |
        v
React hooks (presentation controllers / lifecycle)
        |
        v
Chat services (application coordination)
        |                         \
        v                          v
Pure processing / types       Injected host ports
(parsers, validators,         (storage, extension host,
transformers, layout)         network/event transport)
        ^                          ^
        |                          |
Tool parser / renderer      Adapter implementation
/ executor definitions     at Chat boundary or shared platform
        |
        v
Tool registry composes IDs + parser + executor + renderer
```

Quy tắc chi tiết:

- `types/` chỉ chứa types/contracts và có thể import type thuần khác; không import runtime registry, React component hoặc host service.
- `processing/` không import React hooks/components, Zustand stores, extension service hay browser UI. Các parser dùng pure helpers và literal IDs/types.
- `tools/*/*.parser.ts` không import `tools/tool.registry.ts`.
- `tools/tool.registry.ts` được phép đăng ký parser/executor/renderer và lazy loaders; parser/executor không quay ngược import registry.
- `components/` được phép dùng hooks và typed props; không gọi storage/host transport trực tiếp.
- `hooks/` được phép phối hợp services/stores và React lifecycle; không chứa parser implementation dài, prompt text hoặc raw host transport logic.
- `services/` được phép phối hợp processing và injected ports; không import component/hook.
- `prompts/` không import React, UI components hoặc Zustand; prompt builder consume prompt definitions và typed context.
- `mcp/` consume tool/host ports; transport event cần validate trước khi gọi executor.
- `stores/` giữ shared in-memory state thuộc Chat; không trở thành persistence layer hoặc nơi đặt mọi business logic.
- External feature imports chỉ dùng public export/contract đã được host app công bố; tránh deep import vào implementation nội bộ của feature khác.

### 2.3. Luồng gửi message chuẩn

```text
ChatFooter / Composer callback
    -> useChatComposerActions
        -> useChatLLM (public chat session facade)
            -> useChatMessageSender
                -> chat-request.builder
                -> chat-message.factory
                -> PromptBuilder
                -> StreamingService
                -> chat-response.pipeline
                    -> provider normalizer
                    -> parser (XML / JSON)
                    -> validator
                    -> ParsedResponse
                -> ToolExecution coordinator (khi có tool action)
                -> conversation persistence / host sync
```

- Từng bước nhận typed input, trả typed result và có thể test độc lập.
- `useChatLLM` không chứa toàn bộ request/stream/parse/persist implementation.
- Không gọi persistence hoặc network bên trong `setMessages(prev => ...)`.
- Stream final buffer phải được flush trước completion callback.
- Một request thuộc một `conversationId` và có cancellation/identity để response cũ không ghi đè session mới.

### 2.4. Luồng tool execution chuẩn

```text
Parsed ToolAction
    -> Tool registry lookup
        -> permission / approval decision
            -> injected ExecutorContext ports
                -> tool executor
                    -> ToolExecutionResult
                        -> shared result buffer
                            -> one flush path
                                -> assistant message / conversation update
                                    -> tool renderer
```

- Registry là catalog/lookup, không phải dependency của parser.
- Parser chỉ cần tool IDs và parser contracts.
- Executor chỉ nhận capability cần thiết; không nhận toàn bộ Chat runtime.
- Renderer chỉ hiển thị result/outputs; không tự execute tool.
- Permission/approval decisions và result buffering phải có owner/lifecycle rõ.

### 2.5. Ranh giới ownership

| Owner | Sở hữu | Không sở hữu |
|---|---|---|
| Chat | Message/conversation UI state, parsing, prompt composition, tool orchestration, Chat-specific stores/cache và host workflow gắn với conversation. | Composer's model/account picker, global provider credentials, file explorer service, backend configuration, extension host implementation. |
| Composer feature | Input/composer UI, provider/model/account selection UI và hooks được host app công bố. | Conversation parsing, tool registry, Chat persistence. |
| Shared platform | Extension host messaging, storage capability, common logging, host bridge primitives. | Chat-specific conversation state hoặc tool workflow. |
| Shared files | File metadata/icon mapping và file operations được tái sử dụng. | Chat message parser hoặc tool renderer riêng. |
| Marketplace | Installed skill/marketplace data contracts. | Prompt orchestration của Chat. |
| MCP runtime | MCP transport/protocol contracts nếu được host app quản lý chung. | Chat conversation UI state. |

---

## 3. Target structure — `src/webview-ui/src/features/chat/`

### 3.1. Quyết định kiến trúc đã chốt

| Quyết định | Quy tắc áp dụng |
|---|---|
| Active folder | `src/webview-ui/src/features/chat/` là nơi duy nhất triển khai. |
| Backup folder | `src/webview-ui/src/features/chat_backup/` giữ nguyên để tham khảo; không nằm trong target tree và không import runtime. |
| Module entry | Giữ `ChatPanel.tsx`, `index.ts`, `chat.exports.ts` trong lúc migration; thay đổi exports phải có consumer map. |
| Public API | `index.ts` chỉ expose default ChatPanel; `chat.exports.ts` expose các contracts/reusable exports được host app thật sự dùng. Không export toàn bộ internal folders. |
| Internal paths | Giữ alias chuẩn `@/features/chat/...` hoặc relative imports nhất quán; không dùng alias `chat_backup`. Không đổi toàn bộ 95 self-import trong một task nếu không có lợi ích cụ thể. |
| Components | Giữ nhóm UI dưới `components/`; tạo `ChatMessageList` và `ChatHeaderStatsRow` vì có trách nhiệm render độc lập. |
| Hooks | Hook phải có lifecycle React và trả state/actions rõ; hook không thay thế service/use case. Hai hook cùng tên cũ phải được đổi tên theo responsibility. |
| Services | Chứa service orchestration hoặc adapter được inject; không vừa truy cập storage vừa tự quyết định UI. |
| Processing | Parser/normalizer/transformer/validator và layout builder pure; không truy cập global state/DOM/host. DOM search nằm trong hook UI, không đặt vào processing. |
| Tools | Giữ cấu trúc per-tool. Không tạo một file executor/parser/renderer khổng lồ. IDs tách khỏi registry. |
| Prompts | Giữ phân nhóm agent role hiện có; chỉ hợp nhất shared section khi thực sự trùng behavior/text và có test snapshot. |
| MCP | Giữ module `mcp/`; bridge quản lý instance lifecycle thay vì global singleton state không kiểm soát. |
| Stores | Giữ Zustand stores hiện tại nếu chúng có consumer; state store không được chứa host transport implementation. |
| Types | Type thuần, không phụ thuộc parser/runtime. Không nhân bản Model/Account/File types đã có trong host app. |
| Naming | Tên class/type PascalCase; biến/hàm camelCase; hooks bắt đầu `use`; giữ suffix hiện có (`.service.ts`, `.parser.ts`, `.renderer.tsx`, `.util.ts`) để không tạo mechanical churn. File mới theo naming pattern cùng khu vực. |
| Folder creation | Chỉ tạo folder có file thật; không tạo `domain/`, `application/`, `infrastructure/` rỗng chỉ để bắt chước một kiến trúc khác. |
| Test placement | Theo test convention đã có của `webview-ui`; nếu chưa có thì tạo cấu trúc test cho feature Chat ở root test area thay vì nhét test production vào `features/chat`. |

### 3.2. Target tree

> Tree bên dưới là target sau các phase refactor. Các file hiện có được giữ nguyên path nếu không được nêu rõ trong mục migration. Ba file được chuyển/đổi tên là `hooks/llm/useMessageHandlers.ts`, `hooks/handlers/useMessageHandlers.ts` và `processing/parsers/response/response.types.ts`. File mới được bổ sung khi đến phase tương ứng; không tạo tất cả placeholder cùng lúc.

```text
src/webview-ui/src/features/chat/
├── chat.exports.ts
├── ChatPanel.tsx
├── index.ts
├── __mock__
│   └── mock-response.txt
├── components
│   ├── ChatFooter.tsx
│   ├── ChatHeader.tsx
│   ├── ChatHeaderStatsRow.tsx
│   ├── chatbody
│   │   ├── ChatBody.tsx
│   │   ├── ChatMessageList.tsx
│   │   ├── ContinueTaskButton.tsx
│   │   ├── MessageBox.tsx
│   │   ├── OtherAgentsActivity.tsx
│   │   ├── QueuedMessages.tsx
│   │   ├── SearchBar.tsx
│   │   ├── ToolSection.tsx
│   │   ├── UserMessageBox.tsx
│   │   ├── WaitingIndicator.tsx
│   │   └── aimessagebox
│   │       ├── AIMessageBox.tsx
│   │       ├── MessageBar.tsx
│   │       └── TagRouter.tsx
│   └── revert
│       ├── RetryConfirmDrawer.tsx
│       └── RevertConfirmDrawer.tsx
├── constants
│   └── chat.constants.ts
├── executors
│   └── index.ts
├── hooks
│   ├── account
│   │   └── useAccountUsageRefresh.ts
│   ├── api
│   │   ├── useApiConfiguration.ts
│   │   ├── useMcpHeartbeat.ts
│   │   └── useProviderCapabilities.ts
│   ├── cache
│   │   └── useConversationCache.ts
│   ├── conversation
│   │   ├── useConversationMenuActions.ts
│   │   ├── useConversationOverrides.ts
│   │   ├── useConversationRestore.ts
│   │   ├── useDraftManagement.ts
│   │   ├── useInitialMessage.ts
│   │   └── useRevertPreview.ts
│   ├── events
│   │   ├── useExternalMessages.ts
│   │   └── useMessageActionEvents.ts
│   ├── handlers
│   │   ├── useChatComposerActions.ts
│   │   └── useTextareaHandlers.ts
│   ├── llm
│   │   ├── useBrowserSession.ts
│   │   ├── useChatLLM.ts
│   │   ├── useChatMessageSender.ts
│   │   ├── useChatSendMessage.ts
│   │   ├── useChatSession.ts
│   │   ├── useConversationRefs.ts
│   │   └── useStreamingState.ts
│   ├── messages
│   │   ├── useChatTokenStats.ts
│   │   ├── useContextUsage.ts
│   │   ├── useConversationInsights.ts
│   │   ├── useFileStats.ts
│   │   ├── useMessageActions.ts
│   │   └── useMessageParsing.ts
│   ├── persistence
│   │   └── useConversationPersistence.ts
│   ├── tools
│   │   ├── useDangerousCommandApproval.ts
│   │   ├── useSingleLineReview.ts
│   │   ├── useToolActions.ts
│   │   ├── useToolExecution.ts
│   │   ├── useToolGroupState.ts
│   │   ├── useToolHostEvents.ts
│   │   └── useToolResultBuffer.ts
│   ├── ui
│   │   ├── useCollapseSections.ts
│   │   ├── useDomTextSearch.ts
│   │   ├── useMessagePagination.ts
│   │   ├── useScrollBehavior.ts
│   │   └── useUIState.ts
│   ├── workflow
│   │   └── useWorkflowInbox.ts
│   └── workspace
│       ├── useChatAttachments.ts
│       ├── useFileUpload.ts
│       └── useWorkspaceData.ts
├── mcp
│   ├── mcp-tool-defs.ts
│   ├── mcp-tool-sets.ts
│   ├── mcp.types.ts
│   ├── mcp_bridge.ts
│   └── project-id.ts
├── processing
│   ├── chat-message-layout.util.ts
│   ├── chat-response.pipeline.ts
│   ├── normalizers
│   │   └── claude-sandbox-tool.normalizer.ts
│   ├── parsers
│   │   ├── content
│   │   │   ├── conversation-title.parser.ts
│   │   │   ├── markdown.parser.ts
│   │   │   ├── question.parser.ts
│   │   │   └── thinking.parser.ts
│   │   ├── response
│   │   │   ├── response.parser.ts
│   │   │   └── formats
│   │   │       ├── json-format.parser.ts
│   │   │       └── xml-format.parser.ts
│   │   ├── syntax
│   │   │   └── closing-tag-finder.ts
│   │   └── tool-calls
│   │       └── tool-action.factory.ts
│   ├── transformers
│   │   └── deepseek-dsml.transformer.ts
│   └── validators
│       └── response.validator.ts
├── prompts
│   ├── agent-prompts.ts
│   ├── code
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── logging.ts
│   │   ├── mcp-connector.ts
│   │   ├── prompt-modes.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-format.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   └── workflow.ts
│   ├── executor
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── skill-reference.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-list.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   ├── orchestrator
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   ├── planner
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── messaging.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   ├── reviewer
│   │   ├── config.ts
│   │   ├── constraints.ts
│   │   ├── identity.ts
│   │   ├── index.ts
│   │   ├── system-context.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-validation.ts
│   │   ├── tools-reference.ts
│   │   ├── types.ts
│   │   └── workflow.ts
│   ├── shared
│   │   ├── mcp.ts
│   │   ├── tool-docs.ts
│   │   ├── tool-format-reminder.ts
│   │   ├── tool-names.ts
│   │   └── types.ts
│   └── tester
│       ├── config.ts
│       ├── constraints.ts
│       ├── identity.ts
│       ├── index.ts
│       ├── system-context.ts
│       ├── tool-format-reminder.ts
│       ├── tool-validation.ts
│       ├── tools-reference.ts
│       ├── types.ts
│       └── workflow.ts
├── services
│   ├── chat-message.factory.ts
│   ├── chat-request.builder.ts
│   ├── chat_retry.policy.ts
│   ├── conversation-host-sync.service.ts
│   ├── conversation-storage.service.ts
│   ├── conversation.service.ts
│   ├── conversation_cache.service.ts
│   ├── prompt_builder.service.ts
│   ├── response_processing.service.ts
│   ├── streaming.service.ts
│   ├── tool-result.service.ts
│   └── tool_action.service.ts
├── stores
│   ├── agent-scope.context.ts
│   ├── provider_connection.store.ts
│   ├── sensitive_read.store.ts
│   └── workflow.store.ts
├── tools
│   ├── index.ts
│   ├── tool-docs.ts
│   ├── tool-ids.ts
│   ├── tool-logic.ts
│   ├── tool-tag.registry.ts
│   ├── tool.registry.ts
│   ├── conversation-title
│   │   ├── conversation-title.executor.ts
│   │   └── index.ts
│   ├── create-agent
│   │   ├── create-agent.executor.ts
│   │   ├── create-agent.parser.ts
│   │   ├── create-agent.renderer.tsx
│   │   └── index.ts
│   ├── delete-agent
│   │   ├── delete-agent.executor.ts
│   │   ├── delete-agent.parser.ts
│   │   ├── delete-agent.renderer.tsx
│   │   └── index.ts
│   ├── delete-file
│   │   ├── delete-file.executor.ts
│   │   ├── delete-file.logic.ts
│   │   ├── delete-file.parser.ts
│   │   ├── delete-file.renderer.tsx
│   │   └── index.ts
│   ├── error
│   │   ├── error.renderer.tsx
│   │   ├── ErrorBlock.css
│   │   ├── ErrorBlock.tsx
│   │   └── index.ts
│   ├── find-files
│   │   ├── find-files.executor.ts
│   │   ├── find-files.logic.ts
│   │   ├── find-files.parser.ts
│   │   ├── find-files.renderer.tsx
│   │   └── index.ts
│   ├── grep
│   │   ├── grep.executor.ts
│   │   ├── grep.logic.ts
│   │   ├── grep.parser.ts
│   │   ├── grep.renderer.tsx
│   │   ├── GrepBlock.tsx
│   │   └── index.ts
│   ├── list-agents
│   │   ├── index.ts
│   │   ├── list-agents.executor.ts
│   │   ├── list-agents.parser.ts
│   │   └── list-agents.renderer.tsx
│   ├── list-files
│   │   ├── index.ts
│   │   ├── list-files.executor.ts
│   │   ├── list-files.logic.ts
│   │   ├── list-files.parser.ts
│   │   └── list-files.renderer.tsx
│   ├── markdown
│   │   ├── index.ts
│   │   ├── markdown.renderer.tsx
│   │   ├── MarkdownBlock.css
│   │   └── MarkdownBlock.tsx
│   ├── question
│   │   ├── ConfirmQuestion.tsx
│   │   ├── index.ts
│   │   ├── MultiChoiceQuestion.tsx
│   │   ├── question.renderer.tsx
│   │   ├── QuestionBlock.css
│   │   ├── QuestionBlock.tsx
│   │   ├── QuestionNavigationFooter.tsx
│   │   ├── QuestionSummary.tsx
│   │   ├── SingleChoiceQuestion.tsx
│   │   ├── TextQuestion.tsx
│   │   └── useQuestionnaireState.ts
│   ├── read-file
│   │   ├── index.ts
│   │   ├── read-file.executor.ts
│   │   ├── read-file.logic.ts
│   │   ├── read-file.parser.ts
│   │   ├── read-file.renderer.tsx
│   │   └── read-file.sensitive-box.tsx
│   ├── read-skill
│   │   ├── index.ts
│   │   ├── read-skill.executor.ts
│   │   ├── read-skill.logic.ts
│   │   ├── read-skill.parser.ts
│   │   └── read-skill.renderer.tsx
│   ├── receive-message
│   │   ├── index.ts
│   │   ├── receive-message.executor.ts
│   │   ├── receive-message.parser.ts
│   │   └── receive-message.renderer.tsx
│   ├── replace-in-file
│   │   ├── index.ts
│   │   ├── replace-in-file.executor.ts
│   │   ├── replace-in-file.logic.ts
│   │   ├── replace-in-file.parser.ts
│   │   └── replace-in-file.renderer.tsx
│   ├── run-command
│   │   ├── index.ts
│   │   ├── run-command.executor.ts
│   │   ├── run-command.logic.ts
│   │   ├── run-command.parser.ts
│   │   ├── run-command.renderer.tsx
│   │   ├── TerminalBlock.css
│   │   └── TerminalBlock.tsx
│   ├── send-message
│   │   ├── index.ts
│   │   ├── send-message.executor.ts
│   │   ├── send-message.parser.ts
│   │   └── send-message.renderer.tsx
│   ├── shared
│   │   ├── agent-card.tsx
│   │   ├── agent-tool-parser.util.ts
│   │   └── tool-row.tsx
│   ├── warning
│   │   ├── index.ts
│   │   ├── warning.renderer.tsx
│   │   ├── WarningBlock.css
│   │   └── WarningBlock.tsx
│   └── write-to-file
│       ├── index.ts
│       ├── write-to-file.executor.ts
│       ├── write-to-file.logic.ts
│       ├── write-to-file.parser.ts
│       └── write-to-file.renderer.tsx
├── types
│   ├── agents.types.ts
│   ├── attachment.types.ts
│   ├── chat-body.types.ts
│   ├── chat.types.ts
│   ├── conversation.types.ts
│   ├── executor.types.ts
│   ├── message.types.ts
│   ├── question.types.ts
│   ├── renderer.types.ts
│   ├── response.types.ts
│   ├── streaming.types.ts
│   ├── tag.types.ts
│   ├── tool-execution.types.ts
│   ├── tool.types.ts
│   ├── tool_outputs.types.ts
│   ├── workspace.types.ts
│   └── zen_module.types.ts
└── utils
    ├── chat_header.util.ts
    ├── diff_utils.util.ts
    ├── grep_formatter.util.ts
    ├── handoff.util.ts
    ├── html_entities_decoder.util.ts
    ├── permission_utils.util.ts
    ├── question-answer.util.ts
    ├── question_utils.util.ts
    ├── renderer_utils.util.ts
    ├── tool_parser.util.ts
    └── tool_utils.util.ts
```

**Các file có điều kiện:**

- `types/streaming.types.ts`, `types/attachment.types.ts`, `types/conversation.types.ts` chỉ tạo nếu Phase 0 xác nhận không có canonical host types đang đảm nhiệm đúng contract đó.
- `services/conversation-storage.service.ts` và `services/conversation-host-sync.service.ts` chỉ giữ thành hai module nếu storage và host synchronization thực sự có lifecycle/consumer/test độc lập. Nếu `shared/platform` đã cung cấp một adapter phù hợp, ưu tiên inject adapter đó, không tạo duplicate adapter trong Chat.
- `tools/tool-tag.registry.ts` chỉ giữ metadata cho UI tags. Nó không được import `tool.registry.ts`; nếu registry hiện tại không có tag metadata độc lập thì gộp phần phù hợp vào tool registry mà không tạo file thừa.
- `__mock__/mock-response.txt` chỉ tồn tại nếu mock streaming là capability có chủ đích và được cấu hình rõ ràng. Nếu không, gỡ mock branch và fixture sau khi xác nhận không có use case/test cần nó.

### 3.3. File-by-file responsibility catalog — entry points và UI

| File | Trách nhiệm và contract | Boundary | Phase |
|---|---|---|---|
| `ChatPanel.tsx` | Composition root của Chat UI; nối session hook, panel props và các phần UI cấp module. | Không chứa parser/stream loop/tool registry implementation. | 0–1 |
| `index.ts` | Public default export cho module Chat. | Không export mọi internal helper. | 0–1 |
| `chat.exports.ts` | Public named exports/types mà host app sử dụng; giữ compatibility trong migration. | Chỉ expose API ổn định; không deep-export implementation nội bộ. | 0–1 |
| `components/ChatHeader.tsx` | Header UI, provider/model display và action controls theo props/hooks đã typed. | Không sở hữu provider/account domain và không định nghĩa duplicate model/account types. | 5 |
| `components/ChatHeaderStatsRow.tsx` | Render StatsRow/summary metrics đã được ChatHeader tính hoặc nhận qua props. | Không fetch data hoặc gọi provider service. | 5 |
| `components/ChatFooter.tsx` | Footer UI, composer integration, history mode, review affordance và send/stop controls. | Không sở hữu composer business state trùng với Composer feature; no-op callbacks không được giữ. | 5 |
| `components/chatbody/ChatBody.tsx` | Orchestrate message body state, scroll, visible range và callback wiring. | Không tự tính lại các message index/group lookup phức tạp trong render. | 5 |
| `components/chatbody/ChatMessageList.tsx` | Render danh sách message theo `ChatMessageLayout`/render model và stable keys. | Không thực hiện parsing, persistence hoặc host event handling. | 5 |
| `components/chatbody/MessageBox.tsx` | Composition component phân nhánh user/assistant message renderer theo typed props. | Không ép props bằng `as any`; không chứa edit/revert workflow. | 5 |
| `components/chatbody/UserMessageBox.tsx` | Render user message, expose edit/copy/revert actions. | Revert preview lifecycle phải dùng `useRevertPreview`; edit handler là explicit contract. | 5 |
| `components/chatbody/aimessagebox/AIMessageBox.tsx` | Render assistant message segments/thinking/tool/markdown qua typed parsed response. | Không tự gọi parser hoặc tool executor. | 5 |
| `components/chatbody/aimessagebox/TagRouter.tsx` | Map parsed UI tag blocks sang UI renderer components. | Không truy cập tool registry để thực thi action. | 5 |
| `components/chatbody/aimessagebox/MessageBar.tsx` | Render message-level toolbar/actions. | Không chứa business action workflows. | 5 |
| `components/chatbody/ContinueTaskButton.tsx` | Presentational button/action trigger để tiếp tục task. | Không tự gọi host service. | 5 |
| `components/chatbody/WaitingIndicator.tsx` | Waiting/generation status indicator. | Không quyết định generation state. | 5 |
| `components/chatbody/ToolSection.tsx` | Group tool cards/sections trong một assistant turn. | Không thực thi tool hoặc flush tool result. | 5 |
| `components/chatbody/SearchBar.tsx` | Search UI cho message content. | DOM highlight/navigation lifecycle thuộc `useDomTextSearch`. | 5 |
| `components/chatbody/OtherAgentsActivity.tsx` | Render activity state từ Workflow store. | Không tạo/điều phối agent. | 5 |
| `components/chatbody/QueuedMessages.tsx` | Render queued agent/message items. | Không trực tiếp mutate remote queue. | 5 |
| `components/revert/RevertConfirmDrawer.tsx` | Confirmation UI cho revert preview và file changes. | Không tự đăng ký listener/timeout transport riêng nếu hook đã quản lý preview. | 5 |
| `components/revert/RetryConfirmDrawer.tsx` | Confirmation UI cho retry action. | Không tự gửi request. | 5 |

### 3.4. File-by-file responsibility catalog — hooks

| File | Trách nhiệm và contract | Boundary | Phase |
|---|---|---|---|
| `hooks/llm/useChatLLM.ts` | Public Chat session facade; giữ refs/session orchestration và expose stable API cho ChatPanel. | Không giữ toàn bộ send/stream/parse/persist pipeline. | 4 |
| `hooks/llm/useChatMessageSender.ts` | Orchestrate một message send/edit/regenerate request và quản lý lifecycle của request. | Không tự tạo prompt/parser/host adapter; dùng builder/factory/services. | 4 |
| `hooks/llm/useChatSendMessage.ts` | Adapter nối composer send action với Chat session contract hiện có. | Không tạo pipeline gửi thứ hai; Phase 0 phải xác định quan hệ với useChatMessageSender trước khi giữ cả hai. | 4 |
| `hooks/llm/useChatSession.ts` | Kết hợp Chat session state, selected tab, provider/model context và callbacks. | Memoization chỉ dùng khi dependency identity đầy đủ; không chứa side effect trong memo. | 4 |
| `hooks/llm/useConversationRefs.ts` | Quản lý refs ổn định cho session/conversation/message lifecycle khi cần. | Xóa debug-only refs không có consumer. | 2 |
| `hooks/llm/useStreamingState.ts` | UI streaming state/refs và reset theo request/conversation lifecycle. | Không triển khai SSE transport. | 2 |
| `hooks/llm/useBrowserSession.ts` | Browser session UI/runtime integration nếu host app còn yêu cầu. | Không tự giữ global EventSource ngoài lifecycle. | 7 |
| `hooks/events/useMessageActionEvents.ts` | Nhận host events cho message action status và map sang Chat state. | Không sở hữu composer send/stop actions. | 3 |
| `hooks/handlers/useChatComposerActions.ts` | Điều phối composer send/stop/textarea callbacks trong Chat boundary. | Không xử lý host-originated message action events. | 3 |
| `hooks/handlers/useTextareaHandlers.ts` | Textarea-specific keyboard/input behavior nếu vẫn còn owner tại Chat. | Không trùng với Composer feature hook; Phase 0 xác minh owner. | 5 |
| `hooks/conversation/useConversationRestore.ts` | Restore/select conversation và guard request cũ. | Không commit response nếu request generation đã lỗi thời. | 2 |
| `hooks/conversation/useConversationMenuActions.ts` | Menu action handlers cho conversation (rename/delete/duplicate/...). | Không tự thao tác storage trực tiếp. | 5 |
| `hooks/conversation/useConversationOverrides.ts` | Resolve per-conversation prompt/tool-format overrides. | Không lưu global setting trong conversation metadata. | 4 |
| `hooks/conversation/useDraftManagement.ts` | Draft lifecycle theo conversation ID. | Không chia sẻ draft giữa hai conversation nếu không có explicit key. | 5 |
| `hooks/conversation/useInitialMessage.ts` | Nhận và xử lý initial prompt/message từ host route/context. | Chỉ consume typed input; không tạo message pipeline song song. | 5 |
| `hooks/conversation/useRevertPreview.ts` | Promise/event lifecycle cho revert preview, timeout, listener cleanup và cancellation. | Không render drawer hoặc execute revert. | 5 |
| `hooks/cache/useConversationCache.ts` | React binding/selector cho ConversationCache và revision consistency. | Không tự duy trì một cache khác với service cache. | 2 |
| `hooks/persistence/useConversationPersistence.ts` | Gắn persistence lifecycle với message/conversation transition. | Không thực hiện side effect trong state updater hoặc ghi cache từ signature thiếu dữ liệu. | 2 |
| `hooks/messages/useMessageActions.ts` | Orchestrate regenerate/edit/retry/revert message use cases. | Không dựa timeout cố định để chờ host acknowledgement. | 2 |
| `hooks/messages/useMessageParsing.ts` | UI-facing parsing selector/cache nếu thực sự cần memoize parsed messages. | Không sở hữu parser implementation; không parse trùng ở nhiều layer. | 4 |
| `hooks/messages/useConversationInsights.ts` | Derive conversation insights/metrics. | Pure/derived state; không mutation conversation. | 5 |
| `hooks/messages/useChatTokenStats.ts` | Token usage state/summary. | Không gọi provider usage API trực tiếp. | 5 |
| `hooks/messages/useContextUsage.ts` | Context usage selector/derived metrics. | Xóa nếu không còn consumer thực tế. | 5 |
| `hooks/messages/useFileStats.ts` | Derive file mutation stats từ tool outputs/message state. | Không sở hữu file-system operations. | 5 |
| `hooks/tools/useToolActions.ts` | Action orchestration và conversation-scoped tool action state. | Reset/cancel khi `conversationId` thay đổi; không nhận `any[]`. | 2 |
| `hooks/tools/useToolExecution.ts` | Coordinator cho sequential execution/permission/host/tool registry flow. | Không đồng thời sở hữu buffering, dangerous approval và review state. | 4 |
| `hooks/tools/useToolResultBuffer.ts` | Buffer, merge, deduplicate và flush tool results theo message/turn. | Chỉ có một final flush path; không giữ result sau conversation cleanup. | 4 |
| `hooks/tools/useDangerousCommandApproval.ts` | Pending dangerous command và proceed/cancel lifecycle. | Không gọi executor trực tiếp ngoài coordinator. | 4 |
| `hooks/tools/useSingleLineReview.ts` | Review/confirm/reject state cho single-line changes. | Không trộn với general permission policy. | 4 |
| `hooks/tools/useToolGroupState.ts` | Group/collapse UI state của tool results. | Không tự lookup tool execution implementation. | 5 |
| `hooks/tools/useToolHostEvents.ts` | Bridge host-originated tool events sang typed UI state. | Không parse raw host event trong component. | 7 |
| `hooks/workflow/useWorkflowInbox.ts` | Derive workflow agent inbox/activity state. | Không sở hữu Workflow store schema và không gọi tool executor. | 7 |
| `hooks/account/useAccountUsageRefresh.ts` | Account usage refresh coordination nếu host/provider contract yêu cầu. | Không sở hữu credential/account CRUD; cân nhắc chuyển về owner feature nếu chỉ là provider account concern. | 7 |
| `hooks/api/useApiConfiguration.ts` | Read-only access to configured API endpoint/settings context. | Không tự tạo backend configuration hoặc auth token. | 7 |
| `hooks/api/useMcpHeartbeat.ts` | Heartbeat lifecycle nếu MCP host protocol hiện tại yêu cầu. | Có cleanup/cancel và không tạo heartbeat khi panel inactive nếu policy không yêu cầu. | 7 |
| `hooks/api/useProviderCapabilities.ts` | Query/cache provider capabilities qua host contract. | Không duplicate Provider feature capability source of truth. | 7 |
| `hooks/ui/useCollapseSections.ts` | Reusable UI collapse state. | Không chứa message business state. | 5 |
| `hooks/ui/useMessagePagination.ts` | Visible range/pagination logic cho long conversation. | Không scan toàn mảng lặp lại ở render. | 5 |
| `hooks/ui/useScrollBehavior.ts` | Scroll anchoring/auto-scroll lifecycle. | Không mutate render state trong render phase; cleanup observers/timers. | 5 |
| `hooks/ui/useUIState.ts` | Chat-only UI state nếu còn dùng. | Không biến thành global catch-all state. | 5 |
| `hooks/ui/useDomTextSearch.ts` | DOM text highlight, navigation, selection cleanup cho SearchBar. | Chỉ DOM/search UI; không parse conversation messages. | 5 |
| `hooks/workspace/useWorkspaceData.ts` | Host workspace data binding; public export được giữ nếu bên ngoài đang dùng. | Không truy cập host API không qua typed contract. | 7 |
| `hooks/workspace/useChatAttachments.ts` | Attachments state/selection trong Chat workspace. | Dùng canonical UploadedFile/attachment type; không duplicate File feature. | 5 |
| `hooks/workspace/useFileUpload.ts` | Điều phối upload thông qua host/shared files contract. | Không tự triển khai storage backend. | 7 |
| `hooks/events/useExternalMessages.ts` | Nhận external message events và xác định conversation scope. | Không xử lý event payload bằng `any`; cleanup listeners. | 7 |

### 3.5. File-by-file responsibility catalog — services, processing, types

| File | Trách nhiệm và contract | Boundary | Phase |
|---|---|---|---|
| `services/streaming.service.ts` | SSE/stream transport, decode chunks, parse SSE framing và emit typed callbacks. | Không build prompt, update React state hoặc dùng `AbortSignal.dispatchEvent`. | 2 |
| `services/prompt_builder.service.ts` | Compose prompt từ agent role, project/system context, skills và conversation context. | Không chứa UI; không có `any` hoặc unused params. | 4 |
| `services/conversation.service.ts` | Public facade/use case cho save/delete/read metadata, nhận options object và điều phối adapter. | Không tự truy cập `window.storage` và extension host trong cùng hàm. | 6 |
| `services/conversation-storage.service.ts` | Storage adapter cho conversation serialization/read/write khi không có adapter tương đương ở shared platform. | Không gửi host synchronization message. | 6, conditional |
| `services/conversation-host-sync.service.ts` | Host synchronization adapter và acknowledgement handling. | Không tự serialize toàn bộ conversation nếu storage owner đảm nhiệm. | 6, conditional |
| `services/conversation_cache.service.ts` | In-memory/LRU cache cho messages, metadata và question answers trong một lifecycle nhất quán. | Delete/clear/evict phải cleanup tất cả data của cùng conversation. | 2 |
| `services/chat_retry.policy.ts` | Pure policy/config cho retry limits/backoff conditions. | Không gọi timer/network. | 4 |
| `services/response_processing.service.ts` | Shared response processing facade/debug helpers được pipeline sử dụng. | Không bị import bởi type model; debug chỉ tồn tại khi có consumer. | 4 |
| `services/tool-result.service.ts` | Pure tool result formatting/aggregation và shared output normalization. | Không giữ React state. | 4 |
| `services/tool_action.service.ts` | Index/derive tool actions từ parsed response. | Không lookup parser implementation ngược qua registry. | 4 |
| `services/chat-request.builder.ts` | Tạo typed request payload/provider options/messages/attachment serialization. | Không gửi request hoặc update UI state. | 4 |
| `services/chat-message.factory.ts` | Factory tạo user/assistant message theo message contract chung. | Không gọi clock/random trực tiếp nếu cần deterministic tests; inject ID/time source khi cần. | 4 |
| `processing/chat-response.pipeline.ts` | Điều phối normalize → parse → validate → typed parsed result. | Không gọi React, persistence hoặc render. | 4 |
| `processing/chat-message-layout.util.ts` | Build `ChatMessageLayout`/render model với index maps và relationship lookups một lần. | Pure function; không phụ thuộc React component. | 5 |
| `processing/parsers/content/conversation-title.parser.ts` | Parse conversation title marker. | Pure parsing. | 4 |
| `processing/parsers/content/thinking.parser.ts` | Parse/restore thinking blocks. | Không phụ thuộc UI. | 4 |
| `processing/parsers/content/markdown.parser.ts` | Normalize/parse markdown content. | Không render React. | 4 |
| `processing/parsers/content/question.parser.ts` | Canonical parser cho question schema/tag. | Không import QuestionBlock hoặc registry runtime. | 3–4 |
| `processing/parsers/response/response.parser.ts` | Public parser entry that dispatches response format. | Không làm nguồn type; chỉ export parser function và dùng types thuần. | 3–4 |
| `processing/parsers/response/formats/xml-format.parser.ts` | Orchestrate XML response stages. | Không giữ mọi stage/debug/business rule trong một function dài; reuse question parser. | 4 |
| `processing/parsers/response/formats/json-format.parser.ts` | Parse JSON response format. | Validate shape; không cast `as any` cho untrusted payload. | 4 |
| `processing/parsers/syntax/closing-tag-finder.ts` | Pure scanner/find closing tag boundary. | Không phụ thuộc XML parser caller. | 4 |
| `processing/parsers/tool-calls/tool-action.factory.ts` | Build normalized ToolAction from parsed call data. | Không gọi registry. | 4 |
| `processing/normalizers/claude-sandbox-tool.normalizer.ts` | Normalize provider-specific Claude sandbox tool naming/payload. | Không phụ thuộc renderer. | 4 |
| `processing/transformers/deepseek-dsml.transformer.ts` | Transform DeepSeek DSML content/tool tags to canonical response shape. | Không cập nhật UI/store. | 4 |
| `processing/validators/response.validator.ts` | Validate parsed response structure and report typed validation errors. | Không normalize silently hoặc drop invalid data không có policy. | 4 |
| `types/question.types.ts` | Canonical `QuestionType`, `Question`, `QuestionAnswer` contracts. | Không phụ thuộc question parser/component. | 3 |
| `types/response.types.ts` | Canonical `ToolAction`, `ContentBlock`, `ParsedResponse` and response unions. | Không phụ thuộc parser implementation. | 3 |
| `types/streaming.types.ts` | Typed `StreamConfig`, metadata, usage and callback contracts khi chưa có host canonical types. | Không chứa StreamingService runtime. | 3 |
| `types/attachment.types.ts` | Typed/discriminated `AttachedContextItem` cho file/terminal/snippet/external context khi chưa có shared type tương đương. | Không duplicate UploadedFile contract. | 3 |
| `types/conversation.types.ts` | `SaveConversationOptions`, `ConversationSnapshot`, cache metadata contracts nếu được nhiều service/hook dùng. | Không import storage implementation. | 3 |
| `types/executor.types.ts` | Tool executor interface, capability ports/context và typed execution result. | Không dùng `typeof extensionService`/`typeof messageDispatcher`; không dùng `any`. | 3 |
| `types/message.types.ts` | Message, role, message metadata và message-level contracts. | Import Question/Response types từ type files thuần; không import parser barrel. | 3 |
| `types/renderer.types.ts` | Props contracts cho tool renderers and message renderer. | Dùng type-only import; không import React component hoặc parser barrel để lấy type. | 3 |
| `types/tag.types.ts` | Derived ToolType/UI tag type aliases. | Không alias mọi thứ thành `string`. | 3 |
| `types/chat.types.ts` | ChatSession, conversation selection và overrides. | Không dùng `any`/host implementation. | 3 |
| `types/chat-body.types.ts` | ChatBody/MessageBox props types. | Tất cả props được component dùng phải khai báo đầy đủ; không đọc qua `props as any`. | 3 |
| `types/tool.types.ts` | Tool definition metadata/argument/result types shared across tools. | Tách pure contracts khỏi runtime registry. | 3 |
| `types/tool-execution.types.ts` | Execution states, permission decision, pending resolver/result lifecycle. | Không import hook/store. | 3 |
| `types/tool_outputs.types.ts` | Canonical typed map for tool outputs. | Không `Record<string, any>`. | 3 |
| `types/agents.types.ts` | Agent identity/type/status contracts. | Không giữ UI color if color tokens belong to component presentation; separate metadata from styling if necessary. | 3 |
| `types/workspace.types.ts` | Workspace/project/session reference contracts used by Chat. | Không thay thế owner feature's complete domain model. | 3 |
| `types/zen_module.types.ts` | Public host module integration types required by current host contract. | Chỉ giữ nếu còn consumer; verify whether name `zen` is product/module contract or legacy naming before rename. | 0–3 |

### 3.6. File-by-file responsibility catalog — tools, prompts, MCP, stores và utilities

| Khu vực/file group | Trách nhiệm | Boundary/decision | Phase |
|---|---|---|---|
| `tools/tool-ids.ts` | `TOOL_IDS`, `UI_TAG_IDS`, `FILE_MUTATION_TOOL_IDS` literal constants và derived unions. | Module lá: không import registry, parser, component hoặc service. | 3 |
| `tools/tool-tag.registry.ts` | UI tag metadata/renderer routing metadata nếu độc lập với tool definitions. | Không import `tool.registry.ts`; không tạo nếu registry hiện tại có thể sở hữu trực tiếp mà không tạo cycle. | 3 |
| `tools/tool.registry.ts` | Central composition/lookup của ToolDefinition: ID, parser, lazy executor, lazy renderer, capabilities/labels. | Không là nơi parser lấy literal IDs; registry không chứa business logic executor. | 3 |
| `tools/tool-logic.ts` | Lazy-load tool-specific logic theo tool names được yêu cầu. | Không preload tất cả modules khi hook render/module import; cleanup Promise cache. | 4 |
| `tools/tool-docs.ts` | Shared tool documentation/metadata nếu có nhiều consumer. | Tránh duplicate docs với prompt tool references nếu không có distinct output contract. | 7 |
| `tools/index.ts` | Tool public lookup facade (`getToolDefinition`, parser/renderer/executor loaders). | Giữ lazy renderer cache; loại `any` từ wrapper props/executor nếu có thể. | 3–4 |
| `tools/<tool-name>/*` | Mỗi tool giữ parser, executor, renderer, logic và index theo capability thực tế. | Không hợp nhất per-tool modules thành một file chung; chỉ shared helper khi behavior thực sự giống nhau. | 4–7 |
| `tools/shared/agent-card.tsx`, `tool-row.tsx` | Shared tool UI primitives dùng bởi nhiều renderers. | Không giữ business agent actions nếu owner component có thể inject callbacks. | 5 |
| `tools/shared/agent-tool-parser.util.ts` | Pure helper parse agent tool representation dùng chung. | Không import registry runtime. | 4 |
| `tools/question/QuestionBlock.tsx` | Composition UI cho question flow. | Sau refactor chủ yếu compose state hook/question renderer/footer. | 5 |
| `tools/question/useQuestionnaireState.ts` | Draft, answers, validation, progress, reset, submit payload. | Không render UI hoặc tự persist conversation. | 5 |
| `tools/question/QuestionNavigationFooter.tsx` | Previous/Skip/Next/Complete controls. | Presentational; nhận state/actions typed. | 5 |
| `tools/question/SingleChoiceQuestion.tsx` | Single-choice input UI. | Không tự cập nhật global conversation cache. | 5 |
| `tools/question/MultiChoiceQuestion.tsx` | Multi-choice input UI. | Không sở hữu questionnaire navigation. | 5 |
| `tools/question/TextQuestion.tsx` | Text answer UI. | Không xử lý final submission. | 5 |
| `tools/question/ConfirmQuestion.tsx` | Confirm answer UI. | Không chứa cross-question state. | 5 |
| `tools/question/QuestionSummary.tsx` | Render answer summary/review. | Không build send request. | 5 |
| `tools/question/question.renderer.tsx` | Renderer adapter cho question UI tag/tool action. | Không parse raw XML/JSON. | 5 |
| `tools/markdown/*` | Markdown tool renderer and style. | Parse/normalize qua processing parser; sanitize untrusted HTML; không trùng Markdown pipeline ở nơi khác. | 5 |
| `tools/run-command/*` | Run-command parser/executor/renderer/terminal UI and logic. | Terminal process/session lifecycle thuộc injected host capability; renderer không tự execute. | 7 |
| `tools/read-file/*`, `write-to-file/*`, `replace-in-file/*`, `delete-file/*` | File operation parser/executor/renderer/logic and sensitive preview. | File mutation permission/safety phải thống nhất; không duplicate policy ở từng component. | 7 |
| `tools/find-files/*`, `list-files/*`, `grep/*` | Search/browse file tools and renderer. | Pure parse/format separated from host file access. | 7 |
| `tools/create-agent/*`, `delete-agent/*`, `list-agents/*` | Agent lifecycle/list tool modules. | Agent event state owner phải qua workflow contract/store; không dùng module-level global state. | 7 |
| `tools/send-message/*`, `receive-message/*` | Inter-agent message parser/executor/renderer. | Message routing/context typed; no silent no-op ports. | 7 |
| `tools/read-skill/*` | Read skill tool integration with Marketplace contract. | Không làm Chat sở hữu installed-skill repository. | 7 |
| `tools/conversation-title/*` | Conversation-title action parser/executor. | Dùng conversation contract; không ghi state trực tiếp từ parser. | 7 |
| `tools/error/*`, `warning/*` | Tool error/warning renderers and components. | Presentational; nhận sanitized typed output. | 5 |
| `prompts/code/*` | Prompt profile cho Code role: workflow, constraints, identity, logging, tool format/validation/reference, system context và MCP connector. | Giữ các phần phân chia theo trách nhiệm; không gộp thành một prompt string khó review. | 7 |
| `prompts/executor/*` | Prompt profile cho Executor role. | Shared policy dùng prompt shared section khi semantics trùng; không copy-paste drift. | 7 |
| `prompts/orchestrator/*` | Prompt profile cho Orchestrator role. | Orchestration instruction tách khỏi UI/runtime. | 7 |
| `prompts/planner/*` | Prompt profile cho Planner role. | Planner-only messaging/tool constraints không đưa sang role khác. | 7 |
| `prompts/reviewer/*` | Prompt profile cho Reviewer role. | Review policy tách khỏi executor behavior. | 7 |
| `prompts/tester/*` | Prompt profile cho Tester role. | Test instructions không trộn vào Code role. | 7 |
| `prompts/shared/*` | Shared tool docs, tool names, MCP metadata, types và format reminders. | Một nguồn nội dung chuẩn; không tạo thêm `constants` tổng hợp. | 7 |
| `prompts/agent-prompts.ts` | Prompt entry/agent prompt compatibility facade. | Không tự copy nội dung prompt từ role files. | 7 |
| `mcp/mcp-tool-defs.ts` | MCP tool definition/schema presented to MCP provider. | Dùng canonical Tool IDs/definition; validate input. | 7 |
| `mcp/mcp-tool-sets.ts` | Group MCP tool definitions theo capability/scope. | Không duplicate schema definitions. | 7 |
| `mcp/project-id.ts` | Derive/validate MCP project scope identifier. | Pure or injected source; không giữ global conversation state. | 7 |
| `mcp/mcp.types.ts` | `McpToolCallEvent`, parsed payload, connection state and error contracts. | Không khai báo type phụ thuộc EventSource implementation. | 7 |
| `mcp/mcp_bridge.ts` | Public bridge facade/instance coordinator tương thích với consumer hiện tại. | Loại module-global mutable state; lifecycle và reconnect được quản lý rõ. | 7 |
| `stores/workflow.store.ts` | Zustand source of truth cho workflow/agent state thực sự dùng xuyên Chat UI. | Không gọi persistence/host transport bên trong state updater. | 7 |
| `stores/provider_connection.store.ts` | Provider connection snapshot/cache nếu Chat cần read access. | Không trở thành credential store hoặc owner provider account CRUD. | 7 |
| `stores/sensitive_read.store.ts` | In-memory sensitive-read approval/state. | Cleanup theo conversation/request lifecycle; không lưu secret content vượt lifecycle. | 7 |
| `stores/agent-scope.context.ts` | React context cho current agent scope khi cần inject UI subtree. | Không tạo context song song cho cùng scope nếu store đã đủ. | 7 |
| `utils/question-answer.util.ts` | Canonical question answer tag parse/format utilities. | UserMessageBox và XML parser dùng chung; không có duplicate parser. | 4 |
| `utils/question_utils.util.ts` | Pure question draft/shape helpers. | Phân biệt với parser và questionnaire React state. | 5 |
| `utils/renderer_utils.util.ts` | Pure message/tool renderer lookup helpers. | Không import component runtime registry ngược. | 5 |
| `utils/tool_parser.util.ts` | Pure tool parser helpers còn dùng chung. | Không duplicate parser ở từng tool. | 4 |
| `utils/tool_utils.util.ts` | Tool metadata/policy helpers dùng registry public surface. | Nếu import registry, không được bị parser sử dụng; không tạo cycle. | 3 |
| `utils/permission_utils.util.ts` | Permission decision helpers/policy mapping. | Không thay thế dangerous approval UI state. | 4 |
| `utils/diff_utils.util.ts` | Pure diff parse/format helpers. | Không gọi host file APIs. | 7 |
| `utils/grep_formatter.util.ts` | Pure grep output formatting. | Không parse transport events hoặc render JSX. | 7 |
| `utils/chat_header.util.ts` | Pure header display mapping (favicon/model/provider metadata as needed). | Không fetch account stats. | 5 |
| `utils/handoff.util.ts` | Pure handoff payload/metadata helper. | Host send/acknowledgement nằm ở adapter/coordinator. | 7 |
| `utils/html_entities_decoder.util.ts` | Pure HTML entities decoding. | Không sanitize/render HTML. | 4 |

### 3.7. Public API và compatibility rules

1. Giữ `index.ts` default export cho tới khi mọi host consumer được xác định và chuyển đổi có kế hoạch.
2. Giữ `chat.exports.ts` named exports như `FileMutationTool`, prompt mode types, `combinePromptsForMode`, `useWorkspaceData`, `MarkdownBlock` nếu còn consumer. Xác minh từng export bằng workspace search; xóa export không còn dùng sau khi có consumer report.
3. Không đổi `ChatPanel` prop names/semantics trong cùng task với việc tách nội bộ send pipeline. Tách internal implementation trước, giữ facade compatibility.
4. Không export `TOOL_REGISTRY`, parser internals, executor implementation hoặc store nội bộ qua public barrel trừ khi consumer bên ngoài thực sự cần.
5. Internal imports dùng `@/features/chat/...` nhất quán hoặc relative imports theo quy ước module; không trộn cách viết tùy hứng trong cùng một vertical slice.
6. Mọi import tới `@/features/chat_backup/...` là lỗi kiến trúc và phải bị chặn bằng repository search/lint rule nếu có thể.

### 3.8. Folder responsibilities và quy tắc tạo folder

| Folder | Được phép chứa | Không được chứa |
|---|---|---|
| `components/` | Chat UI components, dialogs, message list/render composition. | SSE transport, persistence, prompt building. |
| `hooks/` | React hooks cho UI/session/lifecycle. | Pure parser lớn, host adapter implementation dùng ngoài React, prompt text. |
| `services/` | Chat workflow coordination, request/persistence/stream services. | React components, CSS, tool renderers. |
| `processing/` | Pure parser/normalizer/transformer/validator/layout builders. | React, Zustand, window storage, extension service. |
| `tools/` | Tool ID/registry và per-tool parser/executor/renderer/logic/UI. | Tool lifecycle global không cleanup, dependency vòng parser→registry. |
| `prompts/` | Agent role prompt files và shared prompt sections. | UI state, provider API calls, React. |
| `mcp/` | MCP contracts, definitions, bridge/transport lifecycle. | Conversation UI state hoặc global singleton không owner. |
| `stores/` | Chat-owned client state. | Persistence/transport implementation và side effects trong updater. |
| `types/` | Canonical Chat contracts/types. | Runtime imports, parser barrels, React components. |
| `constants/` | Literal Chat domain constants không phụ thuộc registry. | Tool definitions/registry lookup hoặc dynamic metadata. |
| `utils/` | Pure helpers, formatting, mapping. | Catch-all service/hook hoặc side-effect workflow. |
| `executors/` | Compatibility exports/helper nếu consumer cần. | Một bộ executor registration thứ hai tách khỏi `tools/`. |

Không tạo `application/`, `domain/`, `infrastructure/` chỉ để có đủ tên layer. Nếu một responsibility cụ thể phát triển đủ lớn, tạo folder đúng lúc với ít nhất một implementation thực tế và một boundary được mô tả.

---

## 4. Quy chuẩn triển khai theo responsibility

### 4.1. Types và contracts

1. `types/` là dependency layer thấp; không import parser barrel hoặc implementation.
2. Dùng `import type` khi chỉ cần type.
3. Parse dữ liệu external thành `unknown`, sau đó validate/parse sang typed contracts. Không dùng `any` cho untrusted MCP/SSE/host payload.
4. Dùng discriminated unions cho question, tool action, stream events và attachment variants nếu branches có semantics khác nhau.
5. Type có một owner; host `Model`, `Account`, `UploadedFile`, `ChatSession` canonical được import từ owner hiện có, không clone vào Chat.
6. Type union của tool/tag derive từ `as const` literal IDs; không tự maintain một danh sách `string` thứ hai.
7. Type exported qua `chat.exports.ts` chỉ khi consumer ngoài module cần; các contract nội bộ giữ internal.

### 4.2. React components

1. Component nhận props rõ ràng, render theo props/state; không đọc `props as any`.
2. Component không gọi persistence, storage, network hoặc extension host trực tiếp.
3. `React.memo` mặc định dùng shallow comparison; custom comparator chỉ khi có profiler evidence và regression tests cho mọi prop ảnh hưởng UI.
4. Không tính nhiều `find`/`findIndex` trên full message list trong JSX map. Layout builder tạo index map một lần.
5. Side effect được đặt trong event handler/effect; không mutate refs/DOM/state trong render phase.
6. Component lớn được tách theo interaction/render responsibility, không cắt thành nhiều wrapper chỉ để giảm LOC.
7. Dialog/drawer component không tự sở hữu cùng một host preview request mà hook ngoài đã thực hiện.

### 4.3. Hooks

1. Hook gắn React lifecycle, state subscription và cancellation; business/pure logic dài chuyển sang service/helper.
2. Setter updater phải pure; không gọi storage, `saveConversation`, `sendMessage`, `setTimeout`, UUID side effects hoặc store mutation bên trong updater.
3. Hook phải cleanup timers, listeners, EventSource, observers và AbortControllers khi dependency đổi/unmount.
4. Async response phải được guard bằng `conversationId`, request ID hoặc generation token.
5. Hook trả API theo business intent (`sendMessage`, `stopGeneration`, `approveCommand`) thay vì expose mutable implementation state không cần thiết.
6. Hook có cùng tên phải được định danh theo ownership, không dựa tên chung `useMessageHandlers`.

### 4.4. Services và host boundary

1. Service không import React hooks/components.
2. Mọi external side effect đi qua explicit port/adapter contract: storage, extension message, network/stream, file upload, terminal/MCP.
3. Conversation persistence nhận options object thay vì positional args dài.
4. `deleteConversation()` chỉ trả boolean khi thật sự có acknowledgement; nếu host API chỉ enqueue message thì trả `void`/operation result phù hợp, không giả success.
5. Không swallow exception rỗng; map/log với context và preserve failure semantics.
6. Không hardcode timeout để đồng bộ host operation; sử dụng Promise/ack event/request ID.

### 4.5. Processing pipeline

1. Parse pipeline theo thứ tự: provider-specific normalize → format parse → schema validate → canonical ParsedResponse.
2. Parser là pure function, deterministic và dễ test với fixture.
3. XML/JSON parser không import UI renderer hoặc registry runtime.
4. Question answer parse/format có một canonical implementation được tái sử dụng.
5. Parser giữ error/reporting context; invalid input không được im lặng biến thành success/empty content nếu behavior không yêu cầu.
6. SSE framing thuộc streaming service, không nhập chung với XML/JSON response parsing.
7. `ChatMessageLayout` là render model, không phải domain Message và không được persist.

### 4.6. Tool plugin model

1. Một tool có thể có parser, executor, renderer, logic và `index.ts`; không bắt buộc phải có đủ cả năm nếu capability không dùng.
2. `tool-ids.ts` là leaf module; registry/parser/permission helper derive từ đây.
3. `tool.registry.ts` chỉ compose tool definition và lazy loaders.
4. Parser tạo normalized `ToolAction`; executor nhận `ToolAction` typed và capability-specific context.
5. Executor trả `ToolExecutionResult` nhất quán; không thao tác trực tiếp với component state.
6. Renderer là lazy/presentational; không trigger execution.
7. Permission policy, dangerous approval, review state và result buffering có ownership riêng; coordinator gọi chúng theo workflow.
8. Code splitting phải load tool logic theo nhu cầu; không preload toàn bộ tool modules khi hook render.

### 4.7. Prompts

1. Mỗi role folder sở hữu identity/workflow/constraints/tool validation/reference phù hợp role đó.
2. Common tool names/docs/format reminders chỉ có một canonical shared definition khi semantics giống hệt.
3. Không gom prompt thành một giant string hoặc một `constants.ts` tổng hợp.
4. `PromptBuilder` tạo output từ typed `SystemInfo`/context; không có `any`, unused parameter hoặc dead reminder variable.
5. Prompt changes cần snapshot/contract tests hoặc explicit reviewed diff vì chúng thay đổi model behavior.
6. Không thay wording/priority/rules của prompt chỉ để “refactor formatting”; đây là behavioral change cần task riêng.

---

## 5. Conversation, streaming, cache và host integration

### 5.1. Streaming contract

- `StreamingService` nhận typed config và abort capability rõ ràng.
- Một parser SSE line handler dùng chung cho normal chunk và remaining buffer cuối stream.
- Gọi `TextDecoder.decode()` với flush cuối stream khi cần.
- Xử lý `onMetadata`, `onUsage`, `onFirstContent`, `onContinuing`, error event và `[DONE]` theo một semantics nhất quán.
- `onContent`/completion callback chỉ được gọi sau khi dữ liệu cuối đã được append vào message.
- Timeout đầu stream, abort user action, conversation switch và component unmount đều dẫn đến cleanup đúng.
- Retry policy không retry request đã user-cancel hoặc response không retryable.

### 5.2. Conversation state và persistence

- `conversationId` là boundary cho cache, tool states, draft, pending requests và action events.
- Switching conversation phải invalidate request/restore cũ trước khi commit state mới.
- Cache entry sở hữu toàn bộ conversation-scoped auxiliary state cần cùng lifecycle, gồm question answers nếu vẫn nằm trong cache.
- Delete/clear/LRU eviction phải cleanup tất cả map/index phụ thuộc.
- Không dùng signatures thiếu thông tin (length/last message content length) làm identity của toàn bộ conversation.
- Persistence snapshot được tạo sau state transition theo cơ chế explicit, không chạy side effect trong React updater.
- Save payload dùng `SaveConversationOptions` object và typed `ConversationSnapshot`.

### 5.3. Edit, regenerate và revert semantics

- Edit phải gửi chính xác `newContent` người dùng vừa nhập; regenerate không thay thế contract edit.
- Revert operation phải có completion acknowledgement hoặc event request ID.
- Retry/regenerate chỉ chạy sau khi revert success nếu workflow yêu cầu revert trước.
- Không dựa trên `setTimeout(100)` để đoán host đã hoàn tất.
- Preview listener và timeout cleanup khi user cancel, conversation switch hoặc unmount.

### 5.4. Host integration

- `extensionService`, `window.storage`, EventSource và host event schema là external boundary.
- Dùng typed message payloads; raw JSON parse phải validate.
- Không tạo no-op setter/dispatcher trong executor context để giả capability có sẵn.
- `deleteConversation`, save sync và tool execution chỉ hiển thị thành công khi host protocol cho biết outcome tương ứng.
- Khi host API hiện tại không cung cấp acknowledgement, document rõ best-effort semantics; không tạo boolean success giả.
- Host contract đang được dùng phải được xác minh tại repository thật trước khi đổi.

### 5.5. MCP lifecycle

- Bridge có instance owner rõ, thường gắn với Chat/session lifecycle.
- EventSource hoặc transport được inject hoặc tạo tại constructor/factory và được close khi disconnect/unmount/scope change.
- Mỗi call event được parse/validate thành `McpToolCallEvent` trước khi lookup/execute.
- `projectId`, conversation scope và tool allowlist được resolve từ trusted session context, không nhận raw context giả từ event.
- Pending call/result mapping có timeout/cancel/cleanup rõ.
- Tách transport và call handler thành file riêng chỉ khi có test/lifecycle độc lập; không tách chỉ vì số dòng.

---

## 6. Phân loại và xử lý source hiện tại

| Source hiện tại | Quyết định | Biện pháp/đích |
|---|---|---|
| `ChatPanel.tsx`, `index.ts`, `chat.exports.ts` | KEEP + STABILIZE | Giữ public boundary; map host consumers trước mọi export/prop rename. |
| `components/ChatHeader.tsx` | REFACTOR + SPLIT | Tách `ChatHeaderStatsRow`; loại dead props/unused `SqButton` sau workspace search. |
| `components/ChatFooter.tsx` | REFACTOR | Sửa `footerPaddingBottom`, `responseRange`, debug counter và no-op `onReviewClick`; giữ composer contract rõ. |
| `components/chatbody/ChatBody.tsx` | SPLIT | Tạo layout builder và `ChatMessageList`; `ChatBody` giữ orchestration/scroll. |
| `components/chatbody/MessageBox.tsx` | REFACTOR | Khai báo đầy đủ `MessageBoxProps`; bỏ casts; bỏ comparator sai. |
| `components/chatbody/UserMessageBox.tsx` | REFACTOR + EXTRACT HOOK | Tạo `useRevertPreview`; sửa edit contract; hợp nhất question answer parser. |
| `components/chatbody/aimessagebox/**` | KEEP + TYPE | Giữ render anatomy; đổi sang canonical response types và bỏ parser runtime imports. |
| `components/revert/**` | KEEP + REFACTOR | UI thuần; preview transport/listener thuộc hook/service. |
| `hooks/llm/useChatLLM.ts` | SPLIT + KEEP FACADE | Tạo `useChatMessageSender`, request builder, message factory, response pipeline; giữ facade. |
| `hooks/handlers/useMessageHandlers.ts` | RENAME | `hooks/handlers/useChatComposerActions.ts`. |
| `hooks/llm/useMessageHandlers.ts` | MOVE + RENAME | `hooks/events/useMessageActionEvents.ts`; không hợp nhất với composer actions. |
| `hooks/tools/useToolExecution.ts` | SPLIT | Tạo buffer/dangerous approval/single-line review hooks; giữ coordinator. |
| `hooks/tools/useToolActions.ts` | REFACTOR | Reset conversation-scoped states khi conversation đổi; type hết `any`. |
| `hooks/conversation/useConversationRestore.ts` | REFACTOR | Request generation/cancel; xóa side effects khỏi updater. |
| `hooks/cache/useConversationCache.ts` | REFACTOR | Revision-based cache sync; bỏ signature không đầy đủ. |
| `services/streaming.service.ts` | REFACTOR | AbortController, single SSE line handler và final buffer flush. |
| `services/conversation.service.ts` | REFACTOR + POSSIBLE SPLIT | Options object; tách storage và host sync chỉ khi adapters có lifecycle độc lập. |
| `services/conversation_cache.service.ts` | REFACTOR | Đồng bộ cleanup cache phụ. |
| `services/prompt_builder.service.ts` | REFACTOR | Fix malformed reminder, unused homeDir, SystemInfo typing. |
| `processing/parsers/response/response.types.ts` | MOVE THEN DELETE OLD PATH | Chuyển type về `types/response.types.ts`; thay tất cả consumers và xóa file cũ. |
| `processing/parsers/response/formats/xml-format.parser.ts` | REFACTOR | Dùng common question parser và stage pipeline; không duplicate parse question. |
| `processing/parsers/content/question.parser.ts` | KEEP AS CANONICAL | Mở rộng/chuẩn hóa làm single question schema parser. |
| `tools/tool.registry.ts` | REFACTOR | Registry composition only; parser không import ngược registry. |
| `constants/chat.constants.ts` | REDUCE | Chỉ giữ Chat-specific constants; remove tool/tag registry dependencies. |
| `types/tag.types.ts` | REFACTOR | Derive unions từ literal IDs. |
| `types/executor.types.ts` | REFACTOR | Pure ports/contracts, không `typeof` implementation. |
| `tools/tool-logic.ts` | REFACTOR | Lazy load per tool; bỏ module-wide preload/resolved pending leak. |
| `mcp/mcp_bridge.ts` | REFACTOR | Instance lifecycle, payload validation, injected ports, no no-op context. |
| `tools/question/QuestionBlock.tsx` | SPLIT | Questionnaire hook/footer; component giữ composition. |
| `tools/*/*` per-tool modules | KEEP + CONTRACT CLEANUP | Giữ parser/executor/renderer separation; sửa cycle/type/permissions và test. |
| `prompts/**` | KEEP + REVIEW | Giữ role ownership; deduplicate exact shared blocks sau semantic comparison. |
| `stores/**` | KEEP + LIFECYCLE REVIEW | Giữ Zustand state owners; không chứa side effects hoặc global stale state. |
| `utils/**` | KEEP + CONSOLIDATE SELECTIVELY | Hợp nhất question answer parsing; các utility khác giữ nếu pure và có consumer. |
| `executors/index.ts` | KEEP COMPATIBILITY | Rà external imports; chuyển wrapper theo typed ExecutorContext. |
| `__mock__/mock-response.txt` | REVIEW / DELETE CANDIDATE | Snapshot file rỗng; nếu mock stream không phải capability cần giữ thì xóa import/mock response branch cùng file. |
| Debug counters/no-op/dead props | DELETE AFTER SEARCH | Xóa từng item sau workspace-wide consumer search. |

### 6.1. Safe move/rename/deletion protocol

1. Trước khi move/rename/delete, search toàn bộ `src/webview-ui/src/` chứ không chỉ trong `features/chat/`.
2. Cập nhật mọi import, barrel export, dynamic import string, test, CSS import và host consumer trong cùng task.
3. Với public exports/props, ưu tiên compatibility wrapper/facade trong một phase; không rename consumer API đồng thời với internal decomposition nếu có thể tránh.
4. Sau mechanical rename, chạy case-sensitive import check (Linux) để phát hiện đường dẫn sai casing.
5. Xóa dead code chỉ khi không có call-site, event name consumer, string-based registry reference hoặc dynamic import reference.
6. Không xóa bất kỳ file nào khỏi `chat_backup/` theo PLAN này.
7. Không xóa fixture/mock branch trước khi xác nhận không còn dev/test scenario cần thiết.
8. Sau mỗi batch, chạy formatter, TypeScript check, lint và targeted tests theo toolchain thật của repository.

---

## 7. SOLID và Clean Code rules

### S — Single Responsibility Principle

- Mỗi hook/service/component có một lý do thay đổi chính.
- `useChatLLM` không vừa build request, stream, parse, persist, quản lý tool state và xử lý conversation selection.
- `useToolExecution` không vừa execute, quyết định permission, buffer results, review và quản lý dangerous approval.
- `ChatBody` không vừa compute layout, scan toàn message list và render từng message.
- `UserMessageBox` không đồng thời sở hữu message display, edit workflow, host preview transport và drawer lifecycle.
- `ConversationService` không vừa storage I/O, host sync, cache merge và ProviderStore query trong cùng một method.
- Không tách file chỉ theo LOC; phải có responsibility/contract độc lập.

### O — Open/Closed Principle

- Có thể thêm tool bằng cách thêm tool IDs/definition và per-tool modules, không sửa parser core để thêm một nhánh hardcoded cho từng tool.
- Thêm response format/provider normalizer bằng pipeline adapter/registry phù hợp; không sửa toàn bộ message UI.
- Thêm prompt role bằng một role folder tuân theo contract; shared policy chỉ thay đổi tại shared owner.
- Mọi extension point phải có type contract; không dùng runtime string/`any` làm cơ chế mở rộng duy nhất.

### L — Liskov Substitution Principle

- Mọi tool executor phải tuân cùng `ToolExecutor` semantics: input, cancellation, result/error shape và side-effect contract.
- Mock stream và real stream (nếu còn) phải tuân cùng callback ordering/completion semantics; không trả success giả khác behavior thật.
- Mock tool result và host result phải phân biệt rõ simulated state với real execution outcome.
- Nếu tool không hỗ trợ một capability, contract phải biểu đạt unsupported/optional capability rõ ràng; không truyền no-op function.

### I — Interface Segregation Principle

- `ExecutorContext` chỉ chứa capability executor cần; chia context theo capability (terminal, agent messaging, file mutation, output reporting) khi có consumer thực tế.
- Streaming, persistence, host messaging và MCP transport có contracts riêng.
- `MessageBoxProps` chỉ chứa props component dùng; không truyền toàn bộ Chat runtime xuống cây component.
- Tool renderers không nhận executor methods; executor không nhận React setters nếu có thể trả result về coordinator.
- Public `chat.exports.ts` chỉ chứa contract cần cho external consumers, không expose internal service bag.

### D — Dependency Inversion Principle

- Processing/type modules không phụ thuộc implementation cụ thể.
- Tool parser import `TOOL_IDS`, không import `TOOL_REGISTRY`.
- Executor nhận `ToolExecutionContext` ports, không import `extensionService`/`messageDispatcher` singleton để suy ra type.
- Conversation service dùng storage/host sync interfaces; implementation được inject ở Chat/host composition boundary.
- MCP bridge phụ thuộc transport/host/executor contracts, không sở hữu module-global concrete objects.
- Chat không import deep implementation của Composer/Marketplace/Shared; chỉ consume public contract.

### Clean Code conventions

- Tên hàm thể hiện hành động và semantics (`sendChatMessage`, `flushToolResults`, `restoreConversation`, `approveDangerousCommand`).
- Boolean names dùng `is`, `has`, `can`, `should`; setter đặt `set...`, handler đặt `handle...` khi đúng là callback.
- `type`/`interface` có ý nghĩa domain; tránh `Data`, `Info`, `Manager`, `Helper` không rõ ownership.
- Không dùng `any` để tắt compiler; external payload là `unknown` cho tới khi validate.
- Không tạo `constants.ts` tổng hợp mới. `chat.constants.ts` chỉ giữ Chat constants; `tool-ids.ts` chứa tool/tag IDs; prompt/tool definitions ở owner tương ứng.
- Hợp nhất logic duplicate trước khi tạo abstraction mới.
- Xóa dead code, no-op callback, debug residue và unused prop sau workspace-wide search.
- Timer/listener/AbortController/EventSource/observer phải có cleanup owner.
- Không thêm comment thừa; chỉ ghi chú constraint hoặc behavior không hiển nhiên.

---

## 8. Testing strategy

### 8.1. Processing/type contract tests

- Question parser: single/multi/text/confirm; legacy tag và schema hiện tại; malformed/partial input.
- XML parser: nested tags, missing closing tag, code fence, markdown segments, thinking, question và tool action.
- JSON parser: valid/invalid/incomplete payload; runtime validation không cast `any`.
- Provider normalizers: Claude sandbox tool và DeepSeek DSML fixtures.
- Tool ID unions và registry: mọi ID có definition phù hợp; parser không import registry.
- Response validator: valid parsed response và từng failure class.
- Chat layout builder: previous/next message, tool grouping, response indices, question-answer linkage; complexity không lặp scan cho từng message.

### 8.2. Streaming tests

- Abort trước chunk đầu thực sự abort fetch/request.
- Timeout dọn timer và listener.
- SSE chunk split giữa JSON boundary.
- Dòng cuối `data:` không có newline được xử lý.
- `TextDecoder` flush cuối stream.
- Usage/metadata/continuing/error event được xử lý giống nhau cho line bình thường và final buffer.
- `[DONE]` chỉ kết thúc một lần; callback completion chạy sau khi final content được cập nhật.
- User cancel/conversation switch/unmount không nhận chunk cũ.

### 8.3. Conversation/cache tests

- Save options mapping giữ nguyên metadata và message content.
- Delete/clear/LRU eviction xóa messages, question answers và mọi index phụ.
- Cache revision cập nhật khi sửa message cũ cùng độ dài.
- Restore response cũ hoàn tất muộn không ghi đè conversation mới.
- Draft/tool action/sensitive read state không rò giữa conversation IDs.
- Persistence không chạy side effect bên trong state updater.

### 8.4. Tool execution tests

- Registry lookup tất cả tool IDs.
- Parser output đúng canonical `ToolAction`.
- Executor nhận đúng capability context và cancellation.
- Permission allow/deny/approval flow.
- Dangerous command proceed/cancel.
- Single-line review accept/reject.
- Result buffering flush một lần, deduplicate theo action/message ID.
- Tool failure không bị biến thành success/no-op.
- Lazy tool logic chỉ load tool được yêu cầu và cleanup failed/resolved pending entries đúng.

### 8.5. UI/widget tests

- ChatPanel mounts với contract hiện tại và public exports không đổi ngoài quyết định được duyệt.
- Header/footer props update không bị stale memo comparator.
- MessageBox rerenders khi parsed content, question answers, collapse state, callbacks hoặc tool outputs đổi.
- Edit gửi đúng nội dung mới.
- Revert preview listener được cleanup khi cancel/unmount/conversation switch.
- Search highlight navigation và clear selection.
- Question flow: draft, previous/next, skip, validation, summary, submit/reset.
- Long conversation layout render ổn định và không trigger repeated full-array scans.

### 8.6. Integration tests

- Composer submit → Chat message → streaming response → final message persistence.
- Stream response có tool action → registry → permission → executor → result buffer → renderer.
- Edit user message → host revert acknowledged → gửi nội dung edited.
- Regenerate/retry → revert complete → request mới.
- Switch conversation trong khi streaming/restore/tool execution đang pending.
- Save/delete conversation và host synchronization acknowledgement/failure.
- MCP connection → validated call event → tool execution → result reply → disconnect cleanup.
- External message event → đúng conversation scope và đúng lifecycle.

**Test gate:** không chấp nhận chỉ test happy path; mọi P0 phải có test tái hiện trước khi merge fix.

---

## 9. Migration PLAN — các phase thực hiện

> **Nguyên tắc triển khai:** làm trên `src/webview-ui/src/features/chat/`; đọc backup bất cứ lúc nào nhưng không sửa backup. Đầu mỗi phase phải xác minh working tree hiện tại, không dựa máy móc vào line numbers của ZIP.

### Phase 0 — Source verification, backup boundary & dependency inventory

**Mục tiêu:** xác minh `chat_backup` là reference và `chat` là target; lập consumer/dependency map trước khi thay đổi.

Tasks:

1. Xác minh hai folder tồn tại đúng path:
   - `src/webview-ui/src/features/chat_backup/` — reference-only.
   - `src/webview-ui/src/features/chat/` — active target.
2. Đối chiếu source snapshot `chat(4).zip` với `chat_backup/` và working tree; tạo diff file-level để phát hiện source mới/cũ khác nhau.
3. Kiểm tra entry points `ChatPanel.tsx`, `index.ts`, `chat.exports.ts`, `executors/index.ts`, `tools/index.ts` và consumer ngoài module.
4. Search toàn workspace mọi imports tới `@/features/chat`, mọi external consumers của exports, dynamic imports, event names, tool IDs và host message types.
5. Xác minh `window.storage`, `extensionService`, EventSource, host acknowledgement, global declarations, provider/model types và Composer public API.
6. Xác minh package manager scripts cho type-check, lint, test, build; ghi baseline hiện tại, không tự sửa warning không liên quan.
7. Kiểm tra toàn bộ `chat_backup/` không bị import runtime; thêm search gate để ngăn code mới trỏ sang backup.
8. Phân loại từng file trong backup thành `KEEP`, `REFACTOR`, `MOVE`, `RENAME`, `MERGE`, `DELETE CANDIDATE`, `REVIEW`; không xóa backup.
9. Xác minh source of truth cho Model, Account, UploadedFile, ChatSession, ExtensionMessage và Tool IDs trước khi tạo type mới.
10. Ghi nhận hiện trạng test coverage và các P0 reproducible scenarios.

**Acceptance criteria:** hai folder được phân vai rõ; có consumer/import map; có baseline commands; mọi external host contract đã được tìm; chưa có file backup nào bị sửa; chưa xóa source chưa phân loại.

### Phase 1 — Target foundation & public compatibility

**Mục tiêu:** chuẩn hóa module target để có thể refactor từng vertical slice mà không làm host app mất entry point.

Tasks:

1. Xác minh `chat/` là code được route/build sử dụng; không để `chat_backup/` lọt vào bundler alias.
2. Giữ `ChatPanel.tsx`, `index.ts`, `chat.exports.ts` làm compatibility boundary.
3. Chuẩn hóa exports/props contracts và tạo danh sách external consumers.
4. Đặt dependency rules cho `types`, `processing`, `services`, `hooks`, `components`, `tools`, `prompts`, `mcp`, `stores`.
5. Thiết lập import-cycle check/lint rule nếu toolchain hiện tại hỗ trợ; nếu chưa, thêm script/check phù hợp dự án thay vì cài package không cần thiết.
6. Tạo test harness/fixture location theo convention webview-ui thật; không tự giả định Vitest/Jest trước khi xem package config.
7. Thiết lập baseline format, TypeScript, lint, test và build không tệ hơn trước khi refactor behavior.

**Acceptance criteria:** Chat compile/build bằng target folder; không có runtime import từ backup; external API chưa bị phá; quality commands được xác định và có baseline.

### Phase 2 — P0 correctness: streaming, state, cache và conversation lifecycle

**Mục tiêu:** loại rủi ro dữ liệu cũ/mất dữ liệu trước mọi decomposition lớn.

Tasks:

1. Sửa `StreamingService` timeout bằng AbortController/abort callback thực sự.
2. Dùng một SSE line processor cho chunk và final buffer; flush decoder/buffer trước completion callback.
3. Loại custom memo comparators sai tại ChatBody, MessageBox và ChatPanel; chỉ thêm lại khi có profiler + tests.
4. Chuyển side effects ra khỏi React state updater ở useChatLLM và message handlers.
5. Sửa edit contract để chuyển exact `newContent`; không fallback sang regenerate.
6. Reset/cancel tool action state theo conversation ID.
7. Thêm request generation/cancel guard cho conversation restore.
8. Sửa memo dependencies của useChatSession; bỏ memo không có hiệu quả/identity rõ.
9. Thay cache signature không đầy đủ bằng revision/version hoặc explicit cache update.
10. Cleanup questionAnswersStore đồng bộ với delete/clear/LRU eviction.
11. Thay `setTimeout(100)` revert sequencing bằng acknowledgement/event contract; nếu host contract chưa hỗ trợ, định nghĩa limitation và chờ event completion có request ID.
12. Thêm regression tests cho mọi P0 item trước khi merge từng fix.

**Acceptance criteria:** P0 test cases pass; không có request cũ ghi đè conversation mới; final SSE data không bị mất; edit dùng đúng content; cache và tool state không rò conversation; không còn side effects trong state updater liên quan Chat message lifecycle.

### Phase 3 — Break dependency cycles & establish typed contracts

**Mục tiêu:** tạo type graph một chiều và bỏ dependency vào parser/host implementation.

Tasks:

1. Tạo `tools/tool-ids.ts` với literal `TOOL_IDS`, `UI_TAG_IDS`, `FILE_MUTATION_TOOL_IDS`; derive union types.
2. Giảm `constants/chat.constants.ts` về Chat-only constants; chuyển tag metadata/tool registry lookup khỏi file này.
3. Tạo `tools/tool-tag.registry.ts` chỉ khi tag catalog độc lập có consumer; đảm bảo không import tool registry.
4. Move response types sang `types/response.types.ts`; tạo `types/question.types.ts`.
5. Refactor `types/message.types.ts`, `renderer.types.ts` và parser imports để type graph không đi qua `response.parser` implementation.
6. Xóa `processing/parsers/response/response.types.ts` chỉ sau khi không còn import.
7. Refactor `types/executor.types.ts` để define ports/contracts thay vì `typeof extensionService`/dispatcher.
8. Type `ToolAction`, `QuestionAnswer`, `ToolOutputs`, `ParsedMessage`, `StreamMetadata`, `TokenUsage` và MCP event payload.
9. Xác minh host canonical Model/Account/UploadedFile types; tạo streaming/attachment/conversation types mới chỉ khi không có owner bên ngoài.
10. Sửa `FileMutationTool` thành `FileMutationToolName` derive đúng danh sách file mutation.
11. Chuyển/đổi tên hai `useMessageHandlers` theo responsibility; cập nhật mọi call sites.
12. Kiểm tra import graph và cycle sau mỗi nhóm thay đổi.

**Acceptance criteria:** không có cycle registry↔parser hoặc types↔parser; type modules không import runtime implementation; các tool/tag names được type-safe; không còn `any` tại các contracts đã migrate; host consumers vẫn compile.

### Phase 4 — Decompose message send, tool execution và response processing

**Mục tiêu:** tách orchestration theo data boundary mà không thay đổi behavior model/tool.

Tasks:

1. Tạo `services/chat-request.builder.ts` để serialize request, provider options và attachment context.
2. Tạo `services/chat-message.factory.ts` để tạo message objects với ID/time/role/meta contract nhất quán.
3. Tạo `processing/chat-response.pipeline.ts` điều phối normalize → parse → validate.
4. Tạo `hooks/llm/useChatMessageSender.ts`; di chuyển send lifecycle từ `useChatLLM` theo từng nhánh (new send, edit, regenerate, retry).
5. Giữ `useChatLLM` làm session facade/ref owner và nối sender hook; không tạo pipeline gửi thứ hai trong `useChatSendMessage` nếu hook này có thể wrap cùng contract.
6. Refactor XML parser dùng `question.parser.ts` chung; tách stage chỉ khi stage có input/output contract riêng và unit test có giá trị.
7. Tách `useToolResultBuffer`, `useDangerousCommandApproval`, `useSingleLineReview` khỏi `useToolExecution`.
8. Tạo một pure `buildToolResultMessage()` và một `flushToolResults()` duy nhất.
9. Refactor `tool-logic.ts` để load code theo tools thật sự render/execute; bỏ eager preload mọi tool.
10. Giữ per-tool parser/executor/renderer pattern và chỉ migrate từng tool slice.
11. Fix PromptBuilder dead/incomplete logic và typed `SystemInfo` mà không thay đổi prompt semantics không liên quan.

**Acceptance criteria:** send pipeline có các stage test riêng; useChatLLM không còn giant send function; useToolExecution không còn duplicate flush paths; tool logic chỉ load theo nhu cầu; XML/JSON output semantics giữ nguyên theo fixture tests.

### Phase 5 — Decompose message UI, question flow và DOM interactions

**Mục tiêu:** làm UI composition mỏng hơn, giảm repeated render work và gom lifecycle vào hook đúng chỗ.

Tasks:

1. Tạo `processing/chat-message-layout.util.ts` với index maps/relationship data cần cho render.
2. Tạo `components/chatbody/ChatMessageList.tsx`; `ChatBody` chỉ orchestration scroll/callback/state.
3. Tạo `components/ChatHeaderStatsRow.tsx`; di chuyển StatsRow UI và typed props từ ChatHeader.
4. Tách `useRevertPreview.ts`; dùng một request/timeout/listener lifecycle chung cho Edit/Revert flows.
5. Sửa `UserMessageBox` không gọi duplicate preview request trong cùng flow; gom active dialog state thành variant nếu behavior khớp.
6. Hợp nhất `parseQuestionAnswerFromContent` với `utils/question-answer.util.ts` thành một parser/formatter canonical.
7. Tạo `tools/question/useQuestionnaireState.ts` và `QuestionNavigationFooter.tsx`.
8. Refactor QuestionBlock thành composition của question input components, state hook và footer.
9. Xóa unreachable `isCurrentAnswered` branch sau test.
10. Tạo `hooks/ui/useDomTextSearch.ts` nếu search behavior cần quản lý DOM selection/highlight/cleanup độc lập.
11. Bỏ dead props, no-op callbacks, debug refs/counters và memo comparator không chính xác sau workspace search.
12. Kiểm tra accessibility, stable keys, scroll behavior và render performance trên hội thoại dài.

**Acceptance criteria:** ChatBody không còn repeated full-array lookups trong render loop; QuestionBlock chỉ compose UI/state; edit/revert lifecycle test được và cleanup đúng; message components rerender khi props thật sự thay đổi.

### Phase 6 — Conversation persistence, host adapters và storage boundary

**Mục tiêu:** phân chia responsibility giữa conversation storage, host synchronization và Chat orchestration.

Tasks:

1. Đổi `saveConversation()` sang `SaveConversationOptions` object; type hóa metadata, tool outputs và review actions.
2. Xác minh `window.storage` là host-provided storage contract hay local adapter; không tạo adapter trùng với `shared/platform`.
3. Tách storage adapter khỏi host sync adapter nếu hai responsibility có lifecycle/test độc lập.
4. Inject các adapter vào ConversationService; không đọc global storage/ProviderConnectionStore từ domain-neutral logic.
5. Sửa `deleteConversation` return semantics theo host acknowledgement thực tế.
6. Chuẩn hóa error mapping/logging; không swallow parse errors hoặc giả success.
7. Đảm bảo cache invalidation/persistence snapshots gắn đúng conversation revision.
8. Giữ external `chat.exports.ts` surface ổn định khi chuyển implementation.

**Acceptance criteria:** ConversationService không còn 13 positional args; storage và host sync được test riêng; delete/save semantics không trả success giả; cache/persistence không ghi snapshot cũ.

### Phase 7 — MCP, workflow và per-tool lifecycle

**Mục tiêu:** đảm bảo runtime integrations có owner/lifecycle rõ, payload typed và không có global hidden state.

Tasks:

1. Refactor `mcp_bridge.ts` thành bridge instance/factory với injected transport, executor lookup và host ports.
2. Tạo `McpToolCallEvent`/guard; validate JSON payload trước khi execute.
3. Xác định owner của EventSource, reconnect, heartbeat, project scope và disconnect cleanup.
4. Loại no-op `setToolOutputs`/fake context; chỉ expose capability executor thật sự được cấp.
5. Audit `workflow.store`, `provider_connection.store`, `sensitive_read.store` và `agent-scope.context` về cleanup, stale state và ownership.
6. Kiểm tra từng tool parser/executor/renderer/logic có đúng contract; không tạo file thừa nếu tool không cần layer đó.
7. Xác minh Marketplace/Composer/Shared dependencies chỉ dùng public contract.
8. Xóa duplicated tool docs/schema chỉ khi nội dung có cùng semantics và tests xác nhận.

**Acceptance criteria:** MCP event payload validated; bridge cleanup đúng; không module-global mutable connection state không có owner; executor context không có no-op; tool plugin contracts nhất quán.

### Phase 8 — Cleanup, compatibility validation & quality gate

**Mục tiêu:** loại bỏ dead code, chốt public API và đảm bảo module target không phụ thuộc backup.

Tasks:

1. Workspace-wide search cho import `chat_backup`, old hook names, moved type path và obsolete exports.
2. Xóa dead `SqButton`, no-op callbacks, debug counters, unused props/refs và mock fixture không còn use case.
3. Xóa `processing/parsers/response/response.types.ts` sau khi toàn bộ import đã chuyển.
4. Xác minh `ChatPanel` props, `index.ts`, `chat.exports.ts`, `executors/index.ts` và `tools/index.ts` vẫn thỏa host consumer contracts.
5. Audit tất cả `any`, unsafe casts, `Record<string, any>`, `as any`, TODO/no-op và ignored errors; xử lý theo boundary, không ép type giả.
6. Chạy import-cycle check, type-check, lint, unit/integration tests và production build theo scripts repository thật.
7. So sánh behavior của target với `chat_backup` trên các flows quan trọng; backup chỉ làm reference, không phải runtime fallback.
8. Chạy manual smoke test trên webview, kiểm tra console, network/host messages và cleanup khi đóng/mở panel.
9. Ghi lại các behavior thay đổi có chủ đích so với backup; không silently drift prompt/tool protocol.

**Acceptance criteria:** không có import runtime từ `chat_backup`; không còn import path cũ; public host API compile; P0 regressions pass; lint/type-check/test/build đạt baseline đã chốt; không còn dead folder/file mới tạo không có consumer.

---

## 10. Thứ tự ưu tiên và cách chia task

### 10.1. Thứ tự ưu tiên

| Ưu tiên | Nhóm | Lý do |
|---|---|---|
| P0 | Phase 0 source/consumer inventory | Tránh sửa sai target, phá public exports hoặc bỏ sót host contract. |
| P0 | Phase 2 correctness | Có nguy cơ mất content, stale conversation, edit sai nội dung, cache leak và request không abort. |
| P0 | Phase 3 dependency/type cycles | Registry/type cycles làm cấu trúc khó mở rộng và tăng rủi ro module initialization. |
| P1 | Phase 4 send/tool/parser decomposition | Tách các điểm SRP lớn nhất và chuẩn hóa orchestration. |
| P1 | Phase 5 UI decomposition | Giảm complexity và repeated rendering work sau khi behavior đã ổn định. |
| P1 | Phase 6 persistence/host boundary | Tăng testability và ngăn success semantics giả. |
| P2 | Phase 7 MCP/workflow/per-tool cleanup | Cô lập transport và lifecycle sau khi contracts lõi ổn định. |
| P2 | Phase 8 cleanup/final quality gate | Chỉ dọn dead code và chốt compatibility khi migration chính đã xong. |

### 10.2. Quy tắc mỗi task/commit

- Một task nên có phạm vi nhỏ; mục tiêu khoảng 3–5 file thay đổi khi có thể. Mechanical rename hoặc migration một vertical slice có thể nhiều hơn nhưng phải có import inventory.
- Mỗi task ghi rõ source path trong `chat_backup/`, target path trong `chat/`, file mới/xóa/đổi tên, contract thay đổi, consumer ảnh hưởng và tests.
- Không vừa đổi ToolAction/Message contract vừa refactor UI diện rộng trong cùng task nếu có thể chia nhỏ.
- Fix correctness phải có test tái hiện trước hoặc cùng commit.
- Không copy nguyên toàn bộ backup vào target rồi refactor sau; migrate theo phase/vertical slice.
- Không xóa file từ backup để giảm duplicate code; backup vẫn là reference.
- Sau rename/move phải kiểm tra dynamic import strings, barrel exports, `React.lazy`, CSS imports và host entry points.
- Không cài package mới chỉ để giải quyết một vấn đề nhỏ nếu repo đã có tool tương đương.
- Không thêm comment không cần thiết trong source code.
- Sau mỗi batch chạy formatter, type-check/lint/test command phù hợp với repo.

### 10.3. Definition of Done

- `src/webview-ui/src/features/chat/` là implementation Chat duy nhất được runtime import/build.
- `src/webview-ui/src/features/chat_backup/` vẫn tồn tại và không bị chỉnh sửa/xóa bởi PLAN này.
- Không có import runtime tới `chat_backup`.
- `index.ts`, `chat.exports.ts`, `ChatPanel.tsx` và external consumer contracts được xác minh.
- Không còn registry↔parser cycle.
- Không còn types↔parser implementation cycle.
- Types tại các contracts đã migrate không phụ thuộc React/service/host implementation.
- Streaming final buffer, abort và callback ordering có tests.
- Không có side effect trong state updater liên quan message/conversation workflows.
- Edit gửi chính xác nội dung đã sửa; revert flow chờ acknowledgement/event thay vì fixed timeout.
- Conversation switch không bị response cũ ghi đè; cache/delete/eviction cleanup toàn bộ auxiliary state.
- Tool buffer flush đúng một lần; tool states scope theo conversation ID.
- `useChatLLM`, `useToolExecution`, `ChatBody`, `QuestionBlock`, `UserMessageBox` có ranh giới responsibility rõ.
- `ExecutorContext` không import concrete host implementation và không có no-op capability giả.
- MCP payload được validate và bridge có cleanup lifecycle.
- Không còn `any`/unsafe casts tại public contracts đã migrate; mọi trường hợp còn lại có lý do cụ thể.
- Dead code chỉ bị xóa sau workspace-wide consumer search.
- Type-check, lint, tests và production build đạt quality baseline đã xác minh tại Phase 0.

---

## 11. Những điều không được làm

1. Không triển khai code mới trong `chat_backup/`.
2. Không import bất kỳ runtime module nào từ `chat_backup/` vào `chat/`.
3. Không xóa hoặc đổi tên folder `chat_backup/` trong PLAN này.
4. Không copy nguyên toàn bộ backup đè lên target; phải migrate theo vertical slice và giữ public API compatibility.
5. Không sửa prompt semantics hoặc tool protocol chỉ vì muốn đổi format/structure.
6. Không để parser import `tool.registry.ts` để lấy tool ID.
7. Không để type file import parser barrel hoặc service implementation.
8. Không giữ `AbortSignal.dispatchEvent()` như cơ chế abort.
9. Không gọi completion callback trước khi final SSE buffer được xử lý.
10. Không chạy persistence, timer, send request hoặc store side effect bên trong React state updater.
11. Không fallback từ Edit sang Regenerate khi handler edit không tồn tại.
12. Không dùng `setTimeout(100)` để giả định host đã revert xong.
13. Không giữ cache signature chỉ dựa vào list length/last content length.
14. Không để cache delete/evict bỏ sót question answers hoặc conversation-scoped state.
15. Không giữ custom `React.memo` comparator bỏ sót props quan trọng.
16. Không tách file theo LOC nếu không có responsibility/contract độc lập.
17. Không hợp nhất per-tool parser/executor/renderer thành một giant file.
18. Không preload tất cả tool logic chỉ để version hook hoạt động.
19. Không dùng `any`, `as any`, no-op hoặc empty callback để che thiếu contract.
20. Không tạo `constants.ts` tổng hợp mới; tool IDs, chat constants, prompt definitions và registry thuộc owner riêng.
21. Không tạo folder rỗng hoặc placeholder file.
22. Không duplicate Model/Account/File/Host types đã có canonical owner bên ngoài Chat.
23. Không trả success giả khi host chưa xác nhận action thành công.
24. Không tạo network/MCP protocol hoặc acknowledgement semantics chưa có bằng chứng từ host implementation.
25. Không xóa dependencies, styles, fixtures hoặc event names trước khi search toàn workspace và kiểm tra build/runtime consumers.

---

## 12. Kết quả kiến trúc mong đợi

Sau khi hoàn tất PLAN:

- `chat_backup/` vẫn là bản tham chiếu độc lập, có thể tra cứu bất cứ lúc nào và không ảnh hưởng runtime.
- `chat/` là module Chat active duy nhất, có public entry points ổn định và internal dependency direction rõ.
- Message send pipeline có các stage typed, testable và không bị dồn trong `useChatLLM`.
- Streaming xử lý đúng abort, final SSE buffer, metadata, usage và callback ordering.
- Conversation switching, restore, edit, revert, cache và persistence không dùng stale state hoặc fixed timing assumptions.
- Tool architecture giữ per-tool extensibility nhưng loại bỏ registry/parser cycles, oversized executor context và duplicate flush path.
- XML/JSON/provider parsing có pipeline rõ, canonical Question/Response types và validation.
- Components render UI; hooks quản lý React lifecycle; services phối hợp workflow; processing thuần; MCP/host integration có explicit contracts.
- Prompt role definitions giữ behavior và ownership, shared sections không drift.
- Các type mới chỉ xuất hiện khi không có canonical owner bên ngoài; không có `constants.ts` tổng hợp hoặc abstraction/folder thừa.
- SOLID được thể hiện qua dependency graph, contract tests, state lifecycle và khả năng thay adapter — không chỉ qua tên folder.
- Mỗi phase có thể triển khai/kiểm thử riêng; backup không bị mất và không cần dùng làm runtime fallback.

---

## Appendix A — Audit references

Các vị trí trong bảng audit dùng line numbers của ZIP snapshot, không phải cam kết line numbers của working tree:

- `services/streaming.service.ts`: timeout abort và final SSE buffer — khoảng dòng `145–151`, `251–296`.
- `components/chatbody/ChatBody.tsx`, `MessageBox.tsx`, `ChatPanel.tsx`: memo comparators — khoảng dòng `962–984`, `268–302`, `142–168`.
- `hooks/llm/useChatLLM.ts`, `hooks/handlers/useMessageHandlers.ts`, `hooks/llm/useMessageHandlers.ts`, `hooks/conversation/useConversationRestore.ts`: side effects trong state updater.
- `components/chatbody/UserMessageBox.tsx`: edit fallback và revert preview lifecycle.
- `hooks/messages/useMessageActions.ts`: fixed timeout sau revert.
- `hooks/cache/useConversationCache.ts`, `services/conversation_cache.service.ts`: cache signature và auxiliary cache cleanup.
- `tools/tool.registry.ts`, `constants/chat.constants.ts`, `types/tag.types.ts`: registry/type dependency cycles.
- `types/message.types.ts`, `types/renderer.types.ts`, `processing/parsers/response/response.types.ts`: type dependency cycle.
- `hooks/llm/useChatLLM.ts`, `hooks/tools/useToolExecution.ts`, `components/chatbody/ChatBody.tsx`, `tools/question/QuestionBlock.tsx`, `components/chatbody/UserMessageBox.tsx`: các điểm SRP cần tách.
- `services/conversation.service.ts`, `types/executor.types.ts`, `mcp/mcp_bridge.ts`, `tools/tool-logic.ts`: persistence/host/MCP/lazy loading boundaries.

