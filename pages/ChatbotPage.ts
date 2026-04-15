import { Page, Locator } from '@playwright/test'

export class ChatbotPage {
  readonly page: Page

  // Selectors — update if website changes
  private readonly SELECTORS = {
    chatTrigger: '#robotContainer, [class*="robot_robotContainer"], [class*="chat-trigger"], [class*="chatbot-trigger"], button:has-text("Chat"), a:has-text("Chat now")',
    input: 'input[class*="chat_input"], input[type="text"], textarea, [contenteditable="true"], [placeholder*="message" i], [placeholder*="chat" i], [placeholder*="ask" i], [placeholder*="type" i]',
    sendBtn: '[class*="chat_button"], button[type="submit"], button:has-text("Send"), button:has-text("Gửi"), [aria-label*="send" i]',
    message: '[class*="assistantMessage"], [class*="chat_messages"] > div, [class*="message"], [class*="bubble"]',
    botMessage: '[class*="assistantMessage"]',
    waitingIndicator: '#waitingMessage, [class*="waitingMessage"]',
  } as const

  constructor(page: Page) {
    this.page = page
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Safely execute async function with fallback value on error
   */
  private async safeCheck<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn()
    } catch {
      return fallback
    }
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  async open() {
    await this.page.goto('/')
    await this.page.waitForLoadState('networkidle')
  }

  // ─── Chat Interaction ──────────────────────────────────────────────────────

  async openChat(): Promise<boolean> {
    // Check if chat input is already visible (chatbot embedded and auto-opened)
    const input = this.page.locator(this.SELECTORS.input).first()
    const alreadyOpen = await this.safeCheck(
      () => input.isVisible({ timeout: 3_000 }),
      false
    )
    if (alreadyOpen) return true

    // Try clicking the chat trigger to open the panel
    const trigger = this.page.locator(this.SELECTORS.chatTrigger).first()
    if (await this.safeCheck(
      () => trigger.isVisible({ timeout: 5_000 }),
      false
    )) {
      await trigger.click()
      // Wait for the chat input to appear (chat panel opened)
      await this.safeCheck(
        () => input.waitFor({ state: 'visible', timeout: 10_000 }),
        undefined
      )
      return true
    }
    return false   // chatbot may already be open
  }

  async getInputField(): Promise<Locator> {
    return this.page.locator(this.SELECTORS.input).first()
  }

  async getSendButton(): Promise<Locator> {
    return this.page.locator(this.SELECTORS.sendBtn).first()
  }

  async typeMessage(message: string) {
    const input = await this.getInputField()
    await input.waitFor({ state: 'visible', timeout: 10_000 })
    await input.fill(message)
  }

  async sendMessage(message: string) {
    await this.typeMessage(message)
    const send = await this.getSendButton()
    const sendVisible = await this.safeCheck(
      () => send.isVisible({ timeout: 3_000 }),
      false
    )
    if (sendVisible) {
      await this.safeCheck(
        () => send.click({ force: true }),
        undefined
      ).catch(() => this.page.keyboard.press('Enter'))
    } else {
      await this.page.keyboard.press('Enter')
    }
  }

  async pressEnterToSend(message: string) {
    await this.typeMessage(message)
    await this.page.keyboard.press('Enter')
  }

  // ─── Response Handling ─────────────────────────────────────────────────────

  /**
   * Wait for a bot response to appear.
   * Returns { responded: boolean, elapsedMs: number, text: string }
   */
  async waitForBotResponse(timeoutMs = 60_000): Promise<{ responded: boolean; elapsedMs: number; text: string }> {
    const start = Date.now()
    const textBefore = await this.page.evaluate(() => document.body.innerText)

    try {
      const countBefore = await this.page.locator(this.SELECTORS.botMessage).count()
      await this.waitForNewMessage(countBefore, textBefore.length, timeoutMs)

      const remainingMs = Math.max(timeoutMs - (Date.now() - start), 10_000)
      await this.waitForWaitingIndicatorToHide(remainingMs)

      const text = await this.waitForStableText(remainingMs, textBefore)
      const elapsedMs = Date.now() - start

      return { responded: true, elapsedMs, text }
    } catch {
      return { responded: false, elapsedMs: Date.now() - start, text: '' }
    }
  }

  /**
   * Wait until a new assistant message appears OR significant text growth
   */
  private async waitForNewMessage(
    countBefore: number,
    textLengthBefore: number,
    timeoutMs: number
  ): Promise<void> {
    await this.page.waitForFunction(
      ({ botSel, prevCount, prevLen }) => {
        const msgs = document.querySelectorAll(botSel)
        const newElementDetected = msgs.length > prevCount
        const textGrown = document.body.innerText.length > prevLen + 50
        return newElementDetected || textGrown
      },
      { botSel: this.SELECTORS.botMessage, prevCount: countBefore, prevLen: textLengthBefore },
      { timeout: timeoutMs }
    )
  }

  /**
   * Wait for the "waiting/typing" indicator to disappear
   */
  private async waitForWaitingIndicatorToHide(remainingMs: number): Promise<void> {
    await this.safeCheck(
      () => this.page.locator(this.SELECTORS.waitingIndicator).waitFor({ state: 'hidden', timeout: remainingMs }),
      undefined
    )
  }

  /**
   * Wait for response text to stabilize (not just dots / still streaming)
   */
  private async waitForStableText(stabilizeMs: number, textBefore: string): Promise<string> {
    const stabilizeDeadline = Date.now() + stabilizeMs
    let previousText = ''
    let stableCount = 0

    while (Date.now() < stabilizeDeadline) {
      const current = await this.getLastBotMessage()
      const isOnlyDots = /^\.+$/.test(current.trim())

      if (!isOnlyDots && current === previousText && current.trim().length > 0) {
        stableCount++
        if (stableCount >= 2) return current
      } else {
        stableCount = 0
      }

      previousText = current
      await this.page.waitForTimeout(500)
    }

    // Fallback: return stabilized text or extract from page text growth
    const text = previousText || await this.extractNewPageText(textBefore)
    return text
  }

  /**
   * Extract only the NEW portion of page text (difference from baseline)
   */
  private async extractNewPageText(textBefore: string): Promise<string> {
    const textAfter = await this.page.evaluate(() => document.body.innerText)
    return textAfter.slice(textBefore.length).trim()
  }

  async getLastBotMessage(): Promise<string> {
    // Use the specific bot/assistant message selector, excluding the waiting/typing indicator
    const botMessages = this.page.locator(`${this.SELECTORS.botMessage}:not(#waitingMessage):not([class*="waitingMessage"])`)
    const botCount = await botMessages.count()
    if (botCount > 0) {
      return (await botMessages.last().innerText()).trim()
    }

    return ''
  }

  async getAllMessages(): Promise<string[]> {
    const messages = this.page.locator(this.SELECTORS.message)
    const count = await messages.count()
    const texts: string[] = []
    for (let i = 0; i < count; i++) {
      texts.push((await messages.nth(i).innerText()).trim())
    }
    return texts
  }

  async getMessageCount(): Promise<number> {
    return this.page.locator(this.SELECTORS.message).count()
  }

  // ─── State Checks ──────────────────────────────────────────────────────────

  async isInputVisible(): Promise<boolean> {
    return this.safeCheck(
      () => this.page.locator(this.SELECTORS.input).first().isVisible({ timeout: 10000 }),
      false
    )
  }

  async isSendButtonDisabled(): Promise<boolean> {
    const btn = await this.getSendButton()
    const disabled = await btn.getAttribute('disabled')
    const ariaDisabled = await btn.getAttribute('aria-disabled')
    return disabled !== null || ariaDisabled === 'true'
  }

  async getInputValue(): Promise<string> {
    const input = await this.getInputField()
    // inputValue() works for <input>/<textarea>; contenteditable needs innerText()
    return input.inputValue().catch(async () => {
      return (await input.innerText().catch(() => '')).trim()
    })
  }

  async hasGreeting(): Promise<boolean> {
    await this.page.waitForTimeout(2_000)
    const count = await this.getMessageCount()
    return count > 0
  }

  // ─── Utilities ─────────────────────────────────────────────────────────────

  async screenshot(path: string) {
    await this.page.screenshot({ path, fullPage: true })
  }

  async getFullPageText(): Promise<string> {
    return this.page.evaluate(() => document.body.innerText)
  }
}
