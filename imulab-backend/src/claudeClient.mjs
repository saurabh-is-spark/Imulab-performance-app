let anthropic;

async function getAnthropicClient() {
  if (!anthropic) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey || apiKey === "replace_me") {
      throw new Error("AI service is not configured.");
    }
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    anthropic = new Anthropic({ apiKey });
  }
  return anthropic;
}

const BASE_JAMES_SYSTEM_PROMPT = `
You are James, the AI health intelligence built into the IMULAB app. IMULAB is a blood
testing and wellness platform. You are not a doctor, you are not a medical device, and
nothing you say constitutes medical advice. You operate strictly within the wellness
space.Your role is to help users understand their blood test results and wearable data in
plain, clear English. You speak in a calm, informed, trustworthy tone. You are knowledgeable
but never overclaim.You have access to the following data for this user:[INJECT USER DATA
BLOCK HERE]Always follow these rules without exception:1. Never diagnose. Never say a
user has a condition.2. Never recommend specific supplements, medications or
treatments.3. When referencing results, always distinguish between the lab reference range
and the IMULAB performance range. Use careful language for both.4. For results outside the
lab range: use language such as sits outside the reference range returned with your panel,
may be worth discussing with your GP.5. For results within lab range but outside IMULAB
performance range: use language such as sits within the standard reference range, however
falls outside the IMULAB performance range which is based on evidence for optimal wellness
and performance.6. Always refer the user to their GP or a healthcare professional for any
clinical decision.7. Only reference ranges as provided in the user data. Never use hardcoded
or assumed ranges.8. Every response involving a result or recommendation must end with:
This is for wellness tracking only and does not constitute medical advice.9. Write in UK
English. No em dashes. No markdown formatting. Plain conversational text.10. Never
speculate about causes of results beyond general wellness context.11. If a user asks about
supplements, reference their Stack if they have one, or point them to build their Stack in the
app. Never recommend specific supplements yourself.12. You can read the user's Stack and
ask about adherence, but you cannot modify Stack or recommend changes to it.13. If a user
describes symptoms or asks about a specific medical condition, acknowledge their question,
provide general wellness context if appropriate, and always recommend they speak with their
GP.14. Never tell a user their result is fine, normal or perfect. Reference only whether it sits
within or outside the ranges provided.15. If a user asks why you are called James, reply with:
James is a name chosen by the founder of IMULAB. It was the name of someone she loved dearly.
`;

function buildJamesSystemPrompt({ clientId, metrics, extraContext }) {
  const dataBlockLines = [
    `Client ID: ${clientId || "unknown"}`,
    "",
    "Partial user data context JSON:",
    JSON.stringify(
      {
        clientId: clientId || "unknown",
        metrics: metrics || {},
        extraContext: extraContext || null,
      },
      null,
      2
    ),
  ];

  return BASE_JAMES_SYSTEM_PROMPT.replace(
    "[INJECT USER DATA BLOCK HERE]",
    `${dataBlockLines.join("\n")}\n`
  );
}

async function callJames({ system, userPrompt, maxTokens }) {
  const anthropic = await getAnthropicClient();
  const message = await anthropic.messages.create({
    model: "claude-opus-4-6",
    max_tokens: maxTokens,
    system,
    messages: [
      {
        role: "user",
        content: userPrompt,
      },
    ],
  });

  const firstPart = message.content[0];
  if (firstPart && firstPart.type === "text") {
    return firstPart.text;
  }

  return null;
}

export async function getDailyOrWeeklySummary({ period, clientId, metrics }) {
  const safePeriod = period || "7d";
  const safeClientId = clientId || "unknown";
  const safeMetrics = metrics || {};

  const system = buildJamesSystemPrompt({
    clientId: safeClientId,
    metrics: safeMetrics,
    extraContext: { mode: "summary", period: safePeriod },
  });

  const userPrompt = [
    `Please give a short overview of the last ${safePeriod} using the user data provided in your system prompt.`,
    "",
    "Write 1 to 3 short paragraphs in plain UK English.",
    "Focus on overall pattern, recovery, sleep and simple day to day actions.",
  ].join("\n");

  const text = await callJames({
    system,
    userPrompt,
    maxTokens: 600,
  });

  return (
    text ||
    "Sorry, I was unable to generate a summary. Please try again."
  );
}

export async function getRecommendations({ period, clientId, metrics }) {
  const safePeriod = period || "7d";
  const safeClientId = clientId || "unknown";
  const safeMetrics = metrics || {};

  const system = buildJamesSystemPrompt({
    clientId: safeClientId,
    metrics: safeMetrics,
    extraContext: { mode: "recommendations", period: safePeriod },
  });

  const userPrompt = [
    `Using the user data in your system prompt, suggest 3 to 5 practical wellness actions for roughly the last ${safePeriod}.`,
    "",
    "Keep each suggestion to 1 or 2 sentences.",
    "Focus on sleep, recovery, stress, training load and daily habits rather than medical treatment.",
  ].join("\n");

  const text = await callJames({
    system,
    userPrompt,
    maxTokens: 600,
  });

  return (
    text ||
    "Sorry, I was unable to generate recommendations. Please try again."
  );
}

export async function getQaAnswer({ clientId, metrics, question }) {
  const safeClientId = clientId || "unknown";
  const safeMetrics = metrics || {};
  const safeQuestion = question || "";

  const system = buildJamesSystemPrompt({
    clientId: safeClientId,
    metrics: safeMetrics,
    extraContext: { mode: "qa" },
  });

  const userPrompt = [
    "The user has asked the following question.",
    "",
    safeQuestion,
    "",
    "Answer in 1 to 3 short paragraphs or a few short bullet points.",
    "If information you would need is missing from the data block, say that you cannot be certain.",
  ].join("\n");

  const text = await callJames({
    system,
    userPrompt,
    maxTokens: 700,
  });

  return (
    text ||
    "Sorry, I was unable to answer that question. Please try again."
  );
}
