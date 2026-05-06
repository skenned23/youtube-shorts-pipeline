#!/usr/bin/env node
/**
 * Usage: node generate-script.js <topic>
 *
 * Calls the Anthropic API to generate a YouTube Shorts hook + fact for the
 * given topic and prints JSON to stdout.
 *
 * Requires: ANTHROPIC_API_KEY environment variable
 */

import Anthropic from "@anthropic-ai/sdk";

const topic = process.argv[2];

if (!topic) {
  console.error("Usage: node generate-script.js <topic>");
  console.error('Example: node generate-script.js "the human brain"');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
  process.exit(1);
}

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a viral YouTube Shorts scriptwriter specializing in punchy educational content.

For a given topic, generate two things:

hook — A bold, scroll-stopping opener of UNDER 10 WORDS. It must trigger curiosity, disbelief, or urgency. Think: "This changes everything about how you sleep" or "99% of people get this completely wrong."

fact — A fascinating, specific fact in 1-2 sentences. Always choose the most counterintuitive or surprising angle. Include a concrete number, comparison, or consequence whenever possible.

Rules:
- Hook must be under 10 words
- Fact must be concrete, specific, and genuinely surprising
- Write for a general audience — zero jargon
- Do not use the topic word verbatim in the hook if you can avoid it`;

try {
  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 512,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        // Cache the stable system prompt across repeated calls
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: `Topic: ${topic}` }],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            hook: {
              type: "string",
              description: "Bold hook text, under 10 words",
            },
            fact: {
              type: "string",
              description: "Fascinating fact about the topic, 1-2 sentences",
            },
          },
          required: ["hook", "fact"],
          additionalProperties: false,
        },
      },
    },
  });

  const textBlock = response.content.find((b) => b.type === "text");

  if (!textBlock) {
    console.error("Error: No text content in response.");
    process.exit(1);
  }

  const result = JSON.parse(textBlock.text);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("Error: Invalid API key. Check your ANTHROPIC_API_KEY.");
  } else if (error instanceof Anthropic.RateLimitError) {
    console.error("Error: Rate limit hit. Wait a moment and try again.");
  } else if (error instanceof Anthropic.BadRequestError) {
    console.error(`Error: Bad request — ${error.message}`);
  } else if (error instanceof Anthropic.APIError) {
    console.error(`API error ${error.status}: ${error.message}`);
  } else {
    console.error("Unexpected error:", error.message);
  }
  process.exit(1);
}
