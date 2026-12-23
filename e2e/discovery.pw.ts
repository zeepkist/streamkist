import { expect, type Page, test } from '@playwright/test'

async function expectMatchingCardHeights(page: Page) {
	const heights = await page
		.locator('.ranking')
		.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height))
	expect(heights.length).toBeGreaterThan(1)
	expect(new Set(heights).size).toBe(1)
}

test('numeric category routes work without gameId or slug in discovery', async ({ page }) => {
	let requests = 0
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/streamkist/live*', (route) => route.fulfill({ json: [] }))
	await page.route('**/streamkist/discovery*', async (route) => {
		const query = new URL(route.request().url()).searchParams
		expect(query.get('game')).toBe(requests++ === 0 ? '676802825' : '')
		expect(query.get('period')).toBe('2026-12')
		if (requests === 2) await pending
		return route.fulfill({
			json: {
				categories: [
					{
						id: '676802825',
						name: 'Big Walk',
						streams: 126,
						streamers: 101,
						peakViewers: 573,
						previous: 0,
					},
					{ id: '9', name: 'Inactive', streams: 0, previous: 0, lifetime: 12 },
				],
				streams: 126,
				total: 0,
				board: [],
				activity: [],
				recent: [],
			},
		})
	})
	await page.goto('/category/~676802825?metric=streams&period=2026-12')
	await expect(page.locator('h1')).toHaveText('Big Walk')
	await expect(page.locator('.tiles strong').first()).toHaveText('126')
	const back = page.getByRole('link', { name: 'Back to statistics' })
	await back.hover()
	await expect.poll(() => requests).toBe(2)
	await back.click()
	await expect(page.locator('h1')).toHaveText('Big Walk')
	release()
	await expect(page).toHaveURL(/\/stats\/\?period=2026-12&metric=streams$/)
	await expect(page.getByRole('link', { name: /Big Walk/ })).toBeVisible()
	await expect(page.locator('.category .scores b')).toHaveText(['126', '101', '573'])
	await expect(page.locator('.recent')).toContainText('No data')
	await expect(page.getByRole('link', { name: /Inactive/ })).toHaveCount(0)
	await expect(page.locator('.tiles strong').first()).toHaveText('126')
	expect(requests).toBe(2)
})

test('both trending lists show five weekly changes when only one category grew', async ({
	page,
}) => {
	await page.route('**/streamkist/live*', (route) => route.fulfill({ json: [] }))
	await page.route('**/streamkist/stats', (route) => route.fulfill({ json: {} }))
	await page.route('**/streamkist/discovery*', (route) =>
		route.fulfill({
			json: {
				streams: 40,
				total: 1,
				activity: [],
				recent: [],
				board: [],
				categories: [5, 12, 4, 8, 10, 9].map((current, i) => ({
					id: String(i),
					name: `Game ${i}`,
					streams: current,
					current,
					previous: 10,
				})),
			},
		}),
	)
	for (const path of ['/', '/stats/']) {
		await page.goto(path)
		await expect(
			page
				.locator('.category-list')
				.last()
				.locator('.scores b:last-of-type')
				.filter({ hasText: '%' }),
		).toHaveText(['+20%', '0%', '-10%', '-20%', '-50%'])
	}
})

test('explore monthly highlights, category and profile on mobile', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 })
	const warnings: string[] = []
	page.on('console', (msg) => {
		if (/hydration/i.test(msg.text())) warnings.push(msg.text())
	})
	page.on('pageerror', (err) => warnings.push(err.message))
	const person = { name: 'Sample Racer', id: '42', login: 'sample' }
	const board = [
		{ ...person, days: 4, streams: 8, peak: 123, dayRank: 1, streamRank: 1, peakRank: 1 },
	]
	let live = 0
	await page.route('**/streamkist/live*', (route) => {
		live++
		return route.fulfill({ json: [] })
	})
	await page.route('**/streamkist/stats', (route) =>
		route.fulfill({ json: { streams: 8, streamers: 1, categories: 1, guilds: 100 } }),
	)
	await page.route('**/streamkist/discovery*', (route) => {
		const profile = new URL(route.request().url()).searchParams.get('user')
		return route.fulfill({
			json: {
				board,
				gameId: '9',
				total: 1,
				streams: 8,
				activity: [],
				recent: [],
				earliest: '2025-01-01',
				estimated: true,
				categories: [
					{
						id: '9',
						name: 'Racing',
						slug: 'racing',
						streams: 8,
						current: 8,
						previous: 5,
						lifetime: 8,
					},
				],
				profile: profile ? person : null,
				achievements: profile
					? {
							streams: 8,
							peak: 123,
							streak: 4,
							record: 8,
							awards: [{ period: '2025', metric: 'peak', place: 1, score: 123 }],
						}
					: null,
			},
		})
	})
	await page.goto('/')
	await expect(page.locator('.category .scores b')).toHaveText(['5', '8', '+60%'])
	await expectMatchingCardHeights(page)
	await page.getByText('+60%').click()
	await expect(page.locator('h1')).toHaveText('Racing')
	await expect(page).toHaveURL(/\/category\/racing\?/)
	await page.getByRole('combobox').selectOption('2025')
	await page.getByText('Sample Racer', { exact: true }).click()
	await expect(page).toHaveURL(/\/streamer\/sample\?.*period=2025/)
	await expect(page.locator('h1')).toHaveText('Sample Racer')
	await expect(page.getByText('100+ peak viewers reached')).toBeVisible()
	await expect(page.getByRole('link', { name: /Peak viewers.*2025/ })).toHaveAttribute(
		'href',
		'/stats/?period=2025&metric=peak',
	)
	await page.reload()
	await expect(page.getByText('4 days', { exact: true })).toBeVisible()
	await expect(page.locator('.live-panel').getByRole('status')).toHaveText('No live streams')
	const before = live
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
	await expect.poll(() => live).toBe(before + 1)
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
	expect(warnings).toEqual([])
	await page.getByRole('link', { name: 'Back to statistics' }).click()
	await expect(page).toHaveURL(/\/stats\/\?period=2025&metric=streams$/)
	await expect(page.locator('.hub .box').last().locator('h3')).toHaveText([
		'Tracked categories',
		'Trending categories',
	])
	await expect(page.locator('.category-list').last().locator('.category .scores b')).toHaveText([
		'5',
		'8',
		'+60%',
	])
	await expect(page.getByRole('link', { name: 'Back to statistics' })).toHaveCount(0)
})

test('live cards link to Twitch independently of ranking failures', async ({ page }) => {
	await page.route('**/streamkist/discovery*', (route) => route.fulfill({ status: 503, json: {} }))
	await page.route('**/streamkist/live*', (route) =>
		route.fulfill({
			json: [
				{
					id: '1',
					userId: '42',
					name: 'Sample',
					login: 'sample',
					gameId: '9',
					game: 'Racing',
					slug: 'racing',
					title: 'Time trial',
					viewers: 85,
				},
			],
		}),
	)
	await page.goto('/stats/')
	await expect(page.getByRole('alert')).toContainText('Statistics unavailable')
	await expect(page.getByRole('link', { name: /Time trial/ })).toHaveAttribute(
		'href',
		'https://www.twitch.tv/sample',
	)
	await expect(page.getByText('Live with 85 viewers')).toBeVisible()
	await expect(page.locator('.live-heading').getByRole('status')).toHaveText('1 live')
	await expect(page.locator('.live-panel')).not.toContainText('Checked at')
	await expect(page.getByRole('link', { name: 'Racing' })).toHaveAttribute(
		'href',
		'/category/racing',
	)
})

test('initial statistics show a centered spinner until data arrives', async ({ page }) => {
	await page.route('**/streamkist/live*', (route) => route.fulfill({ json: [] }))
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/streamkist/discovery*', async (route) => {
		await pending
		await route.fulfill({
			json: { streams: 0, total: 0, board: [], categories: [], activity: [], recent: [] },
		})
	})
	await page.goto('/stats/')
	const status = page.getByRole('status', { name: 'Loading statistics' })
	await expect(status).toHaveCSS('justify-content', 'center')
	await expect(status).toHaveCSS('padding-top', '48px')
	await expect(status.locator('svg')).toBeVisible()
	release()
	await expect(status).toHaveCount(0)
})

test('old statistics remain until the selected period arrives', async ({ page }) => {
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/streamkist/live*', (r) => r.fulfill({ json: [] }))
	await page.route('**/streamkist/discovery*', async (r) => {
		const year = new URL(r.request().url()).searchParams.get('period') === '2025'
		if (year) await pending
		await r.fulfill({
			json: {
				streams: year ? 25 : 8,
				total: 1,
				earliest: '2025-01-01',
				board: [],
				categories: [],
				activity: [],
				recent: [
					{
						id: '1',
						name: 'Racer',
						userId: '42',
						day: '2025-01-01',
						title: year ? 'New race' : 'Previous race',
						peakViewers: 85,
						durationSeconds: 5400,
					},
				],
			},
		})
	})
	await page.goto('/stats/?period=2025-01')
	await expect(page.getByText('Previous race')).toBeVisible()
	await expect(page.locator('.recording').getByText('85', { exact: true })).toBeVisible()
	await expect(page.getByText('1h 30m')).toBeVisible()
	await page.getByRole('combobox').selectOption('2025')
	await expect(page.locator('.filters')).toHaveAttribute('aria-busy', 'true')
	await expect(page.getByText('Previous race')).toBeVisible()
	await expect(page.locator('.bars > div')).toHaveCount(31)
	release()
	await expect(page.getByText('New race')).toBeVisible()
	await expect(page.locator('.bars > div')).toHaveCount(12)
	await page.getByRole('link', { name: 'All time', exact: true }).click()
	await expect(page.getByText('Previous race')).toBeVisible()
	await expect(page.locator('main')).not.toContainText(' · ')
})

test('metric navigation preserves rows and ranks without reloading the document', async ({
	page,
}) => {
	let documents = 0
	page.on('request', (request) => {
		if (request.resourceType() === 'document') documents++
	})
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/streamkist/live*', (route) => route.fulfill({ json: [] }))
	await page.route('**/streamkist/discovery*', async (route) => {
		const metric = new URL(route.request().url()).searchParams.get('metric')
		if (metric === 'days') await pending
		await route.fulfill({
			json: {
				streams: 42,
				total: 2,
				earliest: '2025-01-01',
				categories: [{ id: '9', name: 'Racing', streams: 42, streamers: 2, peakViewers: 3 }],
				activity: [],
				recent: [],
				board: [
					...(metric === 'days'
						? [{ name: 'Daily', id: '2', streams: 12, days: 11, peak: 2, dayRank: 1 }]
						: []),
					{
						name: 'Racer',
						id: '1',
						streams: 42,
						days: 9,
						peak: 3,
						streamRank: 1,
						dayRank: 2,
						peakRank: 4,
					},
					...(metric !== 'days'
						? [
								{
									name: 'Daily',
									id: '2',
									streams: 12,
									days: 11,
									peak: 2,
									streamRank: 2,
									peakRank: 5,
								},
							]
						: []),
				],
			},
		})
	})
	await page.goto('/stats/?period=2025')
	const streamers = page.locator('.ranking:not(.category)')
	const row = streamers.first()
	await expect(row.locator('.scores b')).toHaveText(['42', '9', '3'])
	for (const width of [1440, 960, 375, 320]) {
		await page.setViewportSize({ width, height: 900 })
		await expectMatchingCardHeights(page)
		const tops = await page
			.locator('.hub .rankings')
			.evaluateAll((lists) => lists.map((list) => list.getBoundingClientRect().top))
		if (width > 800) expect(tops[0]).toBe(tops[1])
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
	}
	const tab = (name: string) => page.getByRole('link', { name, exact: true })
	await expect(row.locator('.primary b')).toHaveText('42')
	await tab('Active days').click()
	await expect(page.locator('.tabs')).toHaveAttribute('aria-busy', 'true')
	await expect(row.locator('.primary b')).toHaveText('42')
	await expect(row.locator('.rank')).toHaveText('#1')
	release()
	await expect(row.locator('.primary b')).toHaveText('11')
	await expect(streamers.locator('strong')).toHaveText(['Daily', 'Racer'])
	await expect(streamers.last().locator('.rank')).toHaveText('#2')
	await tab('Peak viewers').click()
	await expect(row.locator('.primary b')).toHaveText('3')
	await tab('Livestreams').click()
	await expect(row.locator('.primary b')).toHaveText('42')
	await page.goBack()
	await expect(row.locator('.primary b')).toHaveText('3')
	expect(documents).toBe(1)
})

test('ranking buttons retain category and filters across pages', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 800 })
	await page.route('**/streamkist/live*', (r) => r.fulfill({ json: [] }))
	await page.route('**/streamkist/discovery*', (r) =>
		r.fulfill({
			json: {
				gameId: '9',
				categories: [{ id: '9', name: 'Big Walk' }],
				streams: 250,
				total: 250,
				activity: [],
				board: [],
				recent: [],
			},
		}),
	)
	const path = '/category/big-walk?metric=peak&period=2026-12'
	await page.goto(path)
	const nav = page.getByRole('navigation', { name: 'Ranking pages' })
	const next = nav.getByRole('link', { name: 'Next 100' })
	const previous = nav.getByRole('link', { name: 'Previous' })
	await expect(previous).toHaveCount(0)
	await next.click()
	await expect(page).toHaveURL(`${path}&page=1`)
	await expect(nav).toContainText('2 / 3')
	await expect(previous).toHaveAttribute('href', path)
	for (const button of [previous, next]) {
		await expect(button).toHaveCSS('border-color', 'rgba(146, 84, 255, 0.5)')
		await button.hover()
		await expect(button).toHaveCSS('background-color', 'rgb(130, 69, 236)')
	}
	expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
	await next.click()
	await expect(nav).toContainText('3 / 3')
	await expect(next).toHaveCount(0)
	await previous.click()
	await expect(page).toHaveURL(`${path}&page=1`)
})

test('statistics controls keep the viewport on the current rows', async ({ page }) => {
	await page.setViewportSize({ width: 1200, height: 760 })
	await page.route('**/streamkist/live*', (r) => r.fulfill({ json: [] }))
	await page.route('**/streamkist/discovery*', (r) =>
		r.fulfill({
			json: {
				earliest: '2025-01-01',
				streams: 45,
				total: 25,
				activity: [],
				categories: [],
				recent: [],
				board: Array.from({ length: 25 }, (_, i) => ({
					name: `Racer ${i}`,
					id: String(i + 1),
					streams: 40,
					days: 20,
					peak: 10,
					streamRank: 1,
					dayRank: 1,
					peakRank: 1,
				})),
			},
		}),
	)
	await page.goto('/stats/?period=2025-01')
	await expect(page.locator('.ranking')).toHaveCount(25)
	await page.evaluate(() => document.fonts.ready)
	const scroll = () => page.evaluate(() => window.scrollY)
	await page.evaluate(() => window.scrollTo({ top: 480, behavior: 'instant' }))
	for (const [label, count] of [
		['Active days', '20'],
		['Peak viewers', '10'],
		['Livestreams', '40'],
	] as const) {
		await page.getByRole('link', { name: label, exact: true }).click()
		await expect(page.locator('.ranking .primary b').first()).toHaveText(count)
		expect(await scroll()).toBe(480)
	}
	await page.evaluate(() => window.scrollTo({ top: 100, behavior: 'instant' }))
	await page.getByRole('combobox').selectOption('2025')
	await expect(page.locator('.bars > div')).toHaveCount(12)
	expect(await scroll()).toBe(100)
	await page.getByRole('link', { name: 'All time', exact: true }).click()
	await expect(page).toHaveURL(/period=all/)
	await expect(page.locator('.filters')).toHaveAttribute('aria-busy', 'false')
	expect(await scroll()).toBe(100)
})
