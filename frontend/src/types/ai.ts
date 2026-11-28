export interface AiChatMessage {
  role: "user" | "model";
  text: string;
}

export interface AiChatRecommendation {
  productId: number;
  matchScore: number;
  reason: string;
  highlights: string[];
}

export interface AiChatResponse {
  reply: string;
  quickReplies: string[];
  isReady: boolean;
  recommendations: AiChatRecommendation[];
  usedFallback?: boolean;
}

export interface AiCompareDeviceVerdict {
  productId: number;
  bestFor: string;
  score: number;
  pros: string[];
  cons: string[];
}

export interface AiCompareResponse {
  summary: string;
  winnerProductId: number | null;
  winnerReason: string;
  deviceVerdicts: AiCompareDeviceVerdict[];
  keyDifferences: string[];
  answerToUserFocus?: string | null;
  usedFallback?: boolean;
}
