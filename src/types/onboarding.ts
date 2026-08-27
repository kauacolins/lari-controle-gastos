export type OnboardingStep =
  | 'ASK_NAME'
  | 'ASK_BANK'
  | 'ASK_CLOSING_DATE'
  | 'ASK_DUE_DATE'
  | 'ASK_LIMIT_CHOICE'
  | 'ASK_LIMIT_VALUE'
  | 'ASK_RESPONSIBLES'
  | 'ASK_RESPONSIBLE_LIMITS';

export interface OnboardingResponsible {
  id: string;
  name: string;
}

export interface OnboardingData {
  bankId?: string;
  bankName?: string;
  bankUserId?: string;
  closingDay?: number;
  creditLimitId?: string;
  responsibles?: OnboardingResponsible[];
}
