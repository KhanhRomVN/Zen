/**
 * ------------------------------------------------------------------
 * Use Question Draft
 * ------------------------------------------------------------------
 * Quản lý state draft/navigation của luồng câu hỏi phân trang (QuestionBlock).
 *
 * Main features:
 * - useQuestionDraft : Hook state + handlers cho answers, điều hướng, summary mode
 * ------------------------------------------------------------------
 */

import { useState, useEffect, useRef, useMemo } from "react";
import type {
  Question,
  QuestionAnswer,
} from "@/features/chat/types/chat/message.types";
import { deriveQuestionDraft } from "@/features/chat/tools/question/question-draft.util";

interface UseQuestionDraftParams {
  questions: Question[];
  questionAnswers?: Record<string, QuestionAnswer>;
  disabled: boolean;
  onAnswer?: (questionId: string, value: string | string[] | boolean) => void;
  onAllAnswered?: (answers: Record<string, QuestionAnswer>) => void;
}

const LOG_PREFIX = "[Zen][QuestionAnswerBlock]";

export function useQuestionDraft({
  questions,
  questionAnswers,
  disabled,
  onAnswer,
  onAllAnswered,
}: UseQuestionDraftParams) {
  const questionIdsKey = useMemo(
    () =>
      questions
        .map((q) => q.id)
        .sort()
        .join(","),
    [questions],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswer>>({});
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string | string[]>
  >({});
  const [textInputs, setTextInputs] = useState<Record<string, string>>({});
  const [confirmValues, setConfirmValues] = useState<Record<string, boolean>>(
    {},
  );
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [multiCustomValues, setMultiCustomValues] = useState<
    Record<string, string>
  >({});
  const [isSummaryMode, setIsSummaryModeState] = useState(false);
  const isSummaryModeRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  const setIsSummaryMode = (value: boolean) => {
    isSummaryModeRef.current = value;
    setIsSummaryModeState(value);
  };

  // Must run BEFORE the init effect below so isSummaryMode is false
  // when questions don't match questionAnswers (e.g. next request)
  useEffect(() => {
    setIsSummaryMode(false);
    setAnswers({});
    setSelectedOptions({});
    setTextInputs({});
    setConfirmValues({});
    setCustomValues({});
    setMultiCustomValues({});
    setCurrentIndex(0);
    hasSubmittedRef.current = false;
  }, [questionIdsKey]);

  // Only apply answers that match current question IDs (ignore stale data from other requests)
  useEffect(() => {
    if (questionAnswers && Object.keys(questionAnswers).length > 0) {
      const draft = deriveQuestionDraft(questions, questionAnswers, LOG_PREFIX);
      if (!draft) {
        return;
      }

      setAnswers(draft.answers);
      setSelectedOptions(draft.selectedOptions);
      setTextInputs(draft.textInputs);
      setConfirmValues(draft.confirmValues);
      setCustomValues(draft.customValues);
      setMultiCustomValues(draft.multiCustomValues);
      setIsSummaryMode(true);
    }
  }, [questionAnswers, questions]);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] ?? null;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const isAllAnswered = isSummaryModeRef.current;
  const isLocked = disabled || isAllAnswered || !currentQuestion;

  const goPrev = () => setCurrentIndex(Math.max(0, currentIndex - 1));
  const goNext = () =>
    setCurrentIndex(Math.min(totalQuestions - 1, currentIndex + 1));

  const setTextInput = (qId: string, value: string) =>
    setTextInputs((prev) => ({ ...prev, [qId]: value }));

  const handleSingleSelect = (option: string) => {
    if (isLocked || !currentQuestion) return;
    const answer: QuestionAnswer = {
      questionId: currentQuestion.id,
      value: option,
    };
    setAnswers({ ...answers, [currentQuestion.id]: answer });
    setSelectedOptions((prev) => ({ ...prev, [currentQuestion.id]: option }));
    onAnswer?.(currentQuestion.id, option);
  };

  const handleMultiToggle = (option: string) => {
    if (isLocked || !currentQuestion) return;
    const currentSelected =
      (selectedOptions[currentQuestion.id] as string[]) || [];
    const newSelected = currentSelected.includes(option)
      ? currentSelected.filter((o) => o !== option)
      : [...currentSelected, option];
    setSelectedOptions({
      ...selectedOptions,
      [currentQuestion.id]: newSelected,
    });
  };

  const handleTextSubmit = () => {
    if (isLocked || !currentQuestion) return;

    const value = textInputs[currentQuestion.id] || "";
    if (value.trim().length === 0) return;

    const answer: QuestionAnswer = {
      questionId: currentQuestion.id,
      value: value.trim(),
    };
    const newAnswers = { ...answers, [currentQuestion.id]: answer };
    setAnswers(newAnswers);
    onAnswer?.(currentQuestion.id, value.trim());
    setTimeout(() => {
      if (currentIndex < totalQuestions - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        setIsSummaryMode(true);
        if (!hasSubmittedRef.current) {
          hasSubmittedRef.current = true;
          onAllAnswered?.(newAnswers);
        } else {
          console.warn(
            `[Zen][QuestionBlock] Blocked duplicate submission (handleTextSubmit)`,
          );
        }
      }
    }, 300);
  };

  const handleConfirm = (value: boolean) => {
    if (isLocked || !currentQuestion) return;
    const answer: QuestionAnswer = { questionId: currentQuestion.id, value };
    setAnswers({ ...answers, [currentQuestion.id]: answer });
    setConfirmValues({ ...confirmValues, [currentQuestion.id]: value });
    onAnswer?.(currentQuestion.id, value);
  };

  const handleSingleCustomChange = (qId: string, value: string) => {
    setCustomValues((prev) => ({ ...prev, [qId]: value }));

    if (value.trim()) {
      const fullValue = `Other: ${value.trim()}`;
      setSelectedOptions((prev) => ({ ...prev, [qId]: fullValue }));
      const answer: QuestionAnswer = { questionId: qId, value: fullValue };
      setAnswers((prev) => ({ ...prev, [qId]: answer }));
      onAnswer?.(qId, fullValue);
    } else {
      setSelectedOptions((prev) => {
        const newState = { ...prev };
        delete newState[qId];
        return newState;
      });
      setAnswers((prev) => {
        const newState = { ...prev };
        delete newState[qId];
        return newState;
      });
    }
  };

  const handleSingleCustomBlur = (qId: string, value: string) => {
    if (value.trim()) {
      const fullValue = `Other: ${value.trim()}`;
      const answer: QuestionAnswer = { questionId: qId, value: fullValue };
      setAnswers((prev) => ({ ...prev, [qId]: answer }));
      setSelectedOptions((prev) => ({ ...prev, [qId]: fullValue }));
      onAnswer?.(qId, fullValue);
    } else {
      setAnswers((prev) => {
        const newState = { ...prev };
        delete newState[qId];
        return newState;
      });
      setSelectedOptions((prev) => {
        const newState = { ...prev };
        delete newState[qId];
        return newState;
      });
    }
  };

  const handleMultiCustomChange = (qId: string, value: string) => {
    setMultiCustomValues((prev) => ({ ...prev, [qId]: value }));
    setSelectedOptions((prev) => {
      const others = ((prev[qId] as string[]) || []).filter(
        (opt) => !opt.startsWith("Other:"),
      );
      return {
        ...prev,
        [qId]: value.trim() ? [...others, `Other: ${value.trim()}`] : others,
      };
    });
  };

  const handleConfirmCustomChange = (qId: string, value: string) => {
    setCustomValues((prev) => ({ ...prev, [qId]: value }));

    if (value.trim()) {
      setConfirmValues((prev) => {
        const newState = { ...prev };
        delete newState[qId];
        return newState;
      });
    }
  };

  const skip = () => {
    if (isLocked) return;
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setIsSummaryMode(true);
      if (!hasSubmittedRef.current) {
        hasSubmittedRef.current = true;
        onAllAnswered?.(answers);
      }
    }
  };

  const advance = () => {
    let allAnswers = answers;

    if (currentQuestion?.type === "multi") {
      const selected = (selectedOptions[currentQuestion.id] as string[]) || [];
      if (selected.length > 0) {
        allAnswers = {
          ...answers,
          [currentQuestion.id]: { questionId: currentQuestion.id, value: selected },
        };
        setAnswers(allAnswers);
        onAnswer?.(currentQuestion.id, selected);
      }
    }

    if (currentQuestion?.type === "text") {
      const value = textInputs[currentQuestion.id] || "";
      if (value.trim().length > 0) {
        allAnswers = {
          ...answers,
          [currentQuestion.id]: {
            questionId: currentQuestion.id,
            value: value.trim(),
          },
        };
        setAnswers(allAnswers);
        onAnswer?.(currentQuestion.id, value.trim());
      }
    }

    if (currentQuestion?.type === "confirm") {
      const customValue = customValues[currentQuestion.id] || "";
      if (customValue.trim().length > 0) {
        const fullValue = `Ý kiến: ${customValue.trim()}`;
        allAnswers = {
          ...answers,
          [currentQuestion.id]: {
            questionId: currentQuestion.id,
            value: fullValue,
          },
        };
        setAnswers(allAnswers);
        onAnswer?.(currentQuestion.id, fullValue);
      }
    }

    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setIsSummaryMode(true);
      if (!hasSubmittedRef.current) {
        hasSubmittedRef.current = true;
        onAllAnswered?.(allAnswers);
      }
    }
  };

  return {
    currentIndex,
    currentQuestion,
    totalQuestions,
    isLastQuestion,
    isAllAnswered,
    isSummaryMode,
    answers,
    selectedOptions,
    textInputs,
    confirmValues,
    customValues,
    multiCustomValues,
    goPrev,
    goNext,
    skip,
    advance,
    setTextInput,
    handleSingleSelect,
    handleMultiToggle,
    handleTextSubmit,
    handleConfirm,
    handleSingleCustomChange,
    handleSingleCustomBlur,
    handleMultiCustomChange,
    handleConfirmCustomChange,
  };
}