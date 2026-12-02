import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export function createLovableAiGatewayProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "lovable-ai-gateway",
    baseURL: "https://example.invalid/v1",
    headers: {
      "Lovable-API-Key": apiKey,
    },
  });
}
