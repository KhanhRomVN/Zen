/**
 * ------------------------------------------------------------------
 * Question Types
 * ------------------------------------------------------------------
 * Kiểu dữ liệu cho câu hỏi tương tác mà AI gửi tới người dùng và
 * câu trả lời tương ứng.
 *
 * Main types:
 * - QuestionType   : Loại câu hỏi (single/multi/text/confirm)
 * - Question       : Định nghĩa một câu hỏi
 * - QuestionAnswer : Câu trả lời cho một câu hỏi
 * ------------------------------------------------------------------
 */

// ─── Types ──────────────────────────────────────────────────────────────
export type QuestionType = 'single' | 'multi' | 'text' | 'confirm';

export interface Question {
  id: string;
  type: QuestionType;
  label: string;
  options?: string[];
}

export interface QuestionAnswer {
  questionId: string;
  value: string | string[] | boolean;
}