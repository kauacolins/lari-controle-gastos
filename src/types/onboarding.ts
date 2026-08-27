export type OnboardingStep =
  | 'ASK_NAME'
  | 'ASK_BANK'
  | 'SELECT_BANK'
  | 'ASK_CLOSING_DATE'
  | 'ASK_DUE_DATE'
  | 'ASK_LIMIT_CHOICE'
  | 'ASK_LIMIT_VALUE'
  | 'ASK_RESPONSIBLES'
  | 'ASK_RESPONSIBLE_LIMITS';

export type OnboardingMode = 'CADASTRO' | 'NOVO_CARTAO' | 'NOVO_LIMITE' | 'RESPONSAVEIS' | 'PERFIL';

export interface OnboardingResponsible {
  id: string;
  name: string;
}

export interface OnboardingData {
  mode?: OnboardingMode;
  bankId?: string;
  bankName?: string;
  bankUserId?: string;
  closingDay?: number;
  creditLimitId?: string;
  responsibles?: OnboardingResponsible[];
}
