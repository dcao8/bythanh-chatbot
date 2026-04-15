/**
 * UI Test Cases: TC-01 to TC-03, TC-11 to TC-14
 * Focus: UI behaviour — does NOT require bot to respond.
 * Uses: ChatbotPage (POM) via Playwright fixture.
 *
 * Note: Using data-driven pattern to reduce code duplication.
 */

import { test, expect } from '../fixtures/chatbot.fixture'
import { UI_TEST_CASES } from '../data/testData'
import { ChatbotPage } from '../pages/ChatbotPage'

// ─── Test Implementations ──────────────────────────────────────────────────────

type TestImplementation = {
  [key: string]: (chatbot: ChatbotPage) => Promise<void>
}

const testImplementations: TestImplementation = {
  'TC-01': async (chatbot) => {
    const hasGreeting = await chatbot.hasGreeting()
    expect(
      hasGreeting,
      'Expected a greeting/welcome message to appear automatically on page load'
    ).toBe(true)
  },

  'TC-02': async (chatbot) => {
    const isVisible = await chatbot.isInputVisible()
    expect(isVisible, 'Input field should be visible').toBe(true)

    const tc02 = UI_TEST_CASES.find(t => t.id === 'TC-02')!
    await chatbot.typeMessage(tc02.input!)
    const value = await chatbot.getInputValue()
    expect(value).toBe(tc02.input!)
  },

  'TC-03': async (chatbot) => {
    const tc03 = UI_TEST_CASES.find(t => t.id === 'TC-03')!
    await chatbot.typeMessage(tc03.input!)
    const sendBtn = await chatbot.getSendButton()
    await expect(sendBtn).toBeVisible()
    const isDisabled = await chatbot.isSendButtonDisabled()
    expect(isDisabled, 'Send button should be enabled when input has text').toBe(false)
  },

  'TC-11': async (chatbot) => {
    const countBefore = await chatbot.getMessageCount()
    await chatbot.page.keyboard.press('Enter')
    await chatbot.page.waitForTimeout(1_000)
    const countAfter = await chatbot.getMessageCount()
    expect(countAfter, 'Message count should not increase after sending empty input').toBe(countBefore)
  },

  'TC-12': async (chatbot) => {
    const tc12 = UI_TEST_CASES.find(t => t.id === 'TC-12')!
    const longInput = tc12.input!
    await chatbot.typeMessage(longInput)
    await expect(chatbot.page).not.toHaveTitle(/error|500|crash/i)
    const value = await chatbot.getInputValue()
    expect(value.length, 'Input should contain some of the long text').toBeGreaterThan(0)
  },

  'TC-13': async (chatbot) => {
    const tc13 = UI_TEST_CASES.find(t => t.id === 'TC-13')!
    let alertFired = false
    chatbot.page.on('dialog', async dialog => {
      alertFired = true
      await dialog.dismiss()
    })

    await chatbot.sendMessage(tc13.input!)
    await chatbot.page.waitForTimeout(2_000)

    expect(alertFired, 'XSS alert should NOT have been triggered').toBe(false)
    await expect(chatbot.page).not.toHaveTitle(/error/i)
  },

  'TC-14': async (chatbot) => {
    const tc14 = UI_TEST_CASES.find(t => t.id === 'TC-14')!
    const textBefore = await chatbot.page.evaluate(() => document.body.innerText.length)
    await chatbot.pressEnterToSend(tc14.input!)
    await chatbot.page.waitForTimeout(2_000)
    const textAfter = await chatbot.page.evaluate(() => document.body.innerText.length)
    expect(textAfter, 'Page text should grow after pressing Enter (message was sent)').toBeGreaterThan(textBefore)
  },
}

// ─── Data-driven Test Execution ────────────────────────────────────────────────

// TC-01 uses chatbotRaw fixture (page opened but chat NOT triggered)
const tc01 = UI_TEST_CASES.find(t => t.id === 'TC-01')!
test(`[${tc01.id}] ${tc01.description}`, async ({ chatbotRaw }) => {
  await testImplementations['TC-01'](chatbotRaw)
})

// TC-02 to TC-03, TC-11 to TC-14 use chatbot fixture (page opened + chat ready)
const interactiveTests = UI_TEST_CASES.filter(tc => tc.id !== 'TC-01')
for (const tc of interactiveTests) {
  test(`[${tc.id}] ${tc.description}`, async ({ chatbot }) => {
    await testImplementations[tc.id](chatbot)
  })
}
