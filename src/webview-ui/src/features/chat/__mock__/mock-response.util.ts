import mockResponse from './mock-response.txt';

const MOCK_CHUNK_SIZE = 40;

export const hasMockResponse = (): boolean => mockResponse.trim().length > 0;

/** Trả về SSE Response giả khi mock-response.txt có nội dung, ngược lại null. */
export const getMockResponse = (): Response | null => {
  if (!hasMockResponse()) return null;
  const encoder = new TextEncoder();
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= mockResponse.length) {
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
        return;
      }
      const content = mockResponse.slice(offset, offset + MOCK_CHUNK_SIZE);
      offset += MOCK_CHUNK_SIZE;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
    },
  });
  return new Response(stream, { status: 200 });
};