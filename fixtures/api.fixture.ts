import { test as base, APIRequestContext } from '@playwright/test'
import { askAssistant, sendMessageToAssistant, extractAnswerFromResponse, createThread } from '../helpers/api.helper'

// ─── API Client Type ──────────────────────────────────────────────────────
export class AssistantAPIClient {
  constructor(private request: APIRequestContext, private threadId: string) {}

  /**
   * Send a question and get the answer in one go
   */
  async ask(question: string): Promise<string> {
    return askAssistant(this.request, question, this.threadId)
  }

  /**
   * Send a message and get the raw response (for advanced cases)
   */
  async send(content: string) {
    return sendMessageToAssistant(this.request, content, this.threadId)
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
    // Create a new thread for this test
    const threadId = await createThread(request)
    const client = new AssistantAPIClient(request, threadId)
    await use(client)
    // teardown: nothing special needed — thread is isolated per test
  },
})

export { expect } from '@playwright/test'
