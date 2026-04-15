import { test as base, APIRequestContext } from '@playwright/test'
import { askAssistant, sendMessageToAssistant, extractAnswerFromResponse } from '../helpers/api.helper'

// ─── API Client Type ──────────────────────────────────────────────────────
export class AssistantAPIClient {
  constructor(private request: APIRequestContext) {}

  /**
   * Send a question and get the answer in one go
   */
  async ask(question: string): Promise<string> {
    return askAssistant(this.request, question)
  }

  /**
   * Send a message and get the raw response (for advanced cases)
   */
  async send(content: string) {
    return sendMessageToAssistant(this.request, content)
  }

  /**
   * Extract answer from a response object
   */
  async extract(response: Awaited<ReturnType<APIRequestContext['post']>>) {
    return extractAnswerFromResponse(response)
  }
}

// ─── Fixture Types ────────────────────────────────────────────────────────
type APIFixtures = {
  assistantApi: AssistantAPIClient
}

// ─── Fixture Definitions ──────────────────────────────────────────────────
export const test = base.extend<APIFixtures>({
  assistantApi: async ({ request }, use) => {
    const client = new AssistantAPIClient(request)
    await use(client)
    // teardown: nothing special needed
  },
})

export { expect } from '@playwright/test'
