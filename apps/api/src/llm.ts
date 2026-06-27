import OpenAI from "openai";

let client: OpenAI | undefined;

function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
    client = new OpenAI({ apiKey });
  }
  return client;
}

const MODEL = "gpt-5-mini";

export async function callModel(
  messages: { role: "system" | "user"; content: string }[],
  schema: Record<string, unknown>,
): Promise<unknown> {
  const completion = await getClient().chat.completions.create({
    model: MODEL,
    messages,
    response_format: {
      type: "json_schema",
      json_schema: { name: "MapSpec", strict: true, schema },
    },
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Empty response from model");
  return JSON.parse(content);
}
