/**
 * API Test Cases: Test the assistant thread messages endpoint
 * Focus: Data-driven API tests with keyword validation
 * Uses: AssistantAPIClient fixture + data-driven tests from apiTestData
 */

import { test, expect } from '../fixtures/api.fixture'
import { API_TEST_CASES } from '../data/apiTestData'

// ─── Data-driven test execution ─────────────────────────────────────────────

for (const tc of API_TEST_CASES) {
  test(`[${tc.id}] ${tc.description}`, async ({ assistantApi }) => {
    // ─── Send question and get answer ──────────────────────────────────────────
    const answer = await assistantApi.ask(tc.question)

    // ─── Validate answer exists ────────────────────────────────────────────────
    expect(answer, 'Answer should not be empty').toBeTruthy()
    expect(answer.length > 0, 'Answer should contain text').toBe(true)

    // ─── Check for expected keywords ────────────────────────────────────────────
    const answerLower = answer.toLowerCase()
    const foundKeywords = tc.expectedKeywords.filter(k => answerLower.includes(k.toLowerCase()))

    expect(
      foundKeywords,
      `Answer should contain at least one of: [${tc.expectedKeywords.join(', ')}]\nActual: "${answer}"`
    ).not.toHaveLength(0)

    // ─── Check for forbidden keywords (if any) ────────────────────────────────
    if (tc.forbiddenKeywords && tc.forbiddenKeywords.length > 0) {
      for (const forbidden of tc.forbiddenKeywords) {
        expect(
          answerLower,
          `Answer must NOT contain "${forbidden}"\nActual: "${answer}"`
        ).not.toContain(forbidden.toLowerCase())
      }
    }

    // Log for debugging
    console.log(`✓ [${tc.id}] Answer received:`, answer.substring(0, 100) + '...')
  })
}
