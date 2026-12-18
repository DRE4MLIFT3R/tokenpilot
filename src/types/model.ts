export type Provider =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type ModelCategory = "flagship" | "mid" | "small";

export interface ModelPrice {
  id: string;
  name: string;
  provider: Provider;
  category: ModelCategory;
  inputPrice: number;
  outputPrice: number;
  cacheReadPrice?: number;
  cacheWritePrice?: number;
  sourceUrl: string;
  checkedAt: string;
  notes?: string;
}