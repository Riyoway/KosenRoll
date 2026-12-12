import { expect, test, type Page } from '@playwright/test'
import { exams } from '../../src/content/exams'

function button(page: Page, name: string | RegExp) {
  return page.getByRole('button', { name, exact: typeof name === 'string' })
}
async function setup(page: Page, n: number) {
  await page.goto('/')
  await page.getByRole('radio', { name: new RegExp(`${n} *人`) }).check()
  await button(page, 'ゲームを始める').click()
  await expect(page.getByRole('heading', { name: '遊び方' })).toBeVisible()
  await button(page, '入学する').click()
  await expect(page.locator('.roster .token')).toHaveCount(n)
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('T01 T15 T20 — keyboard, sound, map, end confirmation', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('radio')).toHaveCount(3)
  await page.keyboard.press('Tab')
  await expect(button(page, '効果音 ON')).toBeFocused()
  await page.keyboard.press('Enter')
  await button(page, '効果音 OFF').click()
  await button(page, 'ゲームを始める').click()
  await button(page, '戻る').click()
  await setup(page, 3)
  await button(page, 'マス一覧').click()
  await expect(page.getByRole('dialog').locator('section>div')).toHaveCount(46)
  await page.keyboard.press('Escape')
  await button(page, '中断').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, '中断').click()
  await button(page, '終了する').click()
  await expect(button(page, 'ゲームを始める')).toBeVisible()
})

test('T15 — offline sound control and playback on Web Audio devices', async ({ page, context }) => {
  const supportsAudio = await page.evaluate(() => typeof AudioContext === 'function')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Observe real decoded PCM, while leaving playback and decoding intact.
  await page.addInitScript(() => {
    if (typeof AudioContext !== 'function') return
    const prototype = AudioBufferSourceNode.prototype
    const start = prototype.start
    const stop = prototype.stop
    prototype.start = function (when = 0, offset = 0, duration = 0) {
      const buffer = this.buffer
      if (buffer) {
        const samples = buffer
          .getChannelData(0)
          .subarray(offset * buffer.sampleRate, (offset + duration) * buffer.sampleRate)
        if (samples.some((x) => Math.abs(x) > 0.01)) {
          document.body.dataset.played = `${document.body.dataset.played ?? ''}${offset},`
        }
      }
      start.call(this, when, offset, duration)
    }
    prototype.stop = function (when = 0) {
      document.body.dataset.stopped = document.body.dataset.played
      stop.call(this, when)
    }
  })
  await page.goto('/')
  const body = page.locator('body')
  const verifyPlayback = async (offsets: string) => {
    if (supportsAudio) await expect(body).toHaveAttribute('data-played', offsets)
    else await expect(body).not.toHaveAttribute('data-played')
  }
  await expect(body).not.toHaveAttribute('data-played')
  await expect(button(page, '効果音 ON')).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('radio', { name: /3 *人/ }).check()
  await verifyPlayback('1.8,0,')
  await button(page, 'ゲームを始める').click()
  await expect(page.getByText(/Case Portman Audio/)).toHaveCount(0)
  await verifyPlayback('1.8,0,1.8,0.3,')
  await button(page, '入学する').click()
  await verifyPlayback('1.8,0,1.8,0.3,1.8,0.9,')
  await button(page, '中断').click()
  await verifyPlayback('1.8,0,1.8,0.3,1.8,0.9,1.8,4.8,')
  await button(page, '続ける').click()
  await verifyPlayback('1.8,0,1.8,0.3,1.8,0.9,1.8,4.8,1.8,5.75,')
  await button(page, '効果音 ON').click()
  await expect(button(page, '効果音 OFF')).toBeVisible()
  if (supportsAudio)
    await expect(body).toHaveAttribute('data-stopped', '1.8,0,1.8,0.3,1.8,0.9,1.8,4.8,1.8,5.75,')
  await button(page, '振る').click()
  await expect(page.locator('.event')).toBeVisible()
  await verifyPlayback('1.8,0,1.8,0.3,1.8,0.9,1.8,4.8,1.8,5.75,')
  expect(errors).toEqual([])
})

test('T15 — a blocked audio device does not interrupt the game', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }))
  await setup(page, 2)
  await expect(button(page, '効果音 ON')).toBeVisible()
  await button(page, '振る').click()
  await expect(page.locator('.event')).toBeVisible()
  expect(errors).toEqual([])
})

test('Fallback can advance with WebGL unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(get, this, [type, ...args])
      },
    })
  })
  await setup(page, 2)
  await expect(page.locator('.fallback')).toBeVisible()
  await button(page, '振る').click()
  await expect(page.locator('.event h2')).toBeVisible()
})

// Override only the next movement draw. Scene seeds and browser machinery stay untouched.
async function sixes(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener(
      'click',
      (e) => {
        if (!(e.target instanceof Element) || e.target.closest('button')?.textContent !== '振る') return
        const original = Math.random
        Math.random = () => {
          Math.random = original
          return 0.99
        }
      },
      true,
    )
  })
}
for (const count of [2, 4]) {
  test.describe(`${count} players`, () => {
    if (count === 4) test.use({ viewport: { width: 360, height: 640 }, hasTouch: true })
    test('T19 — from entry to graduation after disconnect', async ({ page, context, browserName }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await sixes(page)
      await setup(page, count)
      await page.evaluate(() => document.fonts.ready)
      if (browserName === 'chromium') {
        await expect(page.locator('.scene canvas')).toBeVisible()
        await expect(page.locator('.wheel canvas')).toBeVisible()
        await button(page, '全体図').click()
        await expect(page.locator('.tile-label')).toHaveCount(46)
        await button(page, '現在地').click()
      }
      await context.setOffline(true)
      if (count === 2) await button(page, '効果音 ON').click()
      const challenges = new Set<string>()
      const examsSeen = new Set<string>()
      for (const ID of [3, 4, 10, 12, 18, 24, 30, 34, 40, 45, 46]) {
        for (let n = 1; n <= count; n++) {
          const spin = button(page, '振る')
          if (count === 4) await spin.tap()
          else await spin.click()
          if (ID === 12) {
            await button(page, '実習を始める').click()
            const isMaze = await page.getByRole('heading', { name: '迷路実習' }).isVisible()
            if (isMaze) {
              const goal = await page
                .locator('.grid>div')
                .evaluateAll((nodes) => nodes.findIndex((node) => node.querySelector('.star')))
              challenges.add(`maze-${goal}`)
              const forward = button(page, /前へ進む/)
              await forward.click()
              await button(page, '実行').click()
              await expect(page.getByRole('status')).toContainText('着いていません')
              await button(page, '全消去').click()
              for (let i = 0; i < goal % 4; i++) await forward.click()
              await button(page, /右を向く/).click()
              for (let i = 0; i < Math.floor(goal / 4); i++) await forward.click()
            } else {
              const target = await page.locator('.bulbs').first().locator('span').allTextContents()
              challenges.add(`lights-${target.join('')}`)
              const period = target[0] === target[2] ? 2 : 3
              await button(page, period === 2 ? '3回' : '2回').click()
              for (const color of target.slice(0, period)) await button(page, `${color}を点灯`).click()
            }
            await button(page, '実行').click()
            await expect(page.locator('.event')).toContainText('実習成功')
            expect(challenges.size).toBe(n)
            if (n === 2) expect(new Set([...challenges].map((c) => c.split('-')[0])).size).toBe(2)
          } else {
            await expect(page.locator('.event .eyeline')).toContainText(`マス ${ID}`)
            if ([3, 10, 18, 24, 30, 34].includes(ID))
              await page.locator('.options button').last().click()
            if (ID === 4) {
              await expect(page.locator('.exam-program')).toBeVisible()
              await expect(button(page, '解答する')).toBeDisabled()
              await expect(button(page, '判定する')).toHaveCount(0)
              const prompt = await page.locator('#exam-prompt').innerText()
              const program = (await page.locator('.exam-program > div').allTextContents()).join('\n')
              const question = exams.sequence.questions.find(
                (question) => question.prompt === prompt && question.program.join('\n') === program,
              )
              if (!question) throw Error('Unknown exam question')
              expect(examsSeen.has(program)).toBe(false)
              examsSeen.add(program)
              const desired =
                n === 1 ? question.choices.find((choice) => choice !== question.answer) : question.answer
              await page.getByRole('radio', { name: desired, exact: true }).check()
              await button(page, '解答する').click()
              await expect(page.locator('.exam-result h3')).toHaveText(n === 1 ? '不正解・補習' : '正解')
              await expect(page.locator('.exam-result')).toContainText(question.answer)
              await expect(page.locator('.exam-result .explanation')).not.toBeEmpty()
            }
            if ([3, 24, 40, 45].includes(ID)) await page.locator('.event button.primary').click()
            if (ID === 24) await page.locator('.event button.primary').click()
            if (await page.getByRole('button', { name: '使わない' }).count())
              await button(page, '使わない').click()
          }
          await fits(page)
          await button(page, /次の人へ|最終結果を見る/).click()
        }
      }
      await expect(page.locator('.results li')).toHaveCount(count)
      await expect(page.locator('.results')).toContainText('2着　着順報酬 +500円')
      await fits(page)
      await button(page, 'もう一度遊ぶ').click()
      await button(page, '再開始').click()
      await expect(button(page, 'ゲームを始める')).toBeVisible()
      expect(errors).toEqual([])
    })
  })
}

test('T11 — only an open end dialog pauses the clock', async ({ page }) => {
  await sixes(page)
  await page.clock.install()
  await setup(page, 2)
  for (const id of [3, 4, 10])
    for (let i = 0; i < 2; i++) {
      await button(page, '振る').click()
      if (id === 4) {
        await page.locator('.answers input').first().check()
        await button(page, '解答する').click()
      } else await page.locator('.options button').first().click()
      await button(page, '次の人へ').click()
    }
  await button(page, '振る').click()
  await button(page, '実習を始める').click()
  await button(page, '中断').click()
  await page.clock.fastForward(32000)
  await button(page, '続ける').click()
  await expect(button(page, '実行')).toBeVisible()
  await page.clock.fastForward(31000)
  await expect(page.locator('.event')).toContainText('時間切れ')
  await expect(page.locator('.event')).toContainText('10,000円')
})

test('Home signs, source shortcut and unselectable game UI', async ({ page, context }) => {
  await page.goto('/')
  const repo = 'https://github.com/Riyoway/KosenRoll'
  const github = page.getByRole('link', { name: 'GitHub リポジトリを開く' })
  await expect(github).toHaveAttribute('href', repo)
  await expect(github).toHaveAttribute('target', '_blank')
  await expect(github).toHaveAttribute('rel', 'noopener noreferrer')
  const credits = button(page, 'クレジット')
  for (const sign of [credits, github]) {
    await sign.hover()
    await expect(sign).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const rope = await sign.evaluate((node) => {
      const style = getComputedStyle(node, '::before')
      return { image: style.borderImageSource, top: style.top }
    })
    expect(rope.image).toContain('hanging-sign')
    expect(Number.parseFloat(rope.top)).toBeLessThan(0)
  }
  const opened: string[] = []
  await context.route(`${repo}**`, async (route) => {
    opened.push(route.request().url().split('#')[0])
    await route.fulfill({ status: 200, body: 'test' })
  })
  await credits.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Case Portman Audio')
  await expect(dialog.locator('dt', { hasText: /^企画$/ }).locator('+ dd')).toHaveText('F・C班')
  await expect(dialog.locator('dt', { hasText: /^制作$/ }).locator('+ dd')).toHaveText('C班')
  await expect(dialog.getByRole('link', { name: '学校行事' })).toHaveAttribute(
    'href',
    'https://www.ktc.ac.jp/life/events/',
  )
  const links = dialog.locator('a[href*="/blob/"]')
  const revision = process.env.SOURCE_REVISION
  const root = `${repo}/blob/${revision}/src/game/`
  if (revision) {
    await expect(links).toHaveCount(4)
    await expect(links.first()).toHaveAttribute('href', /rules\.ts#L\d+-L\d+$/)
    await expect(links.last()).toHaveAttribute('href', /events\.ts#L\d+-L\d+$/)
  } else await expect(links).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+a')
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('')
  expect(
    await page.locator('h1').evaluate((el) => {
      const css = getComputedStyle(el)
      return [
        css.userSelect || css.getPropertyValue('-webkit-user-select'),
        el.dispatchEvent(new Event('copy', { bubbles: true, cancelable: true })),
      ]
    }),
  ).toEqual(['none', false])
  await page.keyboard.press('c')
  await page.keyboard.press('Control+c')
  await page.waitForTimeout(1100)
  expect(opened).toHaveLength(0)
  await page.keyboard.down('c')
  await page.keyboard.down('c')
  await page.waitForTimeout(1250)
  await page.keyboard.up('c')
  await expect.poll(() => opened.length).toBe(1)
  await page.bringToFront()
  await github.click()
  await expect.poll(() => opened.length).toBe(2)
  expect(opened).toEqual([revision ? `${root}rules.ts` : repo, repo])
  await page.bringToFront()
  await button(page, 'ゲームを始める').click()
  await expect(page.locator('.home-signs')).toHaveCount(0)
  await button(page, '入学する').click()
  await expect(page.locator('.game a[href*="github.com"]')).toHaveCount(0)
})
test('Orbit, zoom, return to pawn and reach the end of the 46-space list without page scrolling', async ({
  page,
  browserName,
}) => {
  await setup(page, 4)
  if (browserName === 'chromium') {
    const label = page.locator('.tile-label').nth(2)
    const position = () => label.evaluate((el) => el.style.transform)
    await expect.poll(position).not.toBe('')
    const before = await position()
    const pan = async () => {
      const start = await label.boundingBox()
      if (!start) throw Error('Label missing')
      await page.mouse.move(384, 350)
      await page.mouse.down({ button: 'left' })
      await page.mouse.move(449, 376, { steps: 5 })
      await page.mouse.up({ button: 'left' })
      await expect.poll(async () => Math.round(((await label.boundingBox())?.x ?? 0) - start.x)).toBe(65)
      await expect.poll(async () => Math.round(((await label.boundingBox())?.y ?? 0) - start.y)).toBe(26)
    }
    await pan()
    await button(page, '現在地に戻す').click()
    await expect.poll(position).toBe(before)
    await page.mouse.move(407, 315)
    await page.mouse.wheel(0, -230)
    await expect.poll(position).not.toBe(before)
    const zoomed = await position()
    await page.mouse.down({ button: 'right' })
    await page.waitForTimeout(240)
    await expect(button(page, '全体図')).toBeVisible()
    expect(await position()).toBe(zoomed)
    const start = await position()
    await page.mouse.move(585, 266, { steps: 6 })
    await page.mouse.up({ button: 'right' })
    await expect.poll(position).not.toBe(start)
    await expect(button(page, '全体図')).toBeVisible()
    await pan()
    await button(page, '現在地に戻す').click()
    await expect.poll(position).toBe(before)
    await button(page, '全体図').click()
    await expect(button(page, '現在地')).toBeVisible()
    const wide = await position()
    await page.mouse.move(380, 315)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(453, 368, { steps: 5 })
    await page.mouse.up({ button: 'right' })
    await expect.poll(position).not.toBe(wide)
    await pan()
    await button(page, '現在地').click()
    await expect.poll(position).toBe(before)
  }
  await button(page, 'マス一覧').click()
  await page.getByRole('dialog').getByText('卒業式').scrollIntoViewIfNeeded()
  await expect(page.getByRole('dialog').getByText('卒業式')).toBeInViewport()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(
    true,
  )
})
