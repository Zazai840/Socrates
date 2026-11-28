/**
 * Session route: everything the browser needs to start a live voice session.
 *
 * Returns `{ signedUrl, systemPrompt, firstMessage }`. The signed URL comes
 * from ElevenLabs using the API key and Agent ID in server-side environment
 * variables; the key never leaves the server. The system prompt and first
 * message are read from `src/prompts/` on every request, so editing those
 * files changes the next session without a rebuild or a dashboard edit.
 *
 * Errors are `{ error, message }` with `message` fit to show on the page.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export type SessionResponse = {
  signedUrl: string;
  systemPrompt: string;
  firstMessage: string;
};

export type SessionError = {
  error: "missing_env" | "signed_url_failed" | "prompts_missing";
  message: string;
};

const SIGNED_URL_ENDPOINT =
  "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url";

const PROMPTS_DIR = path.join(process.cwd(), "src", "prompts");

function fail(status: number, body: SessionError): Response {
  console.error(`[session route] ${body.error}: ${body.message}`);
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function readPrompt(file: string): Promise<string> {
  return (await readFile(path.join(PROMPTS_DIR, file), "utf8")).trim();
}

export async function GET(): Promise<Response> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const missing = [
    !apiKey && "ELEVENLABS_API_KEY",
    !agentId && "ELEVENLABS_AGENT_ID",
  ].filter(Boolean);
  if (!apiKey || !agentId) {
    return fail(500, {
      error: "missing_env",
      message: `Live sessions are not set up: the server is missing ${missing.join(" and ")}. See .env.local.example.`,
    });
  }

  let systemPrompt: string;
  let firstMessage: string;
  try {
    [systemPrompt, firstMessage] = await Promise.all([
      readPrompt("system-prompt.md"),
      readPrompt("first-message.md"),
    ]);
  } catch (error) {
    return fail(500, {
      error: "prompts_missing",
      message: `Could not read the prompt files in src/prompts: ${String(error)}`,
    });
  }

  let res: Response;
  try {
    res = await fetch(
      `${SIGNED_URL_ENDPOINT}?agent_id=${encodeURIComponent(agentId)}`,
      { headers: { "xi-api-key": apiKey }, cache: "no-store" },
    );
  } catch (error) {
    return fail(502, {
      error: "signed_url_failed",
      message: `Could not reach ElevenLabs: ${String(error)}`,
    });
  }
  const data = (await res.json().catch(() => null)) as {
    signed_url?: unknown;
  } | null;
  if (!res.ok || typeof data?.signed_url !== "string") {
    return fail(502, {
      error: "signed_url_failed",
      message: `ElevenLabs refused the signed URL request (HTTP ${res.status}). Check the API key and Agent ID.`,
    });
  }

  const body: SessionResponse = {
    signedUrl: data.signed_url,
    systemPrompt,
    firstMessage,
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
