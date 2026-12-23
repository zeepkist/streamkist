import { expect, test } from 'bun:test'
import {
	avatarColour,
	categoryPath,
	chart,
	duration,
	milestone,
	statsLink,
	streamerPath,
	trending,
} from '../shared/discovery'

test('top five weekly changes include flat and falling categories but exclude low baselines', () => {
	const game = (previous: number, current: number) => ({
		slug: 'game',
		id: String(previous),
		name: 'Game',
		streams: 0,
		lifetime: 0,
		previous,
		current,
	})
	expect(
		trending([
			game(0, 99),
			game(4, 80),
			game(100, 120),
			game(5, 8),
			game(10, 9),
			game(11, 11),
			game(6, 3),
			game(8, 6),
		]).map((g) => g.growth),
	).toEqual([60, 20, 0, -10, -25])
})
test('links preserve scope and period, excluding empty filters', () => {
	expect(statsLink({ path: '/streamer/wopian', period: '2026-03', page: 0 })).toBe(
		'/streamer/wopian?period=2026-03',
	)
	expect(milestone(0)).toBeUndefined()
	expect(milestone(29)).toBe(25)
})
test('charts fill inactive dates through today, including leap day', () => {
	const history = chart('2024-02', null, [{ label: '2024-02-29', streams: 7 }], '2025-01-01')
	expect(history).toHaveLength(29)
	expect(history[0]?.streams).toBe(0)
	expect(history.at(-1)?.streams).toBe(7)
	expect(chart('2025', null, [], '2025-03-01')).toHaveLength(3)
})

test('avatars are stable across case changes and vary by name', () => {
	expect(avatarColour('Example')).toBe(avatarColour('example'))
	expect(avatarColour('Example')).not.toBe(avatarColour('Racer'))
})
test('duration handles short, long and missing broadcasts', () => {
	expect(duration(54)).toBe('54s')
	expect(duration(5400)).toBe('1h 30m')
	expect(duration(null)).toBe('—')
})

test('named paths retain period and metric without exposing filter IDs', () => {
	expect(statsLink({ path: streamerPath('Wopian', '42'), period: '2025', metric: 'peak' })).toBe(
		'/streamer/wopian?period=2025&metric=peak',
	)
	expect(categoryPath('zeepkist', '9')).toBe('/category/zeepkist')
	expect(streamerPath(null, '42')).toBe('/streamer/~42')
})
