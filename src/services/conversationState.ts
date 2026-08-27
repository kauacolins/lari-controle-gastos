import { Prisma } from '@prisma/client';
import prisma from '../db/prisma';
import { OnboardingData, OnboardingStep } from '../types/onboarding';

function toJson(data: OnboardingData): Prisma.InputJsonValue {
  return data as unknown as Prisma.InputJsonValue;
}

export interface ConversationState {
  step: OnboardingStep;
  data: OnboardingData;
}

export async function getConversationState(chatId: string): Promise<ConversationState | null> {
  const state = await prisma.conversationState.findUnique({ where: { chatId } });
  if (!state) return null;
  return { step: state.step as OnboardingStep, data: state.data as OnboardingData };
}

export async function startConversation(
  chatId: string,
  step: OnboardingStep,
  data: OnboardingData = {}
): Promise<void> {
  await prisma.conversationState.upsert({
    where: { chatId },
    create: { chatId, step, data: toJson(data) },
    update: { step, data: toJson(data) },
  });
}

export async function updateConversation(
  chatId: string,
  step: OnboardingStep,
  data: OnboardingData
): Promise<void> {
  await prisma.conversationState.update({ where: { chatId }, data: { step, data: toJson(data) } });
}

export async function clearConversation(chatId: string): Promise<void> {
  await prisma.conversationState.deleteMany({ where: { chatId } });
}
