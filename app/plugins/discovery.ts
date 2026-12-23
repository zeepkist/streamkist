import type { RouteLocationNormalized } from 'vue-router'
import type { Discovery, Metric } from '~~/shared/discovery'

export function discoveryQuery(route: Pick<RouteLocationNormalized, 'params' | 'query' | 'path'>) {
	const home = route.path === '/'
	function param(key: string) {
		const value = route.query[key]
		return !home && typeof value === 'string' ? value : ''
	}
	function filter(name: string, legacy: string) {
		const value = route.params[name]
		if (home || typeof value !== 'string') return param(legacy)
		return /^~[0-9]+$/.test(value) ? value.slice(1) : `@${value.toLowerCase()}`
	}
	const key = param('metric')
	const metric: Metric =
		key === 'peak' || key === 'reach' ? 'peak' : key === 'days' ? 'days' : 'streams'
	const period = param('period') || new Date().toISOString().slice(0, 7)
	return {
		game: filter('category', 'game'),
		user: filter('streamer', 'user'),
		period: period === 'all' ? '' : period,
		metric,
		page: Math.max(0, Number.parseInt(param('page'), 10) || 0),
	}
}

export default defineNuxtPlugin((app) => {
	const router = useRouter()
	const baseURL = useRuntimeConfig().public.apiBase
	type Query = ReturnType<typeof discoveryQuery>
	function fetchStats(query: Query, signal?: AbortSignal) {
		return $fetch<Discovery>('/streamkist/discovery', {
			baseURL,
			query,
			signal,
			retry: 0,
			timeout: 15000,
		})
	}
	type Entry = { pending: Promise<void>; data?: Discovery; expires: number }
	const cache = new Map<string, Entry>()
	function prepare(to: Parameters<typeof discoveryQuery>[0]) {
		if (to.path !== '/' && !/^\/(?:stats\/?$|category\/|streamer\/)/.test(to.path)) return
		const query = discoveryQuery(to)
		const key = JSON.stringify(query)
		const cached = cache.get(key)
		if (cached && cached.expires > Date.now()) return cached.pending
		const entry: Entry = {
			expires: Date.now() + 30000,
			pending: fetchStats(query)
				.then((data) => {
					entry.data = data
				})
				.catch(() => {
					if (cache.get(key) === entry) cache.delete(key)
				}),
		}
		cache.set(key, entry)
		const oldest = cache.keys().next().value
		if (cache.size > 12 && oldest) cache.delete(oldest)
		return entry.pending
	}
	app.hook('link:prefetch', (href) => {
		if (href.startsWith('/') && !href.startsWith('//') && !href.includes('#'))
			return prepare(router.resolve(href))
	})
	router.beforeEach(async (to, from) => {
		if (from.matched.length && to.path !== from.path) await prepare(to)
	})
	return {
		provide: {
			discovery(query: Query, signal: AbortSignal) {
				const key = JSON.stringify(query)
				const entry = cache.get(key)
				cache.delete(key)
				if (entry && entry.expires > Date.now()) {
					return entry.data ?? entry.pending.then(() => entry.data ?? fetchStats(query, signal))
				}
				return fetchStats(query, signal)
			},
		},
	}
})
