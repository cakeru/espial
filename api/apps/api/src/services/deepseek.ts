import OpenAI from "openai";
import { env } from "../config";

let client: OpenAI | null = null;

function getClient() {
  if (!env.DEEPSEEK_API_KEY) return null;
  if (!client) {
    client = new OpenAI({
      apiKey: env.DEEPSEEK_API_KEY,
      baseURL: "https://api.deepseek.com",
    });
  }
  return client;
}

export async function chatWithDeepSeek(
  messages: { role: "user" | "assistant"; content: string }[],
  systemPrompt: string
): Promise<string> {
  const ai = getClient();
  if (!ai) return "The AI assistant is not configured yet. Please check back soon.";

  const completion = await ai.chat.completions.create({
    model: "deepseek-chat",
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    max_tokens: 600,
    temperature: 0.7,
  });

  return completion.choices[0]?.message?.content ?? "Sorry, I couldn't generate a response.";
}
