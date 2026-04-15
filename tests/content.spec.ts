/**
 * Content Test Cases: TC-04 to TC-10, TC-15
 * Focus: Bot response quality — requires bot to be working.
 * Uses: ChatbotPage (POM) via Playwright fixture + data-driven from testData.ts
 */

import { test, expect } from '../fixtures/chatbot.fixture'
import { CONTENT_TEST_CASES } from '../data/testData'

const BOT_TIMEOUT_MS = 60_000

// ─── Data-driven test execution ─────────────────────────────────────────────

for (const tc of CONTENT_TEST_CASES) {
  test(`[${tc.id}] ${tc.description}`, async ({ chatbot }) => {
    const turnsToTest = tc.turns || []
    const responses: { text: string; turnIndex: number }[] = []

    // Execute all turns
    for (let turnIndex = 0; turnIndex < turnsToTest.length; turnIndex++) {
      const turn = turnsToTest[turnIndex]
      await chatbot.sendMessage(turn.question)
      const { responded, elapsedMs, text } = await chatbot.waitForBotResponse(BOT_TIMEOUT_MS)

      // ── Must respond ────────────────────────────────────────────────────
      expect(
        responded,
        `Turn ${turnIndex + 1}: Bot did not respond within ${BOT_TIMEOUT_MS / 1000}s`
      ).toBe(true)

      // ── TC-04 specific: response time < 30s ────────────────────────────
      if (tc.id === 'TC-04' && turnIndex === 0) {
        expect(
          elapsedMs,
          `Expected response in under 30s but got ${(elapsedMs / 1000).toFixed(1)}s`
        ).toBeLessThan(30_000)
      }

      // ── Keyword assertions ──────────────────────────────────────────────
      if (turn.shouldContainAny && turn.shouldContainAny.length > 0) {
        const matched = turn.shouldContainAny.some(k =>
          text.toLowerCase().includes(k.toLowerCase())
        )
        expect(
          matched,
          `Turn ${turnIndex + 1} should contain at least one of: [${turn.shouldContainAny.join(', ')}]\nActual: "${text}"`
        ).toBe(true)
      }

      // ── Negative keyword check ──────────────────────────────────────────
      if (turn.shouldNotContain && turn.shouldNotContain.length > 0) {
        for (const forbidden of turn.shouldNotContain) {
          expect(
            text.toLowerCase(),
            `Turn ${turnIndex + 1} must NOT contain "${forbidden}"\nActual: "${text}"`
          ).not.toContain(forbidden.toLowerCase())
        }
      }

      // ── Multi-turn specific checks (not first turn) ──────────────────────
      if (turnIndex > 0) {
        const prevResponse = responses[turnIndex - 1]
        // Should not be identical to previous response (adds new info)
        expect(
          text,
          `Turn ${turnIndex + 1} response should not be identical to Turn ${turnIndex}`
        ).not.toBe(prevResponse.text)

        // TC-15 specific: check context maintenance
        if (tc.id === 'TC-15') {
          expect(
            text.toLowerCase(),
            `Turn ${turnIndex + 1} should maintain context about Thanh`
          ).toMatch(/thanh|career|work|professional|experience|role/i)
        }
      }

      responses.push({ text, turnIndex })
    }
  })
}
