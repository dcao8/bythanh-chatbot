import { APIRequestContext } from '@playwright/test'

// ─── API Configuration ─────────────────────────────────────────────────────
export const API_CONFIG = {
  baseUrl: 'https://bythanh.com',
  timeout: 120_000, // 2 minutes for LLM response generation (increased from 60s for promptfoo eval)
  headers: {
    'accept': '*/*',
    'accept-language': 'en-US,en;q=0.9',
    'cache-control': 'no-cache',
    'content-type': 'application/json',
    'pragma': 'no-cache',
    'priority': 'u=1, i',
    'sec-ch-ua': '"Chromium";v="146", "Not-A.Brand";v="24", "Google Chrome";v="146"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"macOS"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    'user-agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36',
  },
}

// ─── Send Message to Assistant ────────────────────────────────────────────
export async function sendMessageToAssistant(
  request: APIRequestContext,
  content: string,
  threadId: string
) {
  const url = `${API_CONFIG.baseUrl}/api/assistants/threads/${threadId}/messages`

  const response = await request.post(url, {
    headers: {
      ...API_CONFIG.headers,
      'origin': API_CONFIG.baseUrl,
      'referer': `${API_CONFIG.baseUrl}/`,
    },
    data: JSON.stringify({ content }),
    timeout: API_CONFIG.timeout,
  })

  return response
}

// ─── Parse Response and Extract Answer ─────────────────────────────────────
export async function extractAnswerFromResponse(
  response: Awaited<ReturnType<APIRequestContext['post']>>,
  maxRetries = 5,
  retryDelayMs = 1000
) {
  let lastError: Error | null = null

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const responseText = await response.text()
      const lines = responseText.split('\n').filter(line => line.trim())

      let completedEvent: string | null = null
      let lastMessageEvent: string | null = null
      const events: string[] = []

      for (const line of lines) {
        try {
          // Handle both formats: "data: {...}" and "{...}"
          let eventData = line
          if (line.startsWith('data:')) {
            eventData = line.substring(5).trim()
          }

          const parsed = JSON.parse(eventData)
          events.push(parsed.event || 'unknown')

          // Look for completed event first
          if (parsed.event === 'thread.message.completed') {
            completedEvent = eventData
            break
          }
          // Fallback: capture last message event (may have partial content)
          if (parsed.event === 'thread.message.delta' || parsed.event === 'thread.message.created') {
            lastMessageEvent = eventData
          }
        } catch {
          // Skip non-JSON lines
          continue
        }
      }

      // Prioritize completed event, fallback to last message event
      const eventToUse = completedEvent || lastMessageEvent

      if (!eventToUse) {
        const errorMsg =
          events.length > 0
            ? `[Attempt ${attempt + 1}/${maxRetries}] Expected thread.message.completed but got: ${[...new Set(events)].join(', ')}`
            : 'No events found in response'

        throw new Error(errorMsg)
      }

      const eventObj = JSON.parse(eventToUse)

      // Extract message content based on event type
      let messageContent: string

      if (eventObj.event === 'thread.message.completed') {
        // Standard case: completed event has full message
        messageContent = eventObj.data.content[0].text.value
      } else if (eventObj.event === 'thread.message.delta' && eventObj.data.delta?.text?.value) {
        // Partial/streaming case: use delta text
        messageContent = eventObj.data.delta.text.value
        console.warn(`⚠️ Using partial response (thread.message.delta) - bot may still be generating`)
      } else if (eventObj.data?.content?.[0]?.text?.value) {
        // Fallback: try to extract from data structure
        messageContent = eventObj.data.content[0].text.value
      } else {
        throw new Error('Could not extract message content from event')
      }

      const answerObj = JSON.parse(messageContent)
      return answerObj.answer
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))

      // If last attempt, throw
      if (attempt === maxRetries - 1) {
        throw lastError
      }

      // Exponential backoff: 1s, 2s, 4s, 8s, 16s
      const exponentialDelay = retryDelayMs * Math.pow(2, attempt)
      await new Promise(resolve => setTimeout(resolve, exponentialDelay))
    }
  }

  throw lastError || new Error('Failed to extract answer from response')
}

// ─── Create New Thread ────────────────────────────────────────────────────
export async function createThread(request: APIRequestContext): Promise<string> {
  const response = await request.post(`${API_CONFIG.baseUrl}/api/assistants/threads`, {
    headers: {
      ...API_CONFIG.headers,
      'origin': API_CONFIG.baseUrl,
      'referer': `${API_CONFIG.baseUrl}/`,
    },
    data: JSON.stringify({}),
    timeout: API_CONFIG.timeout,
  })

  const data = await response.json()
  return data.threadId
}

// ─── Combined: Send Message and Extract Answer ────────────────────────────
export async function askAssistant(
  request: APIRequestContext,
  question: string,
  threadId: string
): Promise<string> {
  const response = await sendMessageToAssistant(request, question, threadId)
  const answer = await extractAnswerFromResponse(response)
  return answer
}
