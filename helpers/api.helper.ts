import { APIRequestContext } from '@playwright/test'

// ─── API Configuration ─────────────────────────────────────────────────────
export const API_CONFIG = {
  baseUrl: 'https://bythanh.com',
  timeout: 60_000,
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
  maxRetries = 3,
  retryDelayMs = 500
) {
  let lastError: Error | null = null

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const responseText = await response.text()
      const lines = responseText.split('\n').filter(line => line.trim())

      let completedEvent: string | null = null

      for (const line of lines) {
        try {
          // Handle both formats: "data: {...}" and "{...}"
          let eventData = line
          if (line.startsWith('data:')) {
            eventData = line.substring(5).trim()
          }

          const parsed = JSON.parse(eventData)
          if (parsed.event === 'thread.message.completed') {
            completedEvent = eventData
            break
          }
        } catch {
          // Skip non-JSON lines
          continue
        }
      }

      if (!completedEvent) {
        // Debug: log what events we got
        const availableEvents = lines
          .map(line => {
            try {
              const data = line.startsWith('data:') ? line.substring(5).trim() : line
              const parsed = JSON.parse(data)
              return parsed.event || 'unknown'
            } catch {
              return null
            }
          })
          .filter(Boolean)

        const errorMsg =
          availableEvents.length > 0
            ? `Expected thread.message.completed but got: ${availableEvents.join(', ')}`
            : 'No events found in response'

        throw new Error(errorMsg)
      }

      const eventObj = JSON.parse(completedEvent)
      const messageContent = eventObj.data.content[0].text.value
      const answerObj = JSON.parse(messageContent)

      return answerObj.answer
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))

      // If last attempt or error is not about missing event, throw immediately
      if (attempt === maxRetries - 1) {
        throw lastError
      }

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, retryDelayMs))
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
