# Phase 2 P0 Correctness: Test Scenarios

## P0-01: Timeout thực sự abort request

**Mô tả lỗi cũ**: Timeout gọi `config.abortSignal.dispatchEvent(new Event("abort"))` nên signal không chuyển sang aborted, request không bị hủy.

**Bước tái hiện thủ công**:
1. Mở conversation mới
2. Gửi request đến model/provider có network lag hoặc server chậm
3. Chờ 305 giây (FIRST_CHUNK_TIMEOUT_MS)
4. Quan sát request có bị abort không

**Hành vi mong đợi**:
- Request bị abort sau timeout
- Timer được cleanup trong finally block
- Không còn timer rò rỉ sau stream kết thúc/lỗi

**Hành vi cũ**:
- Request không abort, tiếp tục chờ response
- Timer có thể rò nếu stream lỗi trước khi clearTimeout

---

## P0-02: SSE buffer cuối được parse đầy đủ

**Mô tả lỗi cũ**: Buffer SSE cuối được parse SAU callbacks.onContent nên dòng data: không có newline cuối có thể mất, usage/metadata/error không được xử lý.

**Bước tái hiện thủ công**:
1. Gửi request đến provider trả SSE
2. Quan sát message cuối trong stream (đặc biệt message có usage/metadata)
3. Kiểm tra xem usage token có được cập nhật không
4. Kiểm tra message.conversationId, message.usage, message.thinking

**Hành vi mong đợi**:
- TextDecoder flush trước khi hoàn tất (decoder.decode(undefined, {stream:false}))
- Buffer cuối được parse TRƯỚC onContent callback cuối
- usage/metadata/thinking/continuing được xử lý đầy đủ
- Không mất dòng data: cuối

**Hành vi cũ**:
- Dòng data: cuối không có \n bị mất
- usage/metadata không được parse từ buffer cuối

---

## P0-03: Gỡ custom React.memo comparator

**Mô tả lỗi cũ**: Custom comparator bỏ sót props (onEditRequest, onRegenerateRequest, onRevertConversation, conversationId, singleLineReviewActions) nên callback cũ được giữ lại khi parent rerender.

**Bước tái hiện thủ công**:
1. Mở conversation A
2. Thực hiện hành động trigger parent rerender (đổi model, toggle setting)
3. Click Edit message → kiểm tra onEditRequest có được gọi với callback mới không
4. Chuyển sang conversation B
5. Click Edit message → phải gọi callback của conversation B, không phải A

**Hành vi mong đợi**:
- Component rerender khi props đổi thật (default shallow comparison)
- Callback luôn là phiên bản mới nhất từ parent
- Không còn stale closure

**Hành vi cũ**:
- Component không rerender khi callback đổi (custom comparator bỏ sót)
- Callback cũ được giữ lại, gây stale closure

---

## P0-04A: Side effect không còn trong state updater (useChatLLM handleSelectOption)

**Mô tả lỗi cũ**: setMessages updater đang gọi saveConversation, setTimeout, sendMessage nên state không thuần, khó debug và test.

**Bước tái hiện thủ công**:
1. Gửi request có question block
2. Click chọn option
3. Kiểm tra console log xem saveConversation có được gọi SAU setState không
4. Kiểm tra message mới có được gửi không

**Hành vi mong đợi**:
- setMessages updater thuần: chỉ trả state mới, không gọi side effect
- saveConversation, setTimeout, sendMessage chạy SAU setState
- isProcessingRef guard được giữ nguyên

**Hành vi cũ**:
- setMessages updater gọi side effect trong updater function
- State không thuần, khó test

---

## P0-04B: Side effect không còn trong state updater (hooks/handlers/useMessageHandlers handleStopGeneration)

**Mô tả lỗi cũ**: setMessages updater đang gọi saveConversation BÊN TRONG updater function nên state không thuần.

**Bước tái hiện thủ công**:
1. **Stop khi đang stream**: Gửi request dài, click Stop ngay khi stream đang chạy
   - Kiểm tra message cuối có `isCancelled=true`
   - Kiểm tra conversation được lưu đúng một lần với state mới (có isCancelled)
   - Load lại conversation (New Chat rồi History) → xác nhận isCancelled được persist

2. **Stop khi chưa có assistant message**: New Chat, chưa gửi message nào, click Stop
   - Kiểm tra không có error
   - Kiểm tra conversation không bị ghi đè (nếu có conversation cũ, vẫn còn nguyên)
   - Reload page, kiểm tra conversation cũ vẫn còn (không bị ghi đè bởi mảng rỗng)

3. **StrictMode (dev mode)**: Bật React StrictMode, gửi request, click Stop
   - Kiểm tra console log: saveConversation chỉ gọi 1 lần (không có duplicate)
   - Kiểm tra conversation file: chỉ có 1 lần write, không có race condition

4. **Click Stop nhiều lần**: Stream đang chạy, click Stop → Stop → Stop liên tiếp
   - Mỗi lần đều lưu đúng một lần
   - Message cuối chỉ có một `isCancelled: true` (không duplicate)

**Hành vi mong đợi**:
- Không có updater callback: `setMessages(updatedMessages)` với giá trị trực tiếp
- `updatedMessages` tính từ `props.messages` NGOÀI mọi updater
- `saveConversation(updatedMessages)` gọi trực tiếp trong handler, không qua updater, useEffect hay ref
- Nếu không có assistant message (`lastAssistantIdx === -1`): return sớm, không setState, không lưu
- Lưu đúng một lần mỗi khi Stop, StrictMode safe (setMessages với giá trị trực tiếp là idempotent)

**Hành vi cũ**:
- Lỗi ban đầu: setMessages updater gọi saveConversation BÊN TRONG (dòng 221)
- Rework 1: setTimeout(() => setMessages(cb với saveConversation), 0) - vẫn vi phạm (saveConversation trong updater callback)
- Rework 2: useEffect + cờ + messagesRef - vẫn vi phạm:
  - `messagesRef.current = updated` trong updater (ghi ref là side effect)
  - Khi `lastAssistantIdx === -1`, updater return prev nhưng `setShouldPersistAfterStop(true)` vẫn chạy → lưu `messagesRef.current = []` → ghi đè conversation
- Rework 3 (FINAL): tính từ props.messages ngoài updater, setMessages(value) trực tiếp, saveConversation(value) với cùng giá trị, return sớm nếu không có message → đúng 100%

---

## P0-04C: Side effect không còn trong state updater (useMessageHandlers markAction)

**Mô tả lỗi cũ**: setMessages updater đang gọi saveConversation khi markActionClicked/markActionFailed.

**Bước tái hiện thủ công**:
1. Gửi request có tool action
2. Click tool action
3. Kiểm tra message.clickedActions có được cập nhật không
4. Kiểm tra saveConversation có được gọi SAU setState không

**Hành vi mong đợi**:
- setMessages updater thuần
- saveConversation chạy SAU setState
- Đọc messages từ props, không từ prev callback

**Hành vi cũ**:
- setMessages updater gọi saveConversation trong updater function

---

## P0-04D: Side effect không còn trong state updater (useConversationRestore revert)

**Mô tả lỗi cũ**: setMessages updater đang gọi sessionStorage và ConversationCache.set.

**Bước tái hiện thủ công**:
1. Có conversation với nhiều message
2. Click Regenerate hoặc Edit message giữa conversation
3. Kiểm tra conversation có được revert đúng không
4. Kiểm tra sessionStorage và ConversationCache có được cập nhật SAU setState không

**Hành vi mong đợi**:
- setMessages updater thuần
- sessionStorage, ConversationCache.set chạy SAU setState
- Đọc messagesRef.current thay vì prev

**Hành vi cũ**:
- setMessages updater gọi side effect trong updater function

---

## P0-05: Edit message truyền đúng newContent, không fallback regenerate

**Mô tả lỗi cũ**: Luồng edit đang fallback sang regenerate(messageId) làm mất nội dung vừa sửa.

**Bước tái hiện thủ công**:
1. Có user message "hello world"
2. Click Edit, sửa thành "hello AI"
3. Click Send Edit (không revert)
4. Kiểm tra xem onEditRequest có được gọi với newContent="hello AI" không
5. Kiểm tra xem có fallback sang regenerate không (nếu không có onEditRequest)

**Hành vi mong đợi**:
- Nếu có onEditRequest: gọi onEditRequest(message.id, "hello AI", false)
- Nếu không có onEditRequest: show error "Edit không được hỗ trợ trong chế độ này", KHÔNG fallback sang regenerate

**Hành vi cũ**:
- Fallback sang regenerate(messageId) làm mất "hello AI"
- newContent không được truyền qua onEditRequest

---

## P0-06: useToolActions state reset theo conversationId

**Mô tả lỗi cũ**: clickedActions/failedActions/rejectedActions và triggeredIdsRef có thể rò từ conversation trước.

**Bước tái hiện thủ công**:
1. Mở conversation A, có tool action, click action
2. Chuyển sang conversation B (New Chat hoặc History)
3. Gửi request mới có tool action
4. Kiểm tra clickedActions có còn action id từ conversation A không

**Hành vi mong đợi**:
- clickedActions, failedActions, rejectedActions, triggeredIdsRef được reset khi conversationId đổi
- State không rò giữa các conversation

**Hành vi cũ**:
- State rò từ conversation trước
- Tool action từ conversation A vẫn còn trong state khi chuyển sang B

---

## P0-07: Restore request cũ không ghi đè conversation hiện tại

**Mô tả lỗi cũ**: Request restore cũ hoàn tất muộn có thể ghi đè conversation hiện tại.

**Bước tái hiện thủ công**:
1. Mở conversation A (request restore A được gửi)
2. Ngay lập tức chuyển sang conversation B (request restore B được gửi)
3. Response restore A về sau response restore B
4. Kiểm tra xem conversation hiện tại có bị ghi đè bởi data của A không

**Hành vi mong đợi**:
- loadRequestIdRef guard: chỉ commit kết quả nếu request id còn hiệu lực
- Response restore A bị bỏ qua vì loadRequestIdRef đã đổi sang B
- Listener được gỡ ở mọi nhánh (stale/lỗi/unmount)

**Hành vi cũ**:
- Response restore A ghi đè conversation B
- Race condition khi switch conversation nhanh

---

## P0-08: useChatSession memo dependency đầy đủ

**Mô tả lỗi cũ**: useMemo/useCallback dependency không đầy đủ (dùng .length làm identity của mảng, thiếu providerId/email/provider_id) nên memo stale.

**Bước tái hiện thủ công**:
1. Gửi request, nhận response
2. Sửa message cũ (edit in-place, không thay đổi .length)
3. Kiểm tra memoizedMessages có cập nhật không
4. Đổi model (đổi providerId nhưng giữ nguyên id)
5. Kiểm tra memoizedCurrentModel có cập nhật không

**Hành vi mong đợi**:
- memoizedMessages phụ thuộc messages (mảng), không phải .length
- memoizedCurrentModel phụ thuộc id, name, providerId
- memoizedCurrentAccount phụ thuộc id, email, provider_id
- memoizedToolOutputs phụ thuộc toolOutputs (object), không phải Object.keys().length

**Hành vi cũ**:
- Sửa message cũ không trigger memo update (vì .length không đổi)
- Đổi providerId không trigger memo update

---

## P0-09: Cache cập nhật đúng khi sửa message cũ

**Mô tả lỗi cũ**: messagesSignature chỉ dựa trên length, id message cuối, độ dài content cuối nên sửa message cũ hoặc cùng độ dài không cập nhật cache.

**Bước tái hiện thủ công**:
1. Có conversation với 3 message: user, assistant, user
2. Sửa message assistant (message giữa) in-place
3. Kiểm tra ConversationCache có cập nhật không (có thể kiểm tra bằng cách reload conversation)
4. Nếu không cập nhật: message cũ bị mất khi restore

**Hành vi mong đợi**:
- messagesRevisionRef tăng khi messages thực sự đổi (so sánh id, content, thinking)
- Cache cập nhật ngay khi messagesRevisionRef tăng
- Không còn dựa vào .length heuristic

**Hành vi cũ**:
- Sửa message cũ không trigger cache update (vì signature không đổi)
- Cache stale, restore conversation bị mất message mới sửa

---

## P0-10: questionAnswersStore dọn đồng bộ

**Mô tả lỗi cũ**: questionAnswersStore (module-level) không được dọn trong ConversationCache.delete, clear và LRU eviction.

**Bước tái hiện thủ công**:
1. Tạo >20 conversation (MAX_CACHE=20), mỗi conversation có question answer
2. Kiểm tra Object.keys(questionAnswersStore).length
3. Gọi ConversationCache.delete(conversationId) cho một conversation cũ
4. Kiểm tra questionAnswersStore có còn key của conversation đã xóa không
5. Gọi ConversationCache.clear()
6. Kiểm tra questionAnswersStore có được dọn sạch không

**Hành vi mong đợi**:
- ConversationCache.delete() dọn questionAnswersStore[conversationId]
- ConversationCache.clear() dọn toàn bộ questionAnswersStore
- LRU eviction (khi set conversation thứ 21) dọn questionAnswersStore của conversation bị evict

**Hành vi cũ**:
- questionAnswersStore rò, không được dọn khi conversation bị xóa/evict/clear
- Memory leak khi tạo nhiều conversation

---

## P0-11: Revert sequencing được tài liệu hóa

**Mô tả lỗi cũ**: Revert rồi gửi lại đang dựa vào setTimeout(100), nhưng host revert là fire-and-forget (không có event ack).

**Bước tái hiện thủ công**:
1. Có conversation với nhiều message
2. Click Edit message giữa conversation
3. Sửa nội dung, click Send Edit
4. Kiểm tra xem revert có hoàn tất trước khi sendMessage không
5. Kiểm tra xem có race condition không (message mới được gửi trước khi revert xong)

**Hành vi mong đợi** (sau khi xác minh host contract):
- Host revert là fire-and-forget (không có conversationReverted event với conversationId kèm theo)
- Code dùng setTimeout(500) làm best-effort sequencing
- Comment ghi rõ: "Host revert is fire-and-forget (no ack event). Use 500ms delay as best-effort sequencing."
- Comment TODO: "Request host to add 'conversationReverted' event with conversationId so we can wait for it."
- Nếu sau này host thêm event: đổi sang listen event với timeout fallback

**Hành vi cũ**:
- setTimeout(100) quá ngắn, không đủ cho revert hoàn tất
- Không có comment giải thích tại sao dùng delay
- Không có TODO yêu cầu host bổ sung event

**Kết quả xác minh** (ghi trong PHASE2_RESULT.md):
- Host gửi `conversationReverted` event (file revert_conversation.handler.ts dòng 167, 242)
- Event có conversationId kèm theo
- Nhưng webview listener đang kiểm tra `data.conversationId === currentConversationId` nên không thể dùng làm generic ack (vì có thể conversationId đã đổi khi event về)
- Decision: giữ setTimeout(500) best-effort, comment giải thích giới hạn, TODO yêu cầu host thêm requestId vào event để có thể match chính xác