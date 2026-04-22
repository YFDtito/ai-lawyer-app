import type { Bindings } from "../types";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function chat(
  env: Bindings,
  messages: ChatMessage[],
  opts: { stream?: boolean; max_tokens?: number } = {},
): Promise<Response | { response: string }> {
  return (await env.AI.run(env.CHAT_MODEL as any, {
    messages,
    stream: opts.stream ?? false,
    max_tokens: opts.max_tokens ?? 1024,
  })) as any;
}

export async function chatText(
  env: Bindings,
  messages: ChatMessage[],
  opts: { max_tokens?: number } = {},
): Promise<string> {
  const result = (await chat(env, messages, { ...opts, stream: false })) as {
    response: string;
  };
  return result.response ?? "";
}
