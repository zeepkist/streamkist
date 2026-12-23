<script setup lang="ts">
import { streamerPath, categoryPath, type Live } from '~~/shared/discovery'
const props = defineProps<{ game: string; user: string; home: boolean }>()
const config = useRuntimeConfig()
const rows = ref<Live[]>([])
const status = ref<'loading' | 'ready' | 'error' | 'stale'>('loading')
let controller: AbortController | undefined
let expiry: ReturnType<typeof setTimeout> | undefined
async function refresh() {
	if (document.hidden || controller) return
	controller = new AbortController()
	try {
		const data = await $fetch<Live[]>('/streamkist/live', {
			baseURL: config.public.apiBase,
			query: { game: props.game, user: props.user },
			signal: controller.signal,
			timeout: 10000,
			retry: 0,
		})
		if (controller.signal.aborted) return
		rows.value = data
		status.value = 'ready'
		clearTimeout(expiry)
		expiry = setTimeout(() => {
			status.value = 'stale'
		}, 600000)
	} catch {
		status.value = 'error'
	} finally {
		controller = undefined
	}
}
function restore(event: PageTransitionEvent) {
	if (event.persisted) void refresh()
}
onMounted(() => {
	void refresh()
	document.addEventListener('visibilitychange', refresh)
	window.addEventListener('pageshow', restore)
})
onBeforeUnmount(() => {
	controller?.abort()
	clearTimeout(expiry)
	document.removeEventListener('visibilitychange', refresh)
	window.removeEventListener('pageshow', restore)
})
</script>
<template>
	<section class="live-panel">
		<div class="live-heading">
			<h3>Live on Twitch</h3>
			<UBadge v-if="status === 'ready' && rows.length" color="error" variant="soft" role="status">
				{{ rows.length }} live
			</UBadge>
		</div>
		<UEmpty
			v-if="status === 'ready' && !rows.length"
			variant="naked"
			size="sm"
			description="No live streams"
			role="status"
		/>
		<p v-else-if="status !== 'ready'" class="muted" role="status">
			<span v-if="status === 'loading'">Checking streams…</span>
			<span v-else-if="status === 'error'">Live status unavailable.</span>
			<span v-else-if="status === 'stale'"
				>Live status expired. Return to this tab to refresh.</span
			>
		</p>
		<div v-if="status === 'ready' && rows.length" class="live-grid">
			<article v-for="row in rows.slice(0, home ? 4 : undefined)" :key="row.id">
				<a :href="'https://www.twitch.tv/' + encodeURIComponent(row.login ?? '')">
					<img
						loading="lazy"
						alt=""
						:src="
							'https://static-cdn.jtvnw.net/previews-ttv/live_user_' +
							encodeURIComponent(row.login ?? '') +
							'-440x248.jpg'
						"
					/>
					<span>Live with {{ row.viewers }} viewers</span>
					<strong>{{ row.title }}</strong>
				</a>
				<NuxtLink :to="streamerPath(row.login, row.userId)">{{ row.name }}</NuxtLink> in
				<NuxtLink :to="categoryPath(row.slug, row.gameId)">{{ row.game }}</NuxtLink>
			</article>
		</div>
	</section>
</template>
<style scoped>
.live-panel {
	margin-top: 40px;
}
.live-heading {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 8px;
}
.live-heading h3 {
	margin: 0;
}
.live-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
	gap: 20px;
	margin-top: 18px;
}
article {
	max-width: 440px;
	position: relative;
	overflow-wrap: anywhere;
	color: var(--muted);
}
img {
	aspect-ratio: 16/9;
	width: 100%;
	border-radius: 14px;
	background: #242139;
}
article span {
	position: absolute;
	top: 12px;
	left: 12px;
	padding: 4px 9px;
	border-radius: 6px;
	background: #ae1540;
	color: white;
	font-size: 13px;
	font-weight: 700;
}
strong {
	display: block;
	color: white;
	margin: 10px 0 4px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
a:hover {
	text-decoration: underline;
}
</style>
