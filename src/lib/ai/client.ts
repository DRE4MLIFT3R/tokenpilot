export interface AIRequest {
  systemPrompt: string;
  userPrompt: string;
  signal: AbortSignal;
}

export interface AIProvider {
  name: string;
  model: string;

  generate(request: AIRequest): Promise<string>;
}