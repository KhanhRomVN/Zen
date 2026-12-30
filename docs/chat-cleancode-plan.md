# Audit & PLAN: chat

> **Trạng thái:** AUDIT MỘT PHẦN — không phải kết luận audit toàn module.  
> **Nguồn:** `chat(2).zip` do người dùng cung cấp.  
> **Chế độ:** chỉ đọc; không sửa mã nguồn trong ZIP.

## 1. Tóm tắt

- Kiểm kê: **291/291 file**, **33.370 dòng**.
- Đọc toàn bộ nội dung: **29/291 file**; đọc một phần: **11/291 file**; chưa đọc nội dung: **251/291 file**.
- Quét cấu trúc/import tĩnh: toàn bộ file `.ts` / `.tsx` trong snapshot; ghi nhận 885 cạnh import tương đối nội bộ theo phân tích tĩnh.
- Lỗi đã xác nhận trong phần đã đọc: **S1: 0 · S2: 4 · S3: 3 · S4: 2**.
- Baseline: **CHƯA CHẠY** build, type-check, lint, test. Snapshot không có `package.json`, `tsconfig`, cấu hình lint/test, test files, README hay `.git`; các import host như `@/shared` và `@/context` cũng nằm ngoài ZIP.
- Git status: **KHÔNG THỂ KIỂM TRA** vì ZIP không có `.git`.
- Kết quả mong muốn: không mất tool result / initial message khi lỗi chuẩn bị prompt; Stop có thể huỷ upload trước khi request bắt đầu; xóa agent không giữ lại cấu hình account/model; polling không ghi đè trạng thái bằng response cũ; mọi nhánh kết thúc `run_command` dọn tài nguyên.
- Phạm vi đã kiểm tra sâu: các luồng message/LLM, upload, browser status, workflow agent state, `run_command`, một số parser, renderer, hook và service.
- Ngoài phạm vi snapshot: Extension Host, IPC implementation, backend API, shared app services, cấu hình build thực tế và consumer ở ngoài module. Vì vậy **không kết luận module an toàn hoặc build được**.

### Phân bố file

| Thư mục | File | Dòng |
|---|---:|---:|
| `agents` | 110 | 8.170 |
| `blocks` | 49 | 5.230 |
| `components` | 26 | 7.277 |
| `hooks` | 42 | 6.303 |
| `services` | 12 | 2.304 |
| `processing` | 8 | 1.218 |
| `utils` | 11 | 823 |
| `types` | 14 | 743 |
| `stores` | 5 | 593 |
| `mcp` | 3 | 313 |
| `constants` | 4 | 57 |
| `contexts` | 1 | 38 |
| `registries` | 1 | 80 |
| `__mock__` | 2 | 25 |
| Root | 3 | 196 |
| **Tổng** | **291** | **33.370** |

### Các vấn đề gốc quan trọng nhất

1. **Ranh giới lỗi của `sendMessage` chưa bao trùm giai đoạn dựng prompt.** Một số caller bỏ qua hoặc nuốt Promise reject, đồng thời xoá dữ liệu đầu vào/buffer.
2. **Upload diễn ra trước khi tạo `AbortController`.** Stop không huỷ được upload đang chờ và luồng có thể tiếp tục gửi request sau thao tác Stop.
3. **Vòng đời agent chưa dọn cấu hình theo agent.** Xóa agent nhưng giữ `configs[agentId]` trong persisted store; tạo lại cùng ID có thể nhận cấu hình cũ.

## 2. Lỗi đã xác nhận

### F-001 · S2 · ERR-01 · Lỗi dựng prompt có thể bị bỏ qua hoặc làm mất dữ liệu gửi

- **Vị trí:**
  - `hooks/llm/useChatLLM.ts:243-259`, `:320-320`, `:458-473`
  - `hooks/conversation/useInitialMessage.ts:63-76`
  - `hooks/tools/useToolExecution.ts:222-238`
- **Vấn đề:** `sendMessage` gọi `await buildUserMessage(...)` trước `try` bắt đầu ở dòng 320. Nếu bước dựng prompt reject, lỗi không đi qua `handleTurnError`.
- **Bằng chứng:** `useInitialMessage` gọi `sendMessage(...)` mà không `await`/`catch`, rồi gọi `onClearInitialData` ngay sau đó (dòng 66-75). Ở luồng tool, `useToolExecution` bắt reject bằng `.catch(() => {})` rồi vẫn xóa `availableToolResultsBuffer[message.id]` (dòng 231-238).
- **Hậu quả:** lỗi dựng prompt có thể thành unhandled rejection; initial message bị xoá khỏi nguồn pending; tool result bị loại khỏi buffer mà không có thông báo hoặc cơ chế retry.
- **Cách sửa:** bao toàn bộ phần chuẩn bị message/prompt trong ranh giới xử lý lỗi của `sendMessage`; xác định rõ kết quả trả về khi thất bại. Caller phải xử lý kết quả: chỉ clear initial data sau khi luồng nhận message thành công; không nuốt reject hoặc xoá tool-result buffer trước khi xác nhận send đã được chấp nhận.
- **Cỡ:** M · **Phá vỡ tương thích:** không nếu giữ nguyên chữ ký ngoài; có thể cần thay đổi hợp đồng Promise nội bộ.

### F-002 · S2 · CCY-03 · Stop không huỷ được upload đang diễn ra

- **Vị trí:**
  - `hooks/llm/useChatLLM.ts:320-342`
  - `services/pipeline/prepare/chat_request.service.ts:171-193`
  - `services/file_upload.service.ts:40-46`, `:66-76`
  - `hooks/llm/useSessionControls.ts:78-82`
- **Vấn đề:** `prepareRequestData()` và upload được `await` trước khi tạo `AbortController`. `createFileUploader` gọi `fetch` không nhận `AbortSignal`. `stopGeneration` chỉ abort `abortControllerRef.current` nếu ref đã có giá trị.
- **Bằng chứng:** `useChatLLM` chỉ tạo controller ở dòng 339, sau khi `prepareRequestData` hoàn tất ở dòng 323-334. `file_upload.service.ts` gọi `fetch` ở dòng 73-76 nhưng không truyền `signal`. `stopGeneration` không có cơ chế huỷ upload khác ở dòng 78-82.
- **Hậu quả:** nếu người dùng Stop khi upload đang pending, request upload vẫn tiếp tục. Khi upload hoàn tất, luồng `sendMessage` vẫn có thể đi tiếp và tạo controller mới để gọi API chat, mặc dù người dùng đã yêu cầu dừng.
- **Cách sửa:** tạo operation-level `AbortController` trước khi bắt đầu chuẩn bị request; truyền `signal` xuyên suốt `prepareRequestData` → `uploadLocalFiles` → `createFileUploader`; khi Stop, huỷ cùng operation và kiểm tra trạng thái huỷ trước khi bắt đầu stream. Bổ sung timeout phù hợp cho upload.
- **Cỡ:** M · **Phá vỡ tương thích:** cần mở rộng callback upload nội bộ để nhận `AbortSignal`.

### F-003 · S2 · BUG-08 · Xóa agent nhưng giữ cấu hình model/account theo ID

- **Vị trí:**
  - `stores/workflow.store.ts:231-239`
  - `blocks/create-agent/create-agent.executor.ts:58-61`, `:72-90`
  - `blocks/delete-agent/delete-agent.executor.ts:41-61`
- **Vấn đề:** `removeAgent` xóa agent khỏi `agents`, `openAgentIds` và `inbox`, nhưng không xóa `configs[agentId]`. `create_agent` chỉ kiểm tra ID có đang nằm trong `agents`; khi tạo agent, nó ghi model/account vào `configs` trước khi mở tab.
- **Bằng chứng:** cả nhánh delete thành công và nhánh rollback khi mở tab thất bại đều gọi `store.removeAgent(agent_id)`. Hàm này không trả về `configs` mới. `configs` là một phần persisted state trong `workflow.store.ts`.
- **Hậu quả:** xóa agent không xoá cấu hình gắn với ID. Nếu ID được sử dụng lại, agent mới có thể nhận model/account/email của agent cũ; dữ liệu cấu hình cũ cũng tiếp tục nằm trong local persistence.
- **Cách sửa:** xác định rõ chính sách cấu hình khi xoá agent. Nếu cấu hình thuộc vòng đời agent, `removeAgent` phải xoá cấu hình tương ứng trong cùng một lần cập nhật store. Nếu cần giữ cấu hình để khôi phục, phải dùng khóa định danh riêng có chủ đích, không âm thầm tái sử dụng theo `agentId`.
- **Cỡ:** S · **Phá vỡ tương thích:** có thể làm mất cấu hình đang được giữ lại có chủ ý; cần xác nhận chính sách trước khi sửa.

### F-004 · S2 · CCY-03 · Poll browser có request trùng và có thể áp dụng kết quả cũ

- **Vị trí:** `hooks/api/useBrowserSession.ts:98-101`, `:103-149`
- **Vấn đề:** hook chạy `checkBrowserSession()` ở effect đầu tiên, đồng thời effect polling cũng gọi `checkStatus()` ngay khi mount. Sau đó `setInterval` gọi lại mỗi 5 giây nhưng không có single-flight guard, request ID hoặc huỷ request cũ.
- **Bằng chứng:** hai lời gọi khởi tạo nằm ở dòng 100 và 143; polling được lên lịch ở dòng 146. Mỗi lần `checkStatus` đều `await fetch` và cập nhật state khi response về.
- **Hậu quả:** mount tạo hai request cùng kiểm tra một account; nếu request lâu hơn chu kỳ 5 giây thì các request chồng lấn. Khi model/account đổi, response của account cũ có thể về muộn và ghi đè trạng thái của account hiện tại.
- **Cách sửa:** chỉ giữ một luồng khởi tạo/poll; ngăn request chồng lấn hoặc huỷ request trước; gắn request với account/model hiện hành và bỏ qua response đã stale; dọn timer và request khi unmount.
- **Cỡ:** M · **Phá vỡ tương thích:** không đổi API công khai của hook.

### F-005 · S3 · INT-04 · `run_command` không dọn timestamp ở mọi nhánh kết thúc

- **Vị trí:**
  - `agents/tools/run-command/run-command.executor.ts:47-79`
  - `hooks/tools/useToolHostEvents.ts:95-117`
- **Vấn đề:** executor tạo `commandStartTimes[actionId]` ở dòng 49. Nhánh nhận `earlyCommandResults` xóa kết quả sớm rồi resolve, nhưng không xóa timestamp. Nhánh watchdog cũng xóa resolver mà không xóa timestamp. Ở host-event handler, sự kiện đến khi không còn resolver được giữ lại trong `earlyCommandResults`.
- **Bằng chứng:** nhánh early result kết thúc ở dòng 69; xóa timestamp chỉ nằm trong nhánh có pending resolver ở `useToolHostEvents.ts:106`; watchdog kết thúc ở dòng 73-79.
- **Hậu quả:** map có thể giữ entry theo action đã kết thúc/timeout; sự kiện đến muộn sau watchdog có thể nằm lại trong `earlyCommandResults` mà không còn executor chờ nhận.
- **Cách sửa:** thống nhất cleanup cho success, early result, timeout, cancel và error; xác định chính sách cho event đến sau timeout (discard hay lưu có TTL); xóa mọi entry liên quan đúng một lần.
- **Cỡ:** S · **Phá vỡ tương thích:** không nếu giữ nguyên message contract.

### F-006 · S3 · STR-11 · Một số hook/util/type dùng một nơi vẫn nằm trong thư mục dùng chung

- **Vị trí đã xác minh trong snapshot:**
  - `hooks/messages/useConversationTokenStats.ts` → `components/ChatHeader.tsx`
  - `hooks/messages/useConversationTokenPeak.ts` → `components/ChatHeader.tsx`
  - `hooks/messages/useConversationFileStats.ts` → `hooks/llm/useChatSession.ts`
  - `hooks/tools/useToolGroupState.ts` → `components/chatbody/messagebox/aimessagebox/GroupRouter.tsx`
  - `hooks/tools/useSlowTools.ts` → `components/chatbody/ChatBody.tsx`
  - `utils/diff.util.ts` → `agents/tools/replace-in-file/replace-in-file.renderer.tsx`
  - `types/chat/workspace.types.ts` → `hooks/workspace/useWorkspaceData.ts`
- **Vấn đề:** các file trên chỉ có một consumer nội bộ trong snapshot; một số chỉ là derived calculation hoặc logic riêng của một view/feature. `diff.util.ts` là logic riêng của replace-in-file nhưng đặt ở `utils` tổng quát.
- **Hậu quả:** người đọc phải nhảy qua thư mục generic dù logic chỉ thuộc một feature; tạo cảm giác API dùng chung trong khi module không có consumer độc lập thứ hai.
- **Cách sửa:** co-locate logic nhỏ với consumer. Với logic dài hoặc có lifecycle riêng, giữ ranh giới nội bộ trong thư mục feature của consumer thay vì đưa vào `hooks`/`utils` cấp chung. Không gộp máy móc nếu làm component/hook chính khó đọc hơn.
- **Cỡ:** M · **Phá vỡ tương thích:** không nếu các export này không phải API bên ngoài; phải grep toàn repository trước khi chuyển.

### F-007 · S3 · FUN-08 · Service restore trộn hàm thuần với sessionStorage I/O

- **Vị trí:** `services/conversation_restore.service.ts:1-14`, `:86-98`
- **Vấn đề:** header mô tả file là “Helper thuần (không React)”, nhưng `readRevertParent` và `writeRevertParent` truy cập trực tiếp `sessionStorage`; cùng file còn chứa các phép biến đổi dữ liệu restore/revert thuần.
- **Hậu quả:** hợp đồng “thuần” không đúng với hành vi; gọi các helper storage trong môi trường không có `sessionStorage` hoặc khi storage bị chặn có thể ném lỗi ngoài dự kiến; logic thuần khó kiểm tra độc lập.
- **Cách sửa:** tách phần lưu parent ID thành adapter/storage module cạnh luồng restore; giữ các phép tính restore/revert thuần trong service. Nếu không cần tách, sửa mô tả và gom lỗi storage tại biên gọi.
- **Cỡ:** S · **Phá vỡ tương thích:** không nếu giữ nguyên tên hàm export qua facade tạm thời.

### F-008 · S4 · NAM-01 · Tên `DeleteAgentConfirmDrawer` không còn phản ánh cách dùng

- **Vị trí:** `components/DeleteAgentConfirmDrawer.tsx:4-13`; consumer tại `components/ChatHeader.tsx` và `components/chatheader/StatsRow.tsx`
- **Vấn đề:** component chỉ nhận `icon/title/description/confirmLabel/tone` và không chứa logic riêng cho agent. Nó được dùng cho cả xóa conversation và xóa agent.
- **Hậu quả:** tên file và tên component dẫn người đọc đến kết luận sai về phạm vi.
- **Cách sửa:** đổi tên thành tên theo vai trò chung, ví dụ `ConfirmActionDrawer` hoặc `DestructiveActionConfirmDrawer`; cập nhật imports và tìm đường dẫn cũ toàn repository.
- **Cỡ:** S · **Phá vỡ tương thích:** có thể nếu có import trực tiếp bên ngoài snapshot; kiểm tra trước khi đổi.

### F-009 · S4 · CLN-02 · Khai báo thừa đã thấy trong phần đọc

- **Vị trí:**
  - `ChatPanel.tsx:39-43`, `:53`, `:70`
  - `hooks/ui/useCollapseSections.ts:15`
  - `hooks/workspace/useWorkspaceData.ts:17`
- **Vấn đề:** `onLoadConversation` được khai báo/destructure nhưng không dùng trong `ChatPanel`; `messages` được lấy từ `session` nhưng không được dùng; `useRef` được import nhưng không dùng ở hai hook nêu trên.
- **Hậu quả:** API và import làm tăng nhiễu; `onLoadConversation` có thể tạo ấn tượng sai rằng ChatPanel xử lý callback này.
- **Cách sửa:** bỏ biến/import không dùng. Với prop `onLoadConversation`, chỉ xóa sau khi tìm toàn repository và xác nhận không phải hợp đồng tương thích cho consumer ngoài snapshot.
- **Cỡ:** S · **Phá vỡ tương thích:** có thể với prop `onLoadConversation`; các biến/import còn lại không.

## 3. Cấu trúc thư mục đề xuất

Không đề xuất đại tu toàn module. Giữ cây `agents / blocks / components / hooks / processing / services / stores / types / utils`; chỉ co-locate những khai báo thực sự chỉ có một consumer và đổi tên thành phần dùng chung đúng phạm vi.

| Từ | Tới | Lý do |
|---|---|---|
| `components/DeleteAgentConfirmDrawer.tsx` | `components/ConfirmActionDrawer.tsx` | Được dùng cho nhiều loại xác nhận, không riêng agent. |
| `utils/diff.util.ts` | `agents/tools/replace-in-file/diff.util.ts` | Logic diff hiện chỉ được replace-in-file renderer dùng. |
| `types/chat/workspace.types.ts` | `hooks/workspace/useWorkspaceData.ts` | Type nội bộ chỉ phục vụ hook này trong snapshot. |
| `hooks/messages/useConversationTokenStats.ts` | `components/ChatHeader.tsx` hoặc feature-local cùng cấp | Một consumer; logic tính derived state cho header. |
| `hooks/messages/useConversationTokenPeak.ts` | Feature-local của ChatHeader | Một consumer; không cần API hook cấp module. |
| `hooks/messages/useConversationFileStats.ts` | `hooks/llm/useChatSession.ts` | Một consumer; logic riêng của composition session. |
| `hooks/tools/useToolGroupState.ts` | `GroupRouter.tsx` hoặc feature-local của GroupRouter | Một consumer; subscription chỉ phục vụ router. |
| `hooks/tools/useSlowTools.ts` | `ChatBody.tsx` hoặc feature-local của ChatBody | Một consumer; chỉ phục vụ trạng thái render của ChatBody. |
| `services/conversation_restore.service.ts` | Giữ service thuần + thêm `revert-parent.storage.ts` cạnh nó | Tách side effect `sessionStorage` khỏi phép biến đổi dữ liệu. |

`contexts/agent-scope.context.ts` hiện không có consumer nội bộ hoặc export trong snapshot. **Không xóa ngay**: phải tìm kiếm toàn repository trước vì consumer có thể nằm ngoài ZIP.

## 4. Kết quả theo nhóm quy tắc

| Nhóm | Kết quả | Ghi chú |
|---|---|---|
| PRO-01/02 | ĐẠT | Liệt kê 291 file; không có thư viện ngoài/nhị phân trong snapshot. |
| PRO-03/04/05 | CHƯA ĐỦ | Không có manifest, README, cấu hình build/lint/test hay host entrypoint. |
| PRO-06/07/22 | CHƯA ĐẠT | 31 file đọc đủ, 9 đọc một phần, 251 chưa đọc. |
| PRO-09/10/11 | MỘT PHẦN | Có quét import nội bộ và một số caller; không thể tìm external consumer/dynamic registration toàn repository. |
| BUG / ERR / CCY | CÓ LỖI | F-001, F-002, F-003, F-004. |
| SEC | CHƯA ĐỦ | Markdown renderer có DOMPurify trước `innerHTML`; không thấy căn cứ kết luận XSS ở đoạn đã đọc. Extension Host/path validation/IPC không có trong ZIP. |
| SOL / DES / DEP | MỘT PHẦN | Có vòng import tĩnh qua agent registry/workflow store/receive-message renderer; registry đã dùng lazy dynamic import có chủ đích. Cần xác nhận bằng build graph của dự án thật. |
| SRV / STA | CÓ LỖI | F-003, F-007. |
| COH / STR | CÓ LỖI | F-006, F-008. |
| CLN / FUN / TYP / CON / UTL / NAM | CÓ LỖI | F-006, F-008, F-009; một số điểm khác còn chờ đọc đủ. |
| INT | CÓ LỖI | F-002, F-005; timeout/cleanup của các request khác chưa được audit hết. |
| PER / LOG | CHƯA ĐỦ | Chưa có số đo runtime; log chỉ kiểm tra ở một số luồng. |
| TST / DOC / CFG / OPS | CHƯA ĐỦ | Snapshot không kèm test/config/docs cần thiết để xác minh. |

## 5. Cần xác nhận

| Nội dung | Cách xác nhận |
|---|---|
| `contexts/agent-scope.context.ts` không có consumer trong snapshot. | Tìm toàn repository theo `AgentScopeContext`, `useAgentScope`, `isSubAgentScope` và đường dẫn file; chỉ xóa nếu không có consumer động/ngoài module. |
| `useWorkspaceData` subscribe `workspaceFilesResponse` nhưng chỉ gửi `getWorkspaceFolders`. | Đọc Extension Host handler và xác định danh sách file được gửi tự động hay cần một message riêng. |
| Validation path/command và authorization cho các tool filesystem/shell. | Audit phần Extension Host nhận `read_file`, `write_to_file`, `delete_file`, `replace_in_file`, `run_command`; kiểm tra path traversal, workspace boundary, command approval và allowlist. |
| Giao thức event của `conversationReverted`. | Kiểm tra host có phát event này không; đối chiếu TODO trong `hooks/messages/useMessageActions.ts`. |
| TODO `F-022` tại question/send-message parser. | Truy theo toàn pipeline XML/JSON parser và kiểm chứng contract `inner`/`rawXml`; không xóa fallback chỉ dựa vào comment. |
| Timeout sau chunk đầu tiên của stream. | Kiểm thử provider giữ stream mở nhưng ngừng phát chunk; xác định timeout idle theo hợp đồng backend trước khi thay đổi. |
| Vòng phụ thuộc agent registry/workflow store/receive-message. | Chạy bundler/type-check trên repo hoàn chỉnh; xác nhận lazy import hiện tại tách runtime cycle như mong muốn. |
| `onLoadConversation` là API công khai của consumer ngoài ZIP hay prop thừa. | Tìm toàn repository, bao gồm component wrapper và cấu hình render động. |

## 6. Độ phủ file

Trạng thái:
- `ĐÃ ĐỌC`: đã xem toàn bộ nội dung file trong lượt audit này.
- `ĐỌC MỘT PHẦN`: chỉ xem các đoạn liên quan; chưa đủ để kết luận toàn file.
- `CHƯA ĐỌC`: mới lập bản đồ/đếm dòng; không suy đoán nội dung.

| File | Dòng | Trách nhiệm / ghi chú | Trạng thái |
|---|---:|---|---|
| `ChatPanel.tsx` | 156 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `__mock__/mock-response.txt` | 0 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `__mock__/mock-response.util.ts` | 25 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/agent-metas.ts` | 32 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/agent.registry.ts` | 139 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `agents/prompts/delegation/executor/index.ts` | 55 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/meta.ts` | 17 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/constraints.ts` | 106 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/identity.ts` | 26 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/skill-reference.ts` | 13 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/system-context.ts` | 51 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/tool-validation.ts` | 102 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/tools-list.ts` | 4 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/tools-reference.ts` | 55 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/executor/prompt/workflow.ts` | 70 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/index.ts` | 39 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/metas.ts` | 13 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/index.ts` | 60 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/meta.ts` | 14 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/constraints.ts` | 104 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/identity.ts` | 27 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/system-context.ts` | 9 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/tool-validation.ts` | 50 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/tools-reference.ts` | 110 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/orchestrator/prompt/workflow.ts` | 104 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/index.ts` | 63 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/meta.ts` | 14 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/constraints.ts` | 57 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/identity.ts` | 23 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/messaging.ts` | 28 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/system-context.ts` | 9 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/tool-validation.ts` | 27 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/tools-reference.ts` | 61 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/planner/prompt/workflow.ts` | 66 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/index.ts` | 63 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/meta.ts` | 14 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/constraints.ts` | 62 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/identity.ts` | 22 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/system-context.ts` | 21 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/tool-validation.ts` | 33 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/tools-reference.ts` | 62 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/reviewer/prompt/workflow.ts` | 54 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/runner/index.ts` | 36 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/runner/meta.ts` | 17 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/runner/prompt/constraints.ts` | 16 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/runner/prompt/identity.ts` | 11 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/delegation/runner/prompt/workflow.ts` | 22 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/config.ts` | 3 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/index.ts` | 37 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/constraints.ts` | 173 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/identity.ts` | 59 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/prompt-modes.ts` | 124 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/system-context.ts` | 97 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/tool-validation.ts` | 169 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/tools-reference.ts` | 282 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/code/prompt/workflow.ts` | 82 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/index.ts` | 22 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/prompts/standard/metas.ts` | 3 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/mcp/connector-section.ts` | 25 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/mcp/role-sections.ts` | 21 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/rules/logging.ts` | 99 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/rules/long-command.ts` | 6 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/rules/mode-behaviors.ts` | 46 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/rules/prompt-fragments.ts` | 57 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/rules/sub-agent-question.ts` | 8 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/sections/join-sections.ts` | 2 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/sections/skills-section.ts` | 2 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/tools/doc-render.util.ts` | 121 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/tools/role-tools.ts` | 37 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/tools/tool-docs.ts` | 88 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/tools/tool-format.ts` | 43 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/shared/tools/tool-names.ts` | 30 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tool.registry.ts` | 21 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/delete-file/delete-file.definition.ts` | 34 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/delete-file/delete-file.executor.ts` | 56 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/delete-file/delete-file.parser.ts` | 29 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/delete-file/delete-file.renderer.tsx` | 158 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/find-files/find-files.definition.ts` | 45 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/find-files/find-files.executor.ts` | 100 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/find-files/find-files.parser.ts` | 32 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/find-files/find-files.renderer.tsx` | 191 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/GrepBlock.tsx` | 466 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/grep.definition.ts` | 44 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/grep.executor.ts` | 85 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/grep.parser.ts` | 120 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/grep.renderer.tsx` | 132 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/grep/grep_formatter.util.ts` | 90 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/list-files/list-files.definition.ts` | 48 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/list-files/list-files.executor.ts` | 142 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/list-files/list-files.parser.ts` | 45 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/list-files/list-files.renderer.tsx` | 254 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-file/read-file.definition.ts` | 50 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-file/read-file.executor.ts` | 72 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-file/read-file.parser.ts` | 35 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-file/read-file.renderer.tsx` | 147 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-skill/read-skill.definition.ts` | 33 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-skill/read-skill.executor.ts` | 84 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-skill/read-skill.parser.ts` | 48 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/read-skill/read-skill.renderer.tsx` | 109 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/replace-in-file/replace-in-file.definition.ts` | 71 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/replace-in-file/replace-in-file.executor.ts` | 92 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/replace-in-file/replace-in-file.parser.ts` | 163 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/replace-in-file/replace-in-file.renderer.tsx` | 223 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/run-command/TerminalBlock.tsx` | 447 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/run-command/run-command.definition.ts` | 76 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/run-command/run-command.executor.ts` | 88 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `agents/tools/run-command/run-command.parser.ts` | 36 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/run-command/run-command.renderer.tsx` | 289 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/run-command/run-command.types.ts` | 23 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/write-to-file/write-to-file.definition.ts` | 74 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/write-to-file/write-to-file.executor.ts` | 73 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/write-to-file/write-to-file.parser.ts` | 101 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `agents/tools/write-to-file/write-to-file.renderer.tsx` | 127 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/block.registry.ts` | 22 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/conversation-title/conversation-title.definition.ts` | 31 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/conversation-title/conversation-title.executor.ts` | 59 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/conversation-title/conversation-title.parser.ts` | 30 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/create-agent/create-agent.definition.ts` | 70 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/create-agent/create-agent.executor.ts` | 101 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/create-agent/create-agent.parser.ts` | 52 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/create-agent/create-agent.renderer.tsx` | 290 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/delete-agent/delete-agent.definition.ts` | 35 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/delete-agent/delete-agent.executor.ts` | 63 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/delete-agent/delete-agent.parser.ts` | 21 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/delete-agent/delete-agent.renderer.tsx` | 102 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/error/ErrorBlock.tsx` | 223 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/error/error.renderer.tsx` | 81 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/list-agents/list-agents.definition.ts` | 27 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/list-agents/list-agents.executor.ts` | 42 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/list-agents/list-agents.parser.ts` | 14 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/list-agents/list-agents.renderer.tsx` | 313 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/markdown/MarkdownBlock.tsx` | 434 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `blocks/markdown/markdown.definition.ts` | 24 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/markdown/markdown.parser.ts` | 29 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/markdown/markdown.renderer.tsx` | 57 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/ConfirmQuestion.tsx` | 185 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/LegacyOptionsQuestion.tsx` | 196 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/MultiChoiceQuestion.tsx` | 126 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/QuestionBlock.tsx` | 183 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/QuestionContent.tsx` | 111 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/QuestionFooter.tsx` | 211 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/QuestionNavIcons.tsx` | 97 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/QuestionSummary.tsx` | 200 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/SingleChoiceQuestion.tsx` | 209 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/TextQuestion.tsx` | 76 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/question-answer-formatter.ts` | 39 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/question-block.styles.ts` | 48 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/question-draft.ts` | 120 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/question.definition.ts` | 67 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/question/question.parser.ts` | 217 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `blocks/question/question.renderer.tsx` | 129 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/question/question_continuation.service.ts` | 64 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/receive-message/receive-message.definition.ts` | 15 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/receive-message/receive-message.executor.ts` | 31 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/receive-message/receive-message.parser.ts` | 27 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/receive-message/receive-message.renderer.tsx` | 163 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/send-message/send-message.definition.ts` | 109 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/send-message/send-message.executor.ts` | 79 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/send-message/send-message.parser.ts` | 33 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `blocks/send-message/send-message.renderer.tsx` | 189 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/thinking/thinking.definition.ts` | 15 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `blocks/thinking/thinking.parser.ts` | 171 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `chat.exports.ts` | 26 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `components/ChatFooter.tsx` | 431 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `components/ChatHeader.tsx` | 382 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `components/DeleteAgentConfirmDrawer.tsx` | 102 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `components/DeleteAgentRequestDrawer.tsx` | 23 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/QueuedMessageBar.tsx` | 63 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/RetryConfirmDrawer.tsx` | 21 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/RevertConfirmDrawer.tsx` | 677 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/ChatBody.tsx` | 598 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/MessageBar.tsx` | 492 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/chat-layout.service.ts` | 96 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/group-nodes.tsx` | 385 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/markdown-splitter.tsx` | 132 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/message-renderers.tsx` | 200 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/messagebox/MessageBox.tsx` | 248 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/messagebox/aimessagebox/AIMessageBox.tsx` | 348 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/messagebox/aimessagebox/GroupRouter.tsx` | 201 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/messagebox/usermessagebox/UserMessageBox.tsx` | 778 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/otheragentsactivity/OtherAgentsActivity.tsx` | 283 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/queuedmessages/QueuedMessages.tsx` | 64 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/searchbar/SearchBar.tsx` | 470 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/toolcallitem/ToolCallItem.tsx` | 228 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/toolgroupsection/ToolGroupSection.tsx` | 120 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatbody/waitingindicator/WaitingIndicator.tsx` | 71 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatheader/ConversationMenu.tsx` | 269 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatheader/StatsBadge.tsx` | 127 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `components/chatheader/StatsRow.tsx` | 468 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `constants/agents.constants.ts` | 12 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `constants/chat-retry.constants.ts` | 16 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `constants/execution-status.constants.ts` | 28 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `constants/limits.constants.ts` | 1 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `contexts/agent-scope.context.ts` | 38 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/account/useAccountUsageRefresh.ts` | 94 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/api/useApiConfiguration.ts` | 77 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/api/useBrowserSession.ts` | 157 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/api/useMcpBrowserSessionWatch.ts` | 109 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/api/useProviderCapabilities.ts` | 62 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/composer/useChatAttachments.ts` | 77 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/composer/useChatComposerActions.ts` | 251 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/composer/useChatSendMessage.ts` | 103 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/composer/useDraftManagement.ts` | 184 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/composer/useTextareaHandlers.ts` | 125 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useConversationCache.ts` | 134 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useConversationMenuActions.ts` | 100 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useConversationOverrides.ts` | 140 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useConversationPersistence.ts` | 76 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useConversationRestore.ts` | 321 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/conversation/useInitialMessage.ts` | 78 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `hooks/events/useMessageActionEvents.ts` | 198 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/llm/useChatLLM.ts` | 537 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `hooks/llm/useChatSession.ts` | 448 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/llm/useConversationRefs.ts` | 44 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/llm/useQuestionAnswer.ts` | 150 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/llm/useSessionControls.ts` | 133 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/llm/useStreamingState.ts` | 69 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/messages/useContextUsage.ts` | 57 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/messages/useConversationFileStats.ts` | 82 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/messages/useConversationTokenPeak.ts` | 86 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/messages/useConversationTokenStats.ts` | 62 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/messages/useMessageActions.ts` | 178 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/messages/useMessageParsing.ts` | 180 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/tools/useQuestionDraft.ts` | 340 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/tools/useSlowTools.ts` | 55 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/tools/useToolActions.ts` | 340 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/tools/useToolExecution.ts` | 424 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `hooks/tools/useToolGroupState.ts` | 66 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/tools/useToolHostEvents.ts` | 152 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/ui/useChatUIState.ts` | 56 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/ui/useCollapseSections.ts` | 58 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/ui/useScrollBehavior.ts` | 152 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/workflow/useAgentConfigInfo.ts` | 28 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `hooks/workflow/useAgentWorkflowSync.ts` | 175 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/workflow/useWorkflowInbox.ts` | 86 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `hooks/workspace/useWorkspaceData.ts` | 59 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `index.ts` | 14 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `mcp/mcp-action-id.ts` | 19 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `mcp/mcp-bridge.ts` | 260 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `mcp/mcp-tool-sets.ts` | 34 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/normalizers/claude-sandbox-tool.normalizer.ts` | 43 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/parsers/response/formats/json-format.parser.ts` | 266 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/parsers/response/formats/xml-format.parser.ts` | 370 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/parsers/response/response.parser.ts` | 64 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/parsers/syntax/closing-tag-finder.ts` | 183 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/parsers/tool-calls/tool-action.factory.ts` | 37 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `processing/transformers/deepseek-dsml.transformer.ts` | 181 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `processing/validators/response.validator.ts` | 74 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `registries/tool_catalog.ts` | 80 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `services/conversation_restore.service.ts` | 106 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `services/conversation_storage.service.ts` | 253 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/executor_request.service.ts` | 51 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/file_upload.service.ts` | 105 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `services/pipeline/finalize/turn_persist.service.ts` | 150 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/pipeline/finalize/turn_result.service.ts` | 270 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/pipeline/prepare/chat_request.service.ts` | 214 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `services/pipeline/prepare/prompt.service.ts` | 390 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/pipeline/stream/stream_transport.service.ts` | 295 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `services/pipeline/stream/stream_turn.service.ts` | 368 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/revert_preview.service.ts` | 30 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `services/tool_loader.service.ts` | 72 | Đã đọc toàn bộ; trách nhiệm theo nội dung file. | ĐÃ ĐỌC |
| `stores/conversation_cache.store.ts` | 92 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `stores/delete_agent_confirm.store.ts` | 25 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `stores/provider_connection_type.store.ts` | 47 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `stores/queued_message.store.ts` | 64 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `stores/workflow.store.ts` | 365 | Đọc đoạn liên quan; chưa xác định đủ trách nhiệm. | ĐỌC MỘT PHẦN |
| `types/agent/agents.types.ts` | 58 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/agent/prompt.types.ts` | 34 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/chat/chat-body.types.ts` | 68 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/chat/chat.types.ts` | 18 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/chat/message.types.ts` | 112 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/chat/response.types.ts` | 49 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/chat/workspace.types.ts` | 18 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/executor.types.ts` | 72 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/mcp.types.ts` | 22 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/question.types.ts` | 28 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/renderer.types.ts` | 108 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/tag.types.ts` | 28 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/tool-definition.ts` | 104 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `types/tool/tool_outputs.types.ts` | 24 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/agent_message.util.ts` | 12 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/diff.util.ts` | 208 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/handoff.util.ts` | 75 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/html_entities_decoder.util.ts` | 27 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/known-paths.util.ts` | 47 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/mark-action.util.ts` | 9 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/mcp-project-id.util.ts` | 33 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/renderer.util.ts` | 107 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/tool_action_status.util.ts` | 34 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/tool_parser.util.ts` | 215 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |
| `utils/user-message.util.ts` | 56 | Chưa xác định — chưa đọc nội dung. | CHƯA ĐỌC |


<!-- PLAN bổ sung vào cùng file báo cáo -->

## 7. Bất biến nghiệp vụ

| Mã | Quy tắc | Nguồn | Cách kiểm tra |
|---|---|---|---|
| INV-01 | Tool result không được biến mất âm thầm khi gửi thất bại; lỗi phải được hiển thị hoặc kết quả phải còn khả năng xử lý lại. | CHƯA XÁC NHẬN — suy từ luồng `flushToolResults` và cơ chế xử lý lỗi. | Giả lập `buildUserMessage` reject và xác nhận buffer/result được bảo toàn hoặc có lỗi rõ ràng. |
| INV-02 | Sau thao tác Stop, request đang chuẩn bị không được tiếp tục sang bước gửi backend. | CHƯA XÁC NHẬN — suy từ tên và hành vi `stopGeneration`. | Stop trong lúc upload chậm; xác nhận upload bị abort và không có chat request mới. |
| INV-03 | Xóa agent phải xử lý nhất quán cấu hình gắn với agent; tạo lại cùng ID không tự kế thừa cấu hình ngoài chủ đích. | CHƯA XÁC NHẬN — suy từ `delete_agent`/`create_agent`. | Tạo → cấu hình → xóa → tạo lại cùng ID; kiểm tra model/account và persisted state. |
| INV-04 | Browser status hiển thị phải thuộc model/account hiện tại, không phải response của lựa chọn cũ. | CHƯA XÁC NHẬN — suy từ hook polling. | Giả lập response đảo thứ tự khi đổi account/model. |

## 8. Roadmap

| Phase | Mục tiêu | Điều kiện vào | Điều kiện ra |
|---|---|---|---|
| P0 | Khôi phục đủ repository context và baseline. | Có source tree đầy đủ, host/shared dependencies và cấu hình dự án. | Có file inventory chuẩn, entrypoint, build/type-check/lint/test baseline và git status. |
| P1 | Sửa lỗi hành vi và vòng đời request/agent. | P0 xác định được môi trường thực thi; các INV được người phụ trách xác nhận. | F-001 đến F-004 đã sửa; lỗi không còn tái hiện theo nghiệm thu. |
| P2 | Dọn vòng đời tài nguyên và ranh giới side effect. | P1 hoàn tất hoặc không đụng cùng file; có contract host event. | F-005, F-007 được xử lý; mọi nhánh kết thúc đều cleanup đúng. |
| P3 | Giảm abstraction dùng một nơi và đặt logic đúng feature. | Đã grep toàn repository xác định consumer. | F-006 được giải quyết theo từng consumer; không tạo import cycle mới. |
| P4 | Đổi tên và dọn khai báo thừa. | Consumer ngoài module và API công khai đã xác minh. | F-008, F-009 được xử lý; không còn đường dẫn/tên cũ. |
| P5 | Xử lý TODO, tài liệu và chuẩn hoá còn lại. | Audit đủ 291/291 file và các điểm CẦN XÁC NHẬN đã có kết luận. | TODO có quyết định rõ; tài liệu/format phản ánh code hiện tại. |

## 9. Tiến độ

| Task | Tên | Mức | Cỡ | Phụ thuộc | Trạng thái | Kết quả |
|---|---|---|---|---|---|---|
| P0-T1 | Hoàn tất audit trên repository đầy đủ và chạy baseline | — | L | — | TODO | Chưa có repository context đầy đủ |
| P1-T1 | Đưa toàn bộ khâu dựng message vào error boundary | S2 | M | P0-T1 | TODO | F-001 |
| P1-T2 | Huỷ upload và ngăn request tiếp tục sau Stop | S2 | M | P0-T1 | TODO | F-002 |
| P1-T3 | Dọn cấu hình khi xóa agent | S2 | S | P0-T1 | TODO | F-003 |
| P1-T4 | Chặn polling browser trùng và response stale | S2 | M | P0-T1 | TODO | F-004 |
| P2-T1 | Cleanup `run_command` trên mọi nhánh kết thúc | S3 | S | P0-T1 | TODO | F-005 |
| P2-T2 | Tách sessionStorage khỏi restore computation | S3 | S | P0-T1 | TODO | F-007 |
| P3-T1 | Co-locate hook chỉ phục vụ một view | S3 | M | P0-T1 | TODO | F-006 (nhóm hooks) |
| P3-T2 | Chuyển diff util về replace-in-file feature | S3 | S | P0-T1 | TODO | F-006 (`diff.util.ts`) |
| P3-T3 | Co-locate workspace type với hook | S3 | S | P0-T1 | TODO | F-006 (`workspace.types.ts`) |
| P4-T1 | Đổi tên confirm drawer theo trách nhiệm chung | S4 | S | P0-T1 | TODO | F-008 |
| P4-T2 | Xóa biến/import thừa và wrapper pass-through đã xác minh | S4 | S | P0-T1 | TODO | F-009 |
| P5-T1 | Xử lý các TODO và audit phần file còn thiếu | S3 | L | P0-T1 | TODO | Các điểm CLN-22 và 251 file chưa đọc |

Trạng thái: TODO, DOING, REVIEW, DONE, BLOCKED, DROPPED.

## 10. Cách dùng

1. Chỉ chọn task khi các điều kiện vào và phụ thuộc đã đạt.
2. Mở phiên AI mới, cung cấp repository đầy đủ và file PLAN này.
3. Yêu cầu AI thực hiện đúng một task, kiểm chứng hiện trạng trước khi sửa.
4. Chỉ đánh dấu DONE khi nghiệm thu đạt; ghi đúng kết quả thực tế.

## 11. Prompt thực thi

> Đọc file này, thực hiện task `<MÃ TASK>`.
>
> 1. Kiểm chứng lại vấn đề trên code hiện tại; nếu không còn đúng, báo `NOT CONFIRMED` và dừng task.
> 2. Trước khi sửa, ghi trạng thái build, type-check, lint và test; không tự cài dependency hoặc sửa cấu hình ngoài phạm vi.
> 3. Chỉ sửa file và symbol thuộc task; giữ các INV liên quan.
> 4. Sửa theo đợt nhỏ; không trộn đổi cấu trúc với đổi hành vi.
> 5. Nếu đổi tên/chuyển file, grep toàn repository tên và đường dẫn cũ, gồm cấu hình, tài liệu, chuỗi và dynamic import.
> 6. Gặp mâu thuẫn hoặc quyết định nghiệp vụ thì dừng, ghi rõ câu hỏi và task bị chặn.
> 7. Chạy nghiệm thu phù hợp; báo file đã đổi, kết quả thật (kể cả thất bại), việc còn lại; cập nhật trạng thái thành REVIEW.

## 12. Không làm

| Lỗi / phạm vi | Lý do |
|---|---|
| Không xóa `contexts/agent-scope.context.ts` ngay | Chưa có source tree đầy đủ để loại trừ consumer bên ngoài snapshot hoặc consumer động. |
| Không thay đổi message contract với Extension Host trong task cleanup | Host implementation chưa được cung cấp. |
| Không đổi semantics của stream timeout khi chưa kiểm chứng provider/backend | Chưa biết giới hạn idle hợp đồng thực tế. |
| Không di chuyển hàng loạt hooks chỉ dựa vào số consumer | Phải đánh giá độ phức tạp/lifecycle và giữ cohesion của consumer. |
| Không kết luận bảo mật filesystem/shell là an toàn | Extension Host và lớp thực thi tin cậy không nằm trong ZIP. |

## 13. Rủi ro và hoàn tác

| Rủi ro | Dấu hiệu | Cách xử lý |
|---|---|---|
| Thay đổi thứ tự Stop/Abort làm request không được reset đúng | UI còn loading hoặc request vẫn tới backend | Giữ operation token; thử stop ở từng giai đoạn trước upload, trong upload, sau upload và trong stream. |
| Xóa cấu hình agent ảnh hưởng cơ chế khôi phục đang có chủ ý | Agent được tạo lại nhưng không còn model/account | Xác nhận quyết định nghiệp vụ; lưu snapshot nếu cần khôi phục có chủ đích. |
| Di chuyển hook/type làm hỏng import động hoặc consumer ngoài snapshot | Runtime module not found / type errors | Grep toàn repo, chạy type-check/build; hoàn tác rename/move nếu API ngoài module phụ thuộc. |
| Cleanup early command result làm mất event hợp lệ | Tool chạy xong nhưng output không đến agent | Kiểm thử event trước/sau resolver, timeout và cancel; giữ correlation ID. |

## 14. Quyết định

| Câu hỏi | Đề xuất | Đã chốt | Task bị chặn |
|---|---|---|---|
| Khi xóa agent, có phải xóa model/account config không? | Có, nếu config thuộc vòng đời agent; nếu cần giữ, chuyển sang cơ chế lưu cấu hình riêng, không gắn ngầm với ID tái sử dụng. | CHƯA | P1-T3 |
| Khi Stop lúc upload, có huỷ upload ngay không? | Có; mọi bước trong cùng thao tác gửi phải dùng chung AbortSignal. | CHƯA | P1-T2 |
| `AgentScopeContext` có phải public integration của app lớn hơn? | Chỉ giữ nếu tìm thấy consumer thực tế ngoài snapshot. | CHƯA | P0-T1 / P5-T1 |
| Có timeout idle cho stream sau chunk đầu không? | Chỉ thêm khi xác nhận backend/provider cho phép xác định idle timeout. | CHƯA | P5-T1 |

## 15. Chi tiết task

### P0-T1: Hoàn tất audit trên repository đầy đủ và chạy baseline

**Giá trị:** xác định được đúng consumer, boundary, khả năng build và kết quả audit của toàn module.  
**Mức / Cỡ:** — / L · **Lỗi:** toàn bộ điểm CẦN XÁC NHẬN · **INV:** —  
**Quy tắc:**
- `PRO-01`: Liệt kê mọi file kèm số dòng, gồm cấu hình, test, script, tài liệu, file ẩn.
- `PRO-03`: Xác định ngôn ngữ, framework, công cụ build, kiểm tra kiểu, lint, test. Chạy baseline theo mục 1.
- `PRO-04`: Đọc tài liệu quy ước: README, hướng dẫn đóng góp, cấu hình lint/format.
- `PRO-05`: Xác định entry point và API công khai.
- `PRO-06`: Đọc 100% file trong phạm vi. File dài đọc theo đoạn liên tiếp.
- `PRO-09`: Với mỗi export, tìm nơi dùng trên toàn dự án, không chỉ trong phạm vi.
- `PRO-10`: Trước khi kết luận code chết, kiểm tra cách dùng gián tiếp: đăng ký động, reflection, chuỗi tên, cấu hình, DI container, route theo tên file, API công khai cho bên ngoài.
- `PRO-22`: Không đọc hết được thì nói rõ đã đọc bao nhiêu và còn gì. Không tuyên bố 100% khi chưa đạt.

**Phụ thuộc:** không.  
**File:** toàn bộ feature `chat`, Extension Host tương ứng, các thư mục `shared/context` được import, cấu hình build/lint/test của workspace.

**Hiện trạng:** ZIP hiện có 291 file nhưng chỉ đọc toàn bộ 31 file và một phần 9 file. Không có build manifest, `.git` hay host source.  
**Đích:** audit coverage 100%; xác định rõ public API, caller ngoài module, dynamic registration, host handlers và baseline.

**Các bước:**
1. Lấy repository gốc có đủ workspace và host extension.
2. So sánh snapshot với source thực tế; cập nhật file inventory.
3. Đọc phần còn thiếu, ưu tiên `agents/tools`, `components/chatbody`, `hooks/llm`, `blocks`, `processing` và toàn bộ `mcp`.
4. Grep toàn repository cho các điểm xác nhận ở Mục 5.
5. Chạy build, type-check, lint, test ở chế độ không sửa file; ghi kết quả thật.
6. Kiểm tra `git status` trước/sau audit.

**Không được:** sửa source, cài dependency, chạy lệnh `--fix`, migration hoặc lệnh làm thay đổi dữ liệu/dịch vụ.  
**Kiểm chứng trước khi sửa:** không áp dụng — task chỉ audit.  
**Nghiệm thu:**
- [ ] Tự động: inventory đủ file và có kết quả baseline cho các lệnh có sẵn.
- [ ] Thủ công: bảng độ phủ ghi rõ 100% file hoặc trạng thái chưa đọc còn lại.

**Hoàn tác:** không có; chỉ cập nhật báo cáo.

### P1-T1: Đưa toàn bộ khâu dựng message vào error boundary

**Giá trị:** lỗi khi chuẩn bị prompt không làm mất initial message hoặc tool result.  
**Mức / Cỡ:** S2 / M · **Lỗi:** F-001 · **INV:** INV-01  
**Quy tắc:**
- `ERR-01`: Không nuốt lỗi; catch rỗng phải ghi lý do.
- `ERR-02`: Bắt lỗi ở nơi xử lý được; không bắt quá rộng.
- `CCY-02`: Tác vụ bất đồng bộ được chờ hoặc xử lý lỗi rõ ràng.
- `FUN-08`: Logic thuần tách khỏi side effect.

**Phụ thuộc:** P0-T1.  
**File:** `hooks/llm/useChatLLM.ts`, `hooks/conversation/useInitialMessage.ts`, `hooks/tools/useToolExecution.ts`.

**Hiện trạng:** buildUserMessage nằm trước `try`; initial-message caller không await/catch; tool-result caller catch rỗng và xóa buffer ngay.  
**Đích:** lỗi của bất kỳ bước chuẩn bị/gửi nào đều đi qua một hợp đồng lỗi rõ ràng; không clear dữ liệu trước khi có quyết định xử lý thất bại.

**Các bước:**
1. Xác định toàn bộ các bước có thể throw trước `try`, bao gồm `prepareHistory`, `buildUserMessage`, `persistTurn` và chuẩn bị request.
2. Mở rộng error boundary nhưng không catch để tiếp tục như thành công.
3. Quy định rõ return/reject contract của `sendMessage`.
4. Sửa `useInitialMessage` chỉ clear data khi send được chấp nhận; hiển thị/giữ lại khi thất bại.
5. Sửa `flushToolResults` không nuốt lỗi và không xóa buffer khi send reject.

**Không được:** đổi thứ tự parse/tool workflow khi chưa chứng minh cần thiết; không đánh dấu lượt gửi thành công khi chỉ mới enqueue Promise.  
**Kiểm chứng trước khi sửa:** tìm mọi caller của `sendMessage`, xác định trường hợp caller kỳ vọng Promise resolve/reject và hành vi của `handleTurnError`.  
**Nghiệm thu:**
- [ ] Tự động: test `buildUserMessage` reject và đảm bảo lỗi được xử lý qua contract của `sendMessage`.
- [ ] Thủ công: initial message vẫn còn khi chuẩn bị thất bại; tool-result không bị mất âm thầm.

**Hoàn tác:** revert riêng thay đổi trong ba file nếu thay đổi error contract làm caller khác hoạt động sai.

### P1-T2: Huỷ upload và ngăn request tiếp tục sau Stop

**Giá trị:** thao tác Stop có hiệu lực trong cả giai đoạn upload, chuẩn bị request và stream.  
**Mức / Cỡ:** S2 / M · **Lỗi:** F-002 · **INV:** INV-02  
**Quy tắc:**
- `CCY-03`: Có huỷ, timeout; kết quả cũ không đè kết quả mới.
- `INT-01`: Mọi lời gọi ngoài có timeout.
- `INT-04`: Kết nối, file, tiến trình, listener được giải phóng ở mọi nhánh.

**Phụ thuộc:** P0-T1.  
**File:** `hooks/llm/useChatLLM.ts`, `hooks/llm/useSessionControls.ts`, `services/pipeline/prepare/chat_request.service.ts`, `services/file_upload.service.ts`.

**Hiện trạng:** controller được tạo sau `prepareRequestData`; upload fetch không nhận signal; Stop chỉ abort controller đang có.  
**Đích:** một operation signal bao trùm upload đến stream; Stop không thể để operation cũ tiếp tục gửi backend.

**Các bước:**
1. Tạo controller/operation ID trước `prepareRequestData`.
2. Truyền signal vào `prepareRequestData`, `uploadLocalFiles`, `createFileUploader`.
3. Xử lý AbortError riêng, không hiển thị như lỗi API thông thường.
4. Kiểm tra operation còn active sau mỗi bước await trước khi bắt đầu bước tiếp theo.
5. Bổ sung timeout upload; dọn state/controller đúng một lần.

**Không được:** tạo controller mới sau Stop cho cùng operation; không retry upload không idempotent khi chưa xác minh backend.  
**Kiểm chứng trước khi sửa:** caller upload, trạng thái processing, nút Stop, và contract của backend upload.  
**Nghiệm thu:**
- [ ] Tự động: test upload bị abort và timeout.
- [ ] Thủ công: Stop khi upload chậm không tạo request `/v1/chat/accounts/messages` sau đó.

**Hoàn tác:** revert thay đổi signal propagation cùng nhau; không revert riêng một phía vì sẽ để hợp đồng signal dở dang.

### P1-T3: Dọn cấu hình khi xóa agent

**Giá trị:** không để model/account cũ gắn sang agent mới sử dụng lại ID.  
**Mức / Cỡ:** S2 / S · **Lỗi:** F-003 · **INV:** INV-03  
**Quy tắc:**
- `BUG-08`: Trạng thái cũ: closure, cache, bản sao không cập nhật.
- `STA-01`: Mỗi trạng thái có một chủ sở hữu.
- `STA-03`: Chuyển trạng thái hợp lệ được thể hiện tường minh.

**Phụ thuộc:** P0-T1.  
**File:** `stores/workflow.store.ts`, `blocks/create-agent/create-agent.executor.ts`, `blocks/delete-agent/delete-agent.executor.ts`, `components/chatheader/StatsRow.tsx`.

**Hiện trạng:** `removeAgent` không xóa configs; create agent có thể tái sử dụng ID đã xóa và đọc cấu hình tồn dư.  
**Đích:** policy cấu hình sau delete rõ ràng và nhất quán cho cả delete thành công và rollback create thất bại.

**Các bước:**
1. Xác nhận config có được giữ lại có chủ đích hay không.
2. Nếu không, xóa `configs[agentId]` trong `removeAgent` cùng các state thuộc vòng đời agent.
3. Xác định riêng chính sách `stats`, `activity`, `agentUsage` (không xóa lịch sử nếu dữ liệu đó được dùng làm usage history).
4. Đảm bảo persist lưu state đã dọn.

**Không được:** xóa lịch sử usage theo conversation nếu chưa xác định chính sách lưu lịch sử.  
**Kiểm chứng trước khi sửa:** tạo agent, gán account/model, delete, recreate cùng ID và kiểm tra store/localStorage.  
**Nghiệm thu:**
- [ ] Tự động: test `removeAgent` xóa đúng config theo policy.
- [ ] Thủ công: agent mới cùng ID không tự nhận account/model cũ.

**Hoàn tác:** revert store cleanup nếu phát hiện cấu hình cần được phục hồi; khi đó thiết kế lại cơ chế archive config có khóa riêng.

### P1-T4: Chặn polling browser trùng và response stale

**Giá trị:** Browser warning/ready phản ánh model/account hiện tại, không tạo request thừa.  
**Mức / Cỡ:** S2 / M · **Lỗi:** F-004 · **INV:** INV-04  
**Quy tắc:**
- `CCY-01`: Không race condition trên trạng thái chia sẻ.
- `CCY-03`: Có huỷ, timeout; kết quả cũ không đè kết quả mới.
- `INT-04`: Kết nối, file, tiến trình, listener được giải phóng ở mọi nhánh.

**Phụ thuộc:** P0-T1.  
**File:** `hooks/api/useBrowserSession.ts`.

**Hiện trạng:** hai check ban đầu, interval 5 giây không single-flight, response không kiểm tra account/model generation.  
**Đích:** một polling loop, một request active cho một định danh account/model, response stale bị bỏ.

**Các bước:**
1. Loại bỏ một trong hai lần check ban đầu.
2. Dùng in-flight guard hoặc AbortController để không chồng request.
3. Tăng request generation khi model/account/API URL thay đổi.
4. Chỉ áp dụng response nếu generation và account/model vẫn khớp.
5. Cleanup timer và request khi unmount.

**Không được:** giữ response cũ làm trạng thái của account mới.  
**Kiểm chứng trước khi sửa:** xác minh polling có bắt buộc chạy cả khi provider không phải `zai-browser` không.  
**Nghiệm thu:**
- [ ] Tự động: mock response trả về đảo thứ tự khi đổi account.
- [ ] Thủ công: mount chỉ gọi một request ban đầu; request chậm không tăng số request đồng thời.

**Hoàn tác:** revert riêng hook này; không cần migrate state persisted.

### P2-T1: Cleanup `run_command` trên mọi nhánh kết thúc

**Giá trị:** không tích lũy map entry hoặc kết quả mồ côi sau completion/timeout/cancel.  
**Mức / Cỡ:** S3 / S · **Lỗi:** F-005 · **INV:** —  
**Quy tắc:**
- `INT-04`: Kết nối, file, tiến trình, listener được giải phóng ở mọi nhánh.
- `CCY-05`: Thao tác lặp lại không gây tác dụng nhân đôi.

**Phụ thuộc:** P0-T1.  
**File:** `agents/tools/run-command/run-command.executor.ts`, `hooks/tools/useToolHostEvents.ts`.

**Hiện trạng:** timestamp không được xóa ở early-result và watchdog path; event đến sau watchdog có thể được thêm vào early result map mà không có consumer đang chờ.  
**Đích:** cleanup map rõ ràng, nhất quán, không xóa nhầm event thuộc action còn sống.

**Các bước:**
1. Liệt kê lifecycle action: posted, terminal-created, resolver-registered, completed, early-result, timed-out, cancelled.
2. Tạo cleanup path idempotent cho `commandStartTimes`, `pendingToolResolvers`, `earlyCommandResults`, `terminalToActionMap`.
3. Đặt TTL/loại bỏ event đến sau timeout theo contract của host.
4. Bảo toàn output cuối nếu terminalOutput đến trước commandExecuted.

**Không được:** đóng terminal đang chạy khi watchdog chỉ ngừng chờ; hiện comment nêu rõ process có thể vẫn chạy sau 15 phút.  
**Kiểm chứng trước khi sửa:** kiểm tra thứ tự event thực tế `runCommandResult`, `terminalOutput`, `commandExecuted`.  
**Nghiệm thu:**
- [ ] Tự động: test event đến sớm, event đúng hạn, timeout rồi event đến muộn, cancel.
- [ ] Thủ công: sau mỗi nhánh kết thúc, các map không giữ entry không còn hiệu lực.

**Hoàn tác:** revert cleanup logic nếu làm rơi output; giữ test lifecycle để tái hiện.

### P2-T2: Tách sessionStorage khỏi restore computation

**Giá trị:** phép biến đổi restore/revert thuần có thể dùng độc lập; storage có biên lỗi rõ.  
**Mức / Cỡ:** S3 / S · **Lỗi:** F-007 · **INV:** —  
**Quy tắc:**
- `FUN-08`: Logic thuần tách khỏi side effect.
- `SOL-02`: Không trộn nghiệp vụ, I/O, định dạng hiển thị và điều phối trong một chỗ.
- `ERR-02`: Bắt lỗi ở nơi xử lý được; không bắt quá rộng.

**Phụ thuộc:** P0-T1.  
**File:** `services/conversation_restore.service.ts`, `hooks/conversation/useConversationRestore.ts` và mọi caller của `readRevertParent`/`writeRevertParent`.

**Hiện trạng:** file có pure transformations lẫn trực tiếp `sessionStorage` access.  
**Đích:** phần storage nằm ở adapter có thể thay thế/kiểm tra; phần restore computation không chạm browser global.

**Các bước:**
1. Grep toàn repository mọi caller hai hàm storage.
2. Tạo adapter riêng cạnh restore service.
3. Chuyển dependency storage vào nơi điều phối restore/revert.
4. Cập nhật header/docstring theo trách nhiệm thật.

**Không được:** thay đổi key lưu `zen-revert-parent:<conversationId>` hoặc định dạng dữ liệu đang lưu.  
**Kiểm chứng trước khi sửa:** xác nhận thời điểm read/write và ý nghĩa null/empty.  
**Nghiệm thu:**
- [ ] Tự động: test pure computation không cần sessionStorage.
- [ ] Thủ công: revert/restore vẫn giữ parent message ID qua reload theo hành vi hiện tại.

**Hoàn tác:** chuyển caller về facade tương thích cũ, không đổi storage key.

### P3-T1: Co-locate hook chỉ phục vụ một view

**Giá trị:** giảm file hook cấp chung không có consumer độc lập thứ hai, giữ logic sát nơi thay đổi.  
**Mức / Cỡ:** S3 / M · **Lỗi:** F-006 (hooks) · **INV:** —  
**Quy tắc:**
- `STR-11`: File trong `hooks`, `utils`, `constants`, `stores`, `services`, `types` chỉ tồn tại khi có từ 2 nơi độc lập dùng. Một nơi dùng thì khai báo tại nơi đó.
- `COH-04`: Thứ chỉ một nơi khác dùng thì về nơi đó; không ai dùng thì xoá.
- `COH-05`: File chỉ còn một thứ không khớp tên thì đổi tên hoặc gộp.

**Phụ thuộc:** P0-T1.  
**File:** `hooks/messages/useConversationTokenStats.ts`, `hooks/messages/useConversationTokenPeak.ts`, `hooks/messages/useConversationFileStats.ts`, `hooks/tools/useToolGroupState.ts`, `hooks/tools/useSlowTools.ts` và năm consumer đã liệt kê tại F-006.

**Hiện trạng:** mỗi hook trong danh sách có một consumer nội bộ.  
**Đích:** logic riêng của một consumer nằm ngay trong file consumer hoặc feature-local cùng cấp; không tạo thêm abstraction tổng quát.

**Các bước:**
1. Xác nhận lại consumer count toàn repository, gồm barrel/dynamic import.
2. Gộp `useConversationTokenStats` vào `ChatHeader`.
3. Co-locate `useConversationTokenPeak` trong feature header mà vẫn giữ ranh giới effect rõ.
4. Co-locate `useConversationFileStats` trong `useChatSession`.
5. Co-locate `useToolGroupState` và `useSlowTools` với component tương ứng.
6. Chỉ giữ file hook độc lập khi có consumer thứ hai hoặc lifecycle abstraction có lý do cụ thể được ghi rõ.

**Không được:** ép logic dài vào component nếu làm giảm cohesion; không đổi công thức token/file stats.  
**Kiểm chứng trước khi sửa:** kiểm tra toàn bộ callsite và thứ tự hook React.  
**Nghiệm thu:**
- [ ] Tự động: type-check/build.
- [ ] Thủ công: thống kê token, peak, file changes, slow tool warning và file group stats không đổi.

**Hoàn tác:** khôi phục từng hook độc lập nếu component trở nên quá lớn hoặc hook lifecycle cần ranh giới riêng; ghi lý do ngoại lệ.

### P3-T2: Chuyển diff util về replace-in-file feature

**Giá trị:** tránh đặt thuật toán chỉ phục vụ một tool vào namespace `utils` tổng quát.  
**Mức / Cỡ:** S3 / S · **Lỗi:** F-006 (`diff.util.ts`) · **INV:** —  
**Quy tắc:**
- `UTL-02`: Được từ 2 nơi độc lập dùng; một nơi dùng thì chuyển về nơi đó.
- `UTL-03`: Chỉ phục vụ một nghiệp vụ thì nằm trong nghiệp vụ đó.
- `STR-02`: Code nằm cạnh nơi dùng.

**Phụ thuộc:** P0-T1.  
**File:** `utils/diff.util.ts`, `agents/tools/replace-in-file/replace-in-file.renderer.tsx`.

**Hiện trạng:** static search trong snapshot chỉ thấy consumer replace-in-file renderer.  
**Đích:** thuật toán diff nằm trong feature/tool sở hữu nó; tên file mô tả đúng chức năng cụ thể.

**Các bước:**
1. Grep toàn repository các export của `diff.util.ts`.
2. Chuyển module vào `agents/tools/replace-in-file/`.
3. Sửa import và cập nhật tên theo idiom hiện tại.
4. Xóa file cũ sau khi grep không còn reference.

**Không được:** thay đổi thuật toán diff hoặc output format trong task di chuyển.  
**Kiểm chứng trước khi sửa:** xác minh không có dynamic import hoặc external path consumer.  
**Nghiệm thu:**
- [ ] Tự động: type-check/build.
- [ ] Thủ công: replace-in-file renderer hiển thị cùng kết quả diff trước/sau.

**Hoàn tác:** đưa file về path cũ nếu consumer ngoài snapshot phụ thuộc trực tiếp.

### P3-T3: Co-locate workspace type với hook

**Giá trị:** giảm type file chỉ có một consumer và không phải API domain độc lập.  
**Mức / Cỡ:** S3 / S · **Lỗi:** F-006 (`workspace.types.ts`) · **INV:** —  
**Quy tắc:**
- `TYP-01`: Kiểu đúng domain; chỉ một file dùng thì khai tại đó.
- `STR-11`: File trong `hooks`, `utils`, `constants`, `stores`, `services`, `types` chỉ tồn tại khi có từ 2 nơi độc lập dùng. Một nơi dùng thì khai báo tại nơi đó.

**Phụ thuộc:** P0-T1.  
**File:** `types/chat/workspace.types.ts`, `hooks/workspace/useWorkspaceData.ts`.

**Hiện trạng:** type `WorkspaceItem` chỉ được useWorkspaceData dùng trong snapshot.  
**Đích:** type nội bộ ở cùng nơi khai báo/consumer; giữ public hook return contract.

**Các bước:**
1. Kiểm tra consumer ngoài snapshot của `WorkspaceItem`.
2. Nếu chỉ có một consumer, chuyển type vào `useWorkspaceData.ts`.
3. Xóa file type cũ khi không còn import.

**Không được:** đổi shape của `WorkspaceItem` hoặc type của dữ liệu host trả về.  
**Kiểm chứng trước khi sửa:** grep toàn repository và kiểm tra type inference tại consumer của `useWorkspaceData`.  
**Nghiệm thu:**
- [ ] Tự động: type-check.
- [ ] Thủ công: file/folder workspace vẫn nhận dữ liệu đúng.

**Hoàn tác:** phục hồi type file nếu có consumer độc lập cần dùng chung.

### P4-T1: Đổi tên confirm drawer theo trách nhiệm chung

**Giá trị:** tên phản ánh component xác nhận hành động, không gây hiểu sai về phạm vi.  
**Mức / Cỡ:** S4 / S · **Lỗi:** F-008 · **INV:** —  
**Quy tắc:**
- `NAM-01`: Tên file nói đúng nội dung hiện tại.
- `NAM-08`: Tên bộc lộ ý định; tránh viết tắt khó hiểu.
- `NAM-14`: Tên không nói dối về side effect, kiểu trả về, phạm vi.

**Phụ thuộc:** P0-T1.  
**File:** `components/DeleteAgentConfirmDrawer.tsx`, `components/ChatHeader.tsx`, `components/chatheader/StatsRow.tsx`.

**Hiện trạng:** cùng component dùng cho cả conversation delete và agent delete.  
**Đích:** tên tổng quát, rõ vai trò; không đổi UI/UX.

**Các bước:**
1. Chọn tên theo convention component trong repository.
2. Rename file/component.
3. Cập nhật toàn bộ import.
4. Grep tên cũ toàn repository.

**Không được:** chỉnh style, animation, copy text hoặc semantics xác nhận.  
**Kiểm chứng trước khi sửa:** tìm consumer bên ngoài snapshot và barrel export.  
**Nghiệm thu:**
- [ ] Tự động: type-check/build.
- [ ] Thủ công: xác nhận xóa conversation và xóa agent vẫn dùng đúng drawer.

**Hoàn tác:** rename ngược nếu import path cũ là public API không thể đổi.

### P4-T2: Xóa khai báo thừa đã xác minh

**Giá trị:** giảm nhiễu import/API; làm rõ callback thực sự được hỗ trợ.  
**Mức / Cỡ:** S4 / S · **Lỗi:** F-009 · **INV:** —  
**Quy tắc:**
- `CLN-02`: Biến, tham số, field, import, dependency thừa.
- `FUN-15`: Hàm chỉ chuyển tiếp mà không thêm giá trị thì bỏ.

**Phụ thuộc:** P0-T1.  
**File:** `ChatPanel.tsx`, `hooks/ui/useCollapseSections.ts`, `hooks/workspace/useWorkspaceData.ts`.

**Hiện trạng:** `messages`, hai import `useRef` là dư trong code đọc được; `handleBackToHome` chỉ chuyển tiếp đối số cho `onBack`; `onLoadConversation` chưa được dùng trong ChatPanel snapshot.  
**Đích:** bỏ phần thực sự không dùng; không âm thầm xóa API chưa xác minh.

**Các bước:**
1. Xóa `messages` destructuring.
2. Bỏ `useRef` khỏi hai import.
3. Xem xét truyền `onBack` trực tiếp thay `handleBackToHome` nếu type tương thích.
4. Chỉ xóa prop `onLoadConversation` sau khi grep toàn repository chứng minh không có consumer.

**Không được:** xóa prop trước khi xác minh public consumers.  
**Kiểm chứng trước khi sửa:** tìm mọi nơi render `ChatPanel` và mọi use `onLoadConversation`.  
**Nghiệm thu:**
- [ ] Tự động: lint/type-check.
- [ ] Thủ công: back-to-home vẫn truyền summary; callback API không bị mất nếu còn consumer.

**Hoàn tác:** phục hồi prop nếu consumer bên ngoài cần; các biến/import thừa có thể giữ nguyên nếu toolchain sinh false positive.

### P5-T1: Xử lý TODO và hoàn thành audit file còn thiếu

**Giá trị:** không để heuristic/parser TODO không rõ trạng thái và đảm bảo kết luận phản ánh toàn module.  
**Mức / Cỡ:** S3 / L · **Lỗi:** các điểm CLN-22/CẦN XÁC NHẬN · **INV:** —  
**Quy tắc:**
- `CLN-22`: TODO/FIXME có ngữ cảnh; liệt kê hết.
- `PRO-13`: Đã thấy một mẫu lỗi thì tìm tiếp toàn phạm vi và liệt kê đủ vị trí.
- `PRO-16`: Không suy đoán nội dung file chưa đọc hay kết quả lệnh chưa chạy.
- `PRO-22`: Không đọc hết được thì nói rõ đã đọc bao nhiêu và còn gì.

**Phụ thuộc:** P0-T1.  
**File:** `blocks/send-message/send-message.parser.ts`, `blocks/question/question.parser.ts`, `hooks/messages/useMessageActions.ts` và 251 file chưa đọc.

**Hiện trạng:** các file parser có comment `TODO(F-022)` về fallback; useMessageActions có TODO liên quan event `conversationReverted`.  
**Đích:** mỗi TODO có một trong các quyết định: sửa, giữ và giải thích, hoặc xóa sau kiểm chứng; toàn bộ 291 file được đọc trước khi chốt audit.

**Các bước:**
1. Truy toàn pipeline parser để xác định chính xác `inner` và `rawXml`.
2. Kiểm tra host event `conversationReverted`.
3. Đọc các file chưa đọc theo lô, ưu tiên đường thực thi tool và parser trước, sau đó component/service còn lại.
4. Cập nhật bảng độ phủ và giữ nguyên ID lỗi đã có.
5. Cập nhật nhóm quy tắc đạt/có lỗi/không áp dụng; không phát sinh lỗi chỉ để đủ số lượng.

**Không được:** xóa fallback regex chỉ dựa vào comment TODO hoặc suy đoán contract.  
**Kiểm chứng trước khi sửa:** kiểm thử input thực tế của JSON/XML parser và event host.  
**Nghiệm thu:**
- [ ] Tự động: lint/type-check và test các parser/event khi repository đầy đủ.
- [ ] Thủ công: không còn TODO vô chủ; các điểm chưa đủ bằng chứng tiếp tục ở CẦN XÁC NHẬN.

**Hoàn tác:** khôi phục TODO/fallback nếu chưa chứng minh được hành vi tương đương.
