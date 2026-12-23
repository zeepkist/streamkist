export const metrics = {
	streams: { label: 'Livestreams', rank: 'streamRank' },
	days: { label: 'Active days', rank: 'dayRank' },
	peak: { label: 'Peak viewers', rank: 'peakRank' },
} as const
export type Metric = keyof typeof metrics
export interface Person {
	id: string
	name: string
	login: string | null
}
export interface Entry extends Person {
	streams: number
	days: number
	peak: number
	streamRank: number
	dayRank: number
	peakRank: number
}
export interface Category {
	streamers?: number
	peakViewers?: number | null
	slug: string
	id: string
	name: string
	streams: number
	current: number
	previous: number
	lifetime: number
}
export interface Achievements {
	streams: number
	peak: number
	streak: number
	record: number | null
	awards: { period: string; metric: Metric; place: number; score: number }[]
}
export interface Discovery {
	gameId?: string | null
	earliest: string | null
	estimated: boolean
	profile: Person | null
	total: number
	streams: number
	board: Entry[]
	categories: Category[]
	activity: { label: string; streams: number }[]
	recent: {
		login: string | null
		peakViewers: number | null
		durationSeconds: number | null
		day: string
		title: string | null
		name: string
		userId: string
		id: string
	}[]
	achievements: Achievements | null
}
export interface Live extends Person {
	slug: string | null
	userId: string
	gameId: string
	game: string
	title: string
	viewers: number
}
export function trending(games: Category[]) {
	return games
		.filter((g) => g.previous >= 5)
		.map((g) => ({ ...g, growth: (100 * (g.current - g.previous)) / g.previous }))
		.sort((a, b) => b.growth - a.growth || b.current - a.current || a.name.localeCompare(b.name))
		.slice(0, 5)
}

export function streamerPath(login: string | null, id: string) {
	return `/streamer/${login?.toLowerCase() || `~${id}`}`
}
export function categoryPath(slug: string | null, id: string) {
	return `/category/${slug || `~${id}`}`
}
export function statsLink({
	path = '/stats/',
	...query
}: {
	path?: string
	period?: string
	metric?: Metric
	page?: number
}) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(query))
		if (value !== '' && value !== 0) params.set(key, String(value))
	return params.size ? `${path}?${params}` : path
}
export function milestone(value: number) {
	return [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000].filter((n) => n <= value).at(-1)
}
export function chart(
	period: string,
	earliest: string | null,
	activity: Discovery['activity'],
	today: string,
) {
	const values = new Map(activity.map((a) => [a.label, a.streams]))
	const year = Number(period.slice(0, 4))
	const start = period ? 1 : Number(earliest?.slice(0, 4) ?? today.slice(0, 4))
	const last =
		period.length === 7
			? new Date(Date.UTC(year, Number(period.slice(5)), 0)).getUTCDate()
			: period
				? 12
				: Number(today.slice(0, 4))
	const items = []
	for (let n = start; n <= last; n++) {
		const label = period ? `${period}-${String(n).padStart(2, '0')}` : String(n)
		if (label > today.slice(0, label.length)) break
		items.push({ label, streams: values.get(label) ?? 0 })
	}
	return items
}

export function avatarColour(name: string) {
	let hash = 2166136261
	for (const letter of name.normalize().toLowerCase()) {
		hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16777619)
	}
	return `hsl(${(hash >>> 0) % 360} 56% 30%)`
}

export function duration(seconds: number | null) {
	if (seconds == null || seconds < 0) return '—'
	if (seconds < 60) return `${seconds}s`
	const minutes = Math.floor(seconds / 60)
	return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`
}
