/**
 * ------------------------------------------------------------------
 * Question Parser
 * ------------------------------------------------------------------
 * Parse nội dung tag question thành dữ liệu câu hỏi có cấu trúc.
 * Hỗ trợ schema cũ (mảng option) và schema mới (các phần tử <q>).
 *
 * Main functions:
 * - parseQuestion() : Trả về options, title, optional và danh sách questions
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type {
  Question,
  QuestionAnswer,
  QuestionType,
} from "../../types/chat/message.types";
import { decodeHtmlEntities } from "../../utils/html_entities_decoder.util";

// ─── Functions ──────────────────────────────────────────────────────────
/**
 * Parse question tag content into structured question data.
 * Supports both legacy (options array) and new (questions array with <q> elements) formats.
 */
export const parseQuestion = (
  innerContent: string,
): {
  options: string[];
  title?: string;
  optional?: boolean;
  questions?: Question[];
} => {
  const options: string[] = [];
  let title: string | undefined = undefined;
  const questions: Question[] = [];

  // Extract title if present (legacy)
  const titleMatch = /<question_title>([\s\S]*?)<\/question_title>/i.exec(
    innerContent,
  );
  if (titleMatch) {
    title = titleMatch[1].trim();
  }

  // Try to parse new schema with <q> elements
  let hasNewSchema = false;
  const content = innerContent || "";

  // Find all <q> tags
  let searchIndex = 0;
  while (searchIndex < content.length) {
    const qStart = content.indexOf("<q ", searchIndex);
    if (qStart === -1) break;

    let tagEnd = -1;
    let isSelfClosing = false;
    let i = qStart + 2;
    while (i < content.length) {
      if (content[i] === "<" && content[i + 1] === "/") break;
      if (content[i] === ">" && content[i - 1] === "/") {
        isSelfClosing = true;
        tagEnd = i;
        break;
      }
      if (content[i] === ">") {
        tagEnd = i;
        break;
      }
      i++;
    }

    if (tagEnd === -1) {
      searchIndex = qStart + 2;
      continue;
    }

    const openTag = content.substring(qStart, tagEnd + 1);
    const idMatch = openTag.match(/id="([^"]+)"/);
    const typeMatch = openTag.match(/type="([^"]+)"/);
    const doubleQuoteMatch = openTag.match(/label="([^"]*)"/);
    const singleQuoteMatch = openTag.match(/label='([^']*)'/);

    if (!idMatch || !typeMatch) {
      searchIndex = tagEnd + 1;
      continue;
    }

    hasNewSchema = true;
    const qId = idMatch[1].trim();
    const qType = typeMatch[1].trim() as QuestionType;

    // Extract and decode HTML entities in label
    let qLabel = doubleQuoteMatch
      ? doubleQuoteMatch[1].trim()
      : singleQuoteMatch
        ? singleQuoteMatch[1].trim()
        : `Question ${questions.length + 1}`;
    if (qLabel && qLabel !== `Question ${questions.length + 1}`) {
      qLabel = decodeHtmlEntities(qLabel);
    }

    let qInner = "";
    let closeTagEnd = tagEnd;

    if (!isSelfClosing) {
      const closeIndex = content.indexOf("</q>", tagEnd + 1);
      if (closeIndex !== -1) {
        qInner = content.substring(tagEnd + 1, closeIndex);
        closeTagEnd = closeIndex + 4;
      }
    } else {
      closeTagEnd = tagEnd + 1;
    }

    const qOptions: string[] = [];
    if (qInner.trim()) {
      const optionRegex = /<option>([\s\S]*?)<\/option>/gi;
      let optMatch;
      while ((optMatch = optionRegex.exec(qInner)) !== null) {
        if (optMatch[1].trim()) {
          qOptions.push(optMatch[1].trim());
        }
      }
    }

    const lacksOptions =
      (qType === "single" || qType === "multi") && qOptions.length < 2;

    // Thẻ chưa đóng là đang stream dở, chưa kết luận là thiếu option
    if (lacksOptions && !qInner && !isSelfClosing) {
      searchIndex = closeTagEnd;
      continue;
    }

    // Thiếu option thì hạ xuống câu trả lời tự do để agent không chờ vô hạn
    questions.push({
      id: qId,
      type: lacksOptions ? "text" : qType,
      label: qLabel,
      options: !lacksOptions && qOptions.length > 0 ? qOptions : undefined,
    });

    searchIndex = closeTagEnd;
  }

  // If no new schema found, fall back to legacy parsing
  if (!hasNewSchema) {
    const optionRegex = /<option>([\s\S]*?)<\/option>/gi;
    let optMatch;
    while ((optMatch = optionRegex.exec(innerContent)) !== null) {
      if (optMatch[1].trim()) {
        options.push(optMatch[1].trim());
      }
    }
  }

  // TODO(F-022): có thể luôn false vì chỉ nhận inner content; chưa đủ bằng chứng để xoá
  const openTag = innerContent.match(/<question[^>]*>/)?.[0] || "";
  const optional = /optional=["']true["']/i.test(openTag);

  return {
    options: options.length > 0 ? options : [],
    title,
    optional,
    ...(questions.length > 0 ? { questions } : {}),
  };
};

// ─── Functions ──────────────────────────────────────────────────────────
export const parseQuestionAnswerTag = (
  content: string,
): Record<string, QuestionAnswer> | null => {
  const regex = /<question-answer>([\s\S]*?)<\/question-answer>/i;
  const match = regex.exec(content);
  if (!match) return null;

  const innerContent = match[1].trim();
  const answers: Record<string, QuestionAnswer> = {};

  // "N. [id] answer"; tin nhắn cũ dạng "N. answer" lấy N làm questionId
  const lines = innerContent.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    const lineMatch = /^(\d+)\.\s*(?:\[([^\]\n]+)\](?:\s+|$))?(.*)$/.exec(trimmed);
    if (!lineMatch) continue;

    const questionId = lineMatch[2] ?? String(parseInt(lineMatch[1], 10));
    const answerText = lineMatch[3].trim();

    // Skip if empty answer (no value provided)
    if (!answerText) {
      continue;
    }

    // Keep answer as string - QuestionBlock will handle type conversion based on question type
    let parsedValue: string | string[] | boolean = answerText;

    // Only convert explicit "true"/"false" literals to boolean
    if (answerText.toLowerCase() === "true") {
      parsedValue = true;
    } else if (answerText.toLowerCase() === "false") {
      parsedValue = false;
    }
    // Note: "Yes" and "No" remain as strings
    // Note: Do NOT split by comma - QuestionBlock will handle multi-choice parsing

    answers[questionId] = {
      questionId,
      value: parsedValue,
    };
  }

  return Object.keys(answers).length > 0 ? answers : null;
};
