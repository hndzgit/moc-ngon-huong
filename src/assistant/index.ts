// src/assistant/index.ts
// Mộc Ngôn Hương — Client-Side Intelligent Tea Assistant Master Entry Point

import {
  ConversationContext,
  AssistantReply,
  ExtractedEntities,
} from './types';
import {
  classifyIntent,
  isCardStyleRefreshRequest,
  isExplicitProductRequest,
} from './intentClassifier';
import {
  createInitialContext,
  updateContextWithEntities,
  saveContextToStorage,
  loadContextFromStorage,
  clearContextStorage,
} from './conversationState';
import { composeResponse } from './responseEngine';
import type { SupportedLocale } from '../lib/locale';

export * from './types';
export * from './vietnameseUtils';
export * from './catalogKnowledge';
export * from './englishNlp';
export * from './synonyms';
export * from './intentClassifier';
export * from './conversationState';
export * from './recommendationEngine';
export * from './greetingCardEngine';
export * from './responseEngine';

export interface ProcessMessageResult {
  reply: AssistantReply;
  nextContext: ConversationContext;
}

/**
 * Main conversational assistant processor.
 * Runs 100% locally in the browser with ZERO external API calls and ZERO per-message server cost.
 */
export function processUserMessage(
  userQuery: string,
  currentContext: ConversationContext,
  cartSummary?: { totalQuantity: number; subtotal: number },
  locale: SupportedLocale = 'vi'
): ProcessMessageResult {
  const trimmed = (userQuery || '').trim();

  // Step 1: Intent & Entity Classification
  const { intent: classifiedIntent, entities } = classifyIntent(trimmed);

  // Multi-turn continuation: if user is in gift-card writing mode and supplies a recipient/occasion
  // without requesting a tea recommendation (e.g. "for my mom on her birthday" / "sinh nhật mẹ"),
  // keep routing in GIFT_CARD_WRITING so they get tailored card suggestions immediately.
  let intent = classifiedIntent;
  if (
    currentContext.lastIntent === 'GIFT_CARD_WRITING' &&
    classifiedIntent === 'RECOMMEND_PRODUCT' &&
    (entities.recipient || entities.occasion) &&
    !isExplicitProductRequest(trimmed, entities)
  ) {
    intent = 'GIFT_CARD_WRITING';
  }

  // Step 2: Handle clear context / reset
  let activeContext = currentContext;
  if (intent === 'CLEAR_CONTEXT') {
    activeContext = createInitialContext();
    clearContextStorage();
  }

  // Step 3: Update conversation context
  const nextContext = updateContextWithEntities(activeContext, entities, intent);

  // Manage card variation index for "Try another style" / "Đổi kiểu lời chúc"
  if (intent === 'GIFT_CARD_WRITING') {
    const targetChanged =
      (entities.recipient !== undefined && entities.recipient !== activeContext.recipient) ||
      (entities.occasion !== undefined && entities.occasion !== activeContext.occasion);
    if (isCardStyleRefreshRequest(trimmed) || (!targetChanged && activeContext.lastIntent === 'GIFT_CARD_WRITING')) {
      nextContext.cardVariantIndex = (activeContext.cardVariantIndex ?? 0) + 1;
    } else if (targetChanged) {
      nextContext.cardVariantIndex = 0;
    } else {
      nextContext.cardVariantIndex = activeContext.cardVariantIndex ?? 0;
    }
  }

  // If user asked "Bao nhiêu?" / "How much?" without mentioning a product, use the current active product
  if (intent === 'PRICE_INQUIRY' && !nextContext.selectedProductId) {
    if (nextContext.lastRecommendedProductIds && nextContext.lastRecommendedProductIds.length > 0) {
      nextContext.selectedProductId = nextContext.lastRecommendedProductIds[0];
    } else {
      nextContext.selectedProductId = 'buoi-an';
    }
  }

  // Step 4: Compose grounded response
  const reply = composeResponse(intent, nextContext, cartSummary, locale);

  // If products were recommended in the response, record their IDs in context
  if (reply.products && reply.products.length > 0) {
    nextContext.lastRecommendedProductIds = reply.products.map((p) => p.id);
    nextContext.selectedProductId = reply.products[0].id;
  }

  // Step 5: Record in history (capped at last 20 messages for memory efficiency)
  const updatedHistory = [
    ...(nextContext.history || []),
    { role: 'user' as const, text: trimmed },
    { role: 'assistant' as const, text: reply.text },
  ];
  if (updatedHistory.length > 20) {
    updatedHistory.splice(0, updatedHistory.length - 20);
  }
  nextContext.history = updatedHistory;

  // Persist in session storage
  saveContextToStorage(nextContext);

  return {
    reply,
    nextContext,
  };
}
