export interface DadosGastoExtraido {
  descricao: string;
  valor: number;
  parcelado: boolean;
  numeroParcelas?: number;
  assinatura: boolean;
  responsavel: string;
  banco: string;
}
