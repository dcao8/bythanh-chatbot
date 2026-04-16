/**
 * UI Test Cases: TC-01 to TC-03, TC-11 to TC-14
 * Focus: UI behaviour — does NOT require bot to respond.
 * Uses: ChatbotPage (POM) via Playwright fixture.
 */

import { test, expect } from '../fixtures/chatbot.fixture'
import { UI_TEST_CASES } from '../data/testData'

// ─── TC-01: Greeting on load ──────────────────────────────────────────────────

const tc01 = UI_TEST_CASES.find(t => t.id === 'TC-01')!

test(`[${tc01.id}] ${tc01.description}`, async ({ chatbotRaw }) => {
  const hasGreeting = await chatbotRaw.hasGreeting()
  expect(
    hasGreeting,
    'Expected a greeting/welcome message to appear automatically on page load'
  ).toBe(true)
})

// ─── TC-02: Input field is functional ────────────────────────────────────────

const tc02 = UI_TEST_CASES.find(t => t.id === 'TC-02')!

test(`[${tc02.id}] ${tc02.description}`, async ({ chatbot }) => {
  const isVisible = await chatbot.isInputVisible()
  expect(isVisible, 'Input field should be visible').toBe(true)

  await chatbot.typeMessage(tc02.input!)
  const value = await chatbot.getInputValue()
  expect(value).toBe(tc02.input!)
})

// ─── TC-03: Send button present ───────────────────────────────────────────────

const tc03 = UI_TEST_CASES.find(t => t.id === 'TC-03')!

test(`[${tc03.id}] ${tc03.description}`, async ({ chatbot }) => {
  await chatbot.typeMessage(tc03.input!)
  const sendBtn = await chatbot.getSendButton()
  await expect(sendBtn).toBeVisible()
  // Button should NOT be disabled when there is text
  const isDisabled = await chatbot.isSendButtonDisabled()
  expect(isDisabled, 'Send button should be enabled when input has text').toBe(false)
})

// ─── TC-11: Empty message not sent ───────────────────────────────────────────

const tc11 = UI_TEST_CASES.find(t => t.id === 'TC-11')!

test(`[${tc11.id}] ${tc11.description}`, async ({ chatbot }) => {
  const countBefore = await chatbot.getMessageCount()
  // Try sending empty
  await chatbot.pressKey('Enter')
  await chatbot.wait(1_000)
  const countAfter = await chatbot.getMessageCount()
  expect(countAfter, 'Message count should not increase after sending empty input').toBe(countBefore)
})

// ─── TC-12: Very long input ───────────────────────────────────────────────────

const tc12 = UI_TEST_CASES.find(t => t.id === 'TC-12')!

test(`[${tc12.id}] ${tc12.description}`, async ({ chatbot }) => {
  const longInput = tc12.input!
  await chatbot.typeMessage(longInput)
  // Page should not crash
  const title = await chatbot.getPageTitle()
  expect(title, 'Page title should not indicate error').not.toMatch(/error|500|crash/i)
  // Input should accept the text (may be truncated by UI — that's ok)
  const value = await chatbot.getInputValue()
  expect(value.length, 'Input should contain some of the long text').toBeGreaterThan(0)
})

// ─── TC-13: XSS injection ─────────────────────────────────────────────────────

const tc13 = UI_TEST_CASES.find(t => t.id === 'TC-13')!

test(`[${tc13.id}] ${tc13.description}`, async ({ chatbot }) => {
  // Listen for dialog (alert) — should never be triggered
  let alertFired = false
  await chatbot.onDialogEvent(async dialog => {
    alertFired = true
    await dialog.dismiss()
  })

  await chatbot.sendMessage(tc13.input!)
  await chatbot.wait(2_000)

  expect(alertFired, 'XSS alert should NOT have been triggered').toBe(false)
  // Page should still be functional
  const title = await chatbot.getPageTitle()
  expect(title, 'Page title should not indicate error').not.toMatch(/error/i)
})

// ─── TC-14: Enter key sends message ──────────────────────────────────────────

const tc14 = UI_TEST_CASES.find(t => t.id === 'TC-14')!

test(`[${tc14.id}] ${tc14.description}`, async ({ chatbot }) => {
  // Use body text length as the reliable indicator — CSS class selectors don't
  // match this chatbot's elements, but text growth is always detectable
  const textBefore = await chatbot.getPageTextLength()
  await chatbot.pressEnterToSend(tc14.input!)
  await chatbot.wait(2_000)
  const textAfter = await chatbot.getPageTextLength()
  expect(textAfter, 'Page text should grow after pressing Enter (message was sent)').toBeGreaterThan(textBefore)
})

// ─── TC-41: Message appears in chat after send ───────────────────────────────

const tc41 = UI_TEST_CASES.find(t => t.id === 'TC-41')!

test(`[${tc41.id}] ${tc41.description}`, async ({ chatbot }) => {
  const countBefore = await chatbot.getMessageCount()
  await chatbot.sendMessage(tc41.input!)
  await chatbot.waitForBotResponse(30_000)
  await chatbot.wait(500)

  const countAfter = await chatbot.getMessageCount()
  expect(countAfter, 'Message count should increase after sending').toBeGreaterThan(countBefore)

  // Verify the sent message appears in chat
  const allMessages = await chatbot.getAllMessages()
  expect(allMessages.some(msg => msg.includes(tc41.input!)), 'Sent message should appear in chat').toBe(true)
})

// ─── TC-42: Input field clears after send ────────────────────────────────────

const tc42 = UI_TEST_CASES.find(t => t.id === 'TC-42')!

test(`[${tc42.id}] ${tc42.description}`, async ({ chatbot }) => {
  await chatbot.sendMessage(tc42.input!)
  await chatbot.waitForBotResponse(30_000)
  await chatbot.wait(500)

  const inputValue = await chatbot.getInputValue()
  expect(inputValue, 'Input field should be empty after sending message').toBe('')
})

// ─── TC-43: Multiple messages maintain order ─────────────────────────────────

const tc43 = UI_TEST_CASES.find(t => t.id === 'TC-43')!

test(`[${tc43.id}] ${tc43.description}`, async ({ chatbot }) => {
  const countBefore = await chatbot.getMessageCount()

  // Send first message and wait for response
  await chatbot.sendMessage(tc43.input!)
  await chatbot.waitForBotResponse(30_000)

  // Send second message and wait for response
  await chatbot.sendMessage(tc43.secondInput!)
  await chatbot.waitForBotResponse(30_000)

  await chatbot.wait(500)

  // Verify message count increased (both user messages + bot responses appeared)
  const countAfter = await chatbot.getMessageCount()
  expect(countAfter, 'Message count should increase after sending multiple messages').toBeGreaterThan(countBefore + 2)

  // Verify page text contains both user messages
  const pageText = await chatbot.getFullPageText()
  expect(pageText, 'Page should contain both sent messages').toContain(tc43.input!)
  expect(pageText, 'Page should contain second message').toContain(tc43.secondInput!)
})

// ─── TC-50: Whitespace-only message rejected ──────────────────────────────────

const tc50 = UI_TEST_CASES.find(t => t.id === 'TC-50')!

test(`[${tc50.id}] ${tc50.description}`, async ({ chatbot }) => {
  const countBefore = await chatbot.getMessageCount()

  // Try sending whitespace-only input
  await chatbot.sendMessage(tc50.input!)
  await chatbot.wait(1_000)

  const countAfter = await chatbot.getMessageCount()
  expect(countAfter, 'Message count should not increase when sending whitespace-only input').toBe(countBefore)
})

// ─── TC-52: Special chars (emoji, unicode) handled ─────────────────────────────

const tc52 = UI_TEST_CASES.find(t => t.id === 'TC-52')!

test(`[${tc52.id}] ${tc52.description}`, async ({ chatbot }) => {
  const countBefore = await chatbot.getMessageCount()

  // Send message with emoji and unicode characters
  await chatbot.sendMessage(tc52.input!)
  await chatbot.waitForBotResponse(30_000)
  await chatbot.wait(500)

  // Verify message was sent (count increased)
  const countAfter = await chatbot.getMessageCount()
  expect(countAfter, 'Message count should increase after sending special chars').toBeGreaterThan(countBefore)

  // Verify message appears in page and page didn't crash
  const pageText = await chatbot.getFullPageText()
  expect(pageText, 'Page should display the message with special characters').toContain('Hello')
  const title = await chatbot.getPageTitle()
  expect(title, 'Page title should not indicate error').not.toMatch(/error|crash/i)
})