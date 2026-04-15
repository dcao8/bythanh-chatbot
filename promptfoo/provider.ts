/**
 * Promptfoo Custom Provider for bythanh.com chatbot
 *
 * Uses AssistantAPIClient to send requests directly via API.
 * No browser needed - much faster than UI-based approach.
 *
 * Run: npm run eval
 */

import { chromium, APIRequestContext } from '@playwright/test'
import { askAssistant, createThread } from '../helpers/api.helper'

// ─── API Request Context singleton ────────────────────────────────────────
// Reuse one request context across all concurrent test cases.
// Using a promise singleton avoids race conditions when maxConcurrency > 1.

let requestContextPromise: Promise<APIRequestContext> | null = null

async function getSharedRequestContext(): Promise<APIRequestContext> {
  if (!requestContextPromise) {
    requestContextPromise = (async () => {
      const browser = await chromium.launch({ headless: true })
      const context = await browser.newContext()
      return context.request
    })().catch((err) => {
      requestContextPromise = null
      throw err
    })
  }
  return requestContextPromise
}

// ─── Promptfoo Provider Interface ─────────────────────────────────────────────

export default class BythanhChatbotProvider {
  id() {
    return 'bythanh-chatbot-api'
  }

  async callApi(prompt: string) {
    try {
      // Support multi-turn conversations via JSON format
      // Single turn: just a string question
      // Multi-turn: JSON with { turns: [{ question: "...", expectedContains?: ["..."] }, ...] }
      let turns: Array<{ question: string; expectedContains?: string[] }> = []

      try {
        const parsed = JSON.parse(prompt)
        if (parsed.turns && Array.isArray(parsed.turns)) {
          turns = parsed.turns
        }
      } catch {
        // Not JSON, treat as single-turn question
        turns = [{ question: prompt }]
      }

      const request = await getSharedRequestContext()
      const threadId = await createThread(request)

      const turnResults: Array<{
        turn: number
        question: string
        response: string
        latencyMs: number
        success: boolean
      }> = []

      for (let i = 0; i < turns.length; i++) {
        const turn = turns[i]
        const startTime = Date.now()

        try {
          const answer = await askAssistant(request, turn.question, threadId)
          const latencyMs = Date.now() - startTime

          turnResults.push({
            turn: i + 1,
            question: turn.question,
            response: answer,
            latencyMs,
            success: true,
          })
        } catch (err) {
          const latencyMs = Date.now() - startTime
          turnResults.push({
            turn: i + 1,
            question: turn.question,
            response: `API error: ${err instanceof Error ? err.message : String(err)}`,
            latencyMs,
            success: false,
          })
          break // Stop on first failure
        }
      }

      // Format output for promptfoo assertions
      if (turnResults.length === 1) {
        // Single turn: return response directly for compatibility
        const result = turnResults[0]
        return {
          output: result.response,
          tokenUsage: {},
          metadata: {
            latencyMs: result.latencyMs,
            success: result.success,
            provider: 'api',
          },
        }
      } else {
        // Multi-turn: return all turns as structured output
        return {
          output: turnResults.map(r => `Turn ${r.turn}: ${r.response}`).join('\n\n---\n\n'),
          tokenUsage: {},
          metadata: {
            totalLatencyMs: turnResults.reduce((sum, r) => sum + r.latencyMs, 0),
            turns: turnResults,
            success: turnResults.every(r => r.success),
            provider: 'api',
          },
        }
      }
    } catch (err: unknown) {
      return {
        error: `Provider error: ${err instanceof Error ? err.message : String(err)}`,
        tokenUsage: {},
      }
    }
  }
}
