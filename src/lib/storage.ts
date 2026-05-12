export interface AnswerRecord {
  uniqueId: string;
  selectedAnswer: number;
  correctAnswer: number;
  isCorrect: boolean;
  answeredAt: number;
}

export interface ProgressData {
  correct: string[];
  wrong: string[];
  lastWrongTime: Record<string, number>;
  answerHistory: AnswerRecord[];
  mode: "all" | "wrong";
}

const STORAGE_KEY = "maturitni-otazky-progress";

export function loadProgress(): ProgressData {
  if (typeof localStorage === "undefined") {
    return { correct: [], wrong: [], lastWrongTime: {}, answerHistory: [], mode: "all" };
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return { correct: [], wrong: [], lastWrongTime: {}, answerHistory: [], mode: "all" };
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { correct: [], wrong: [], lastWrongTime: {}, answerHistory: [], mode: "all" };
  }
}

export function saveProgress(data: ProgressData): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetProgress(): void {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
