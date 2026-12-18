import { ConfigurationError, loadDotEnv, validateEnvironment } from "./src/env.mjs";

async function main() {
  loadDotEnv();
  validateEnvironment();
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || apiKey === "replace_me") {
    throw new ConfigurationError("AI service is not configured.");
  }
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const anthropic = new Anthropic({ apiKey });
  const msg = await anthropic.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 50,
    messages: [
      { role: "user", content: "Say exactly: The Opus API connection is working." }
    ],
  });

  console.log(msg.content[0].text);
}

main().catch((error) => {
  console.error(error instanceof ConfigurationError ? error.message : "AI connection check failed.");
  process.exitCode = 1;
});
