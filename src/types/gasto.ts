export interface DadosGastoExtraido {
  descricao: string;
  valor: number;
  parcelado: boolean;
  numeroParcelas?: number;
  responsavel: string;
  banco: string;
}
