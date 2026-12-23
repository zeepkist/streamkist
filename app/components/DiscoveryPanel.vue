<script setup lang="ts">
import { IconArrowLeft, IconChevronLeft, IconChevronRight, IconLoader2 } from '@tabler/icons-vue'
import { discoveryQuery } from '~/plugins/discovery'
import {
	avatarColour,
	categoryPath,
	streamerPath,
	duration,
	chart,
	metrics,
	milestone,
	statsLink,
	trending,
	type Discovery,
	type Category,
	type Metric,
} from '~~/shared/discovery'
const props = withDefaults(defineProps<{ home?: boolean }>(), { home: false })
const route = useRoute()
const { $discovery } = useNuxtApp()
const initialPath = route.path
const today = new Date().toISOString().slice(0, 10)
const month = today.slice(0, 7)
const query = computed(() => discoveryQuery(route))
const { game, user } = query.value
const requested = computed(() => query.value.period || 'all')
const scope = computed(() => ({
	path: route.path,
	metric: query.value.metric,
	period: requested.value,
}))
// Keep the displayed counts, ranks and chart tied to the same response.
const result = shallowRef<{ period: string; metric: Metric; page: number; data: Discovery }>()
const metric = computed(() => result.value?.metric ?? 'streams')
const page = computed(() => result.value?.page ?? 0)
const data = computed(() => result.value?.data)
const period = computed(() => result.value?.period ?? '')
const status = ref<'pending' | 'success' | 'error'>('pending')
const retry = ref(0)
watch(
	[query, retry],
	async ([params], _, cleanup) => {
		if (route.path !== initialPath) return
		const { period, metric, page } = params
		const controller = new AbortController()
		cleanup(() => controller.abort())
		status.value = 'pending'
		try {
			const response = $discovery(params, controller.signal)
			const data = response instanceof Promise ? await response : response
			if (controller.signal.aborted) return
			result.value = { period, metric, page, data }
			if (route.name === 'stats' && (game || user)) {
				const category = data.categories.find((g) => g.id === game)
				const path = data.profile
					? streamerPath(data.profile.login, data.profile.id)
					: category
						? categoryPath(category.slug, category.id)
						: null
				if (path) await navigateTo(statsLink({ ...scope.value, path, page }), { replace: true })
			}
			status.value = 'success'
		} catch {
			if (!controller.signal.aborted) status.value = 'error'
		}
	},
	{ immediate: true },
)
const selected = computed(() => {
	// Older discovery responses omit gameId. Numeric routes already supply the ID.
	const id = data.value?.gameId ?? game
	return game ? data.value?.categories.find((g) => g.id === id) : undefined
})
const activeCategories = computed(
	() => data.value?.categories.filter((row) => row.streams > 0) ?? [],
)
type CategoryList = { title: string; empty: string; rows: (Category & { growth?: number })[] }
const categoryLists = computed<CategoryList[]>(() => {
	const tracked = {
		title: user ? 'Categories streamed' : 'Tracked categories',
		empty: 'No data',
		rows: activeCategories.value,
	}
	if (user) return [tracked]
	const rising = {
		title: 'Trending categories',
		empty: 'No trending categories',
		rows: trending(data.value?.categories ?? []),
	}
	return props.home ? [rising] : [tracked, rising]
})
const points = computed(() =>
	chart(period.value, data.value?.earliest ?? null, data.value?.activity ?? [], today),
)
const peak = computed(() => Math.max(1, ...points.value.map((p) => p.streams)))
const score = computed(() => data.value?.board[0])
const badges = computed(() => data.value?.achievements)
const years = computed(() => {
	const first = Number(data.value?.earliest?.slice(0, 4) ?? month.slice(0, 4))
	return Array.from(
		{ length: Math.max(1, Number(month.slice(0, 4)) - first + 1) },
		(_, i) => Number(month.slice(0, 4)) - i,
	)
})
function selectPeriod(event: Event) {
	void navigateTo(statsLink({ ...scope.value, period: (event.target as HTMLSelectElement).value }))
}
const categoryUrl = (row: { slug: string; id: string }) =>
	statsLink({ ...scope.value, path: categoryPath(row.slug, row.id) })
const personUrl = (login: string | null, id: string) =>
	statsLink({ ...scope.value, path: streamerPath(login, id) })
const cover = (id: string) =>
	'https://static-cdn.jtvnw.net/ttv-boxart/' + encodeURIComponent(id) + '-144x192.jpg'
</script>
<template>
	<section class="discovery shell" aria-label="Stream discovery">
		<div class="spread">
			<h2 v-if="home">This month on Streamkist</h2>
			<template v-else>
				<div class="identity">
					<NuxtLink
						v-if="game || user"
						class="button button-outline back-link"
						:to="statsLink({ period: scope.period, metric: scope.metric })"
						aria-label="Back to statistics"
						title="Back to statistics"
					>
						<IconArrowLeft :size="22" aria-hidden="true" />
					</NuxtLink>
					<img v-if="selected" :src="cover(selected.id)" alt="" width="68" height="90" />
					<span
						v-if="data?.profile"
						class="avatar"
						:style="{ backgroundColor: avatarColour(data.profile.name) }"
						>{{ data.profile.name.slice(0, 2).toUpperCase() }}</span
					>
					<h1>{{ data?.profile?.name ?? selected?.name ?? 'Explore streams' }}</h1>
				</div>
				<a
					v-if="data?.profile?.login"
					class="button button-small"
					:href="'https://www.twitch.tv/' + encodeURIComponent(data.profile.login)"
					>Watch on Twitch</a
				>
			</template>
			<NuxtLink v-if="home" class="button button-outline" to="/stats/"
				>Explore all statistics</NuxtLink
			>
		</div>

		<div v-if="!home" class="actions filters" :aria-busy="status === 'pending'">
			<label
				><span class="sr-only">Period</span>
				<select :value="scope.period" @change="selectPeriod">
					<option value="all">All time</option>
					<optgroup v-for="year in years" :key="year" :label="String(year)">
						<option :value="String(year)">{{ year }}</option>
						<option
							v-for="n in year === Number(month.slice(0, 4)) ? Number(month.slice(5)) : 12"
							:key="n"
							:value="year + '-' + String(n).padStart(2, '0')"
						>
							{{
								new Date(Date.UTC(year, n - 1, 1)).toLocaleDateString('en-GB', {
									month: 'long',
									year: 'numeric',
									timeZone: 'UTC',
								})
							}}
						</option>
					</optgroup>
				</select></label
			>
			<NuxtLink
				:to="statsLink({ ...scope, period: month })"
				:aria-current="requested === month ? 'true' : undefined"
				>This month</NuxtLink
			>
			<NuxtLink
				:to="statsLink({ ...scope, period: month.slice(0, 4) })"
				:aria-current="requested === month.slice(0, 4) ? 'true' : undefined"
				>This year</NuxtLink
			>
			<NuxtLink
				:to="statsLink({ ...scope, period: 'all' })"
				:aria-current="requested === 'all' ? 'true' : undefined"
				>All time</NuxtLink
			>
		</div>
		<p v-if="status === 'error'" role="alert">
			{{
				data
					? 'Could not update statistics. Previous results are still displayed.'
					: 'Statistics unavailable.'
			}}
			<button class="button button-small" @click="retry++">Retry</button>
		</p>
		<div
			v-if="!data && status !== 'error'"
			class="flex justify-center py-12"
			role="status"
			aria-label="Loading statistics"
		>
			<UIcon :name="IconLoader2" class="size-8 animate-spin text-muted" aria-hidden="true" />
		</div>
		<template v-if="data"
			><UEmpty
				v-if="(user && !data.profile) || (game && !selected)"
				variant="naked"
				size="sm"
				:description="user ? 'Streamer not found' : 'Category not found'"
			/>
			<template v-else>
				<div v-if="!home" class="tiles">
					<template v-if="user">
						<div v-for="(item, key) in metrics" :key="key">
							<strong>{{ score?.[key] ?? 0 }}</strong>{{ item.label }}
							<span v-if="score"> #{{ score[item.rank] }}</span>
						</div>
					</template>
					<template v-else>
						<div>
							<strong>{{ data.streams.toLocaleString() }}</strong>Livestreams
						</div>
						<div>
							<strong>{{ data.total.toLocaleString() }}</strong>Streamers
						</div>
						<div>
							<strong>{{ data.activity.length }}</strong>Active
							{{ period.length === 7 ? 'days' : period ? 'months' : 'years' }}
						</div>
					</template>
				</div>
				<div v-if="!home && data.streams" class="chart">
					<h3>Livestream history</h3>
					<div class="bars">
						<div
							v-for="point in points"
							:key="point.label"
							:title="point.label + ', ' + point.streams + ' livestreams'"
							:aria-label="point.label + ', ' + point.streams + ' livestreams'"
							tabindex="0"
						>
							<small>{{ point.streams }}</small>
							<i :style="{ height: (point.streams / peak) * 110 + 2 + 'px' }"></i>
							<small>{{ period ? point.label.slice(-2) : point.label }}</small>
						</div>
					</div>
				</div>
				<div class="columns" :class="{ wide: game, hub: !home && !game && !user }">
					<section v-if="!user" class="box">
						<div class="ranking-header">
							<h3>{{ home ? 'Most livestreams' : 'Streamer rankings' }}</h3>
							<nav
								v-if="!home"
								class="tabs"
								aria-label="Sort streamer rankings"
								:aria-busy="status === 'pending'"
							>
								<NuxtLink
									v-for="(item, key) in metrics"
									:key="key"
									:class="{ selected: metric === key }"
									:aria-current="metric === key ? 'true' : undefined"
									:to="statsLink({ ...scope, metric: key })"
									>{{ item.label }}</NuxtLink
								>
							</nav>
						</div>
						<div>
							<div class="cards rankings">
								<NuxtLink
									v-for="row in data.board.slice(0, home ? 5 : undefined)"
									:key="row.id"
									class="stat-card ranking"
									:to="personUrl(row.login, row.id)"
								>
									<span class="card-person">
										<span class="rank">#{{ row[metrics[metric].rank] }}</span>
										<span class="avatar" :style="{ backgroundColor: avatarColour(row.name) }">{{
											row.name.slice(0, 2).toUpperCase()
										}}</span>
										<strong>{{ row.name }}</strong>
									</span>
									<span class="scores">
										<span
											v-for="(item, key) in metrics"
											:key="key"
											:class="{ primary: metric === key }"
										>
											<b>{{ row[key]?.toLocaleString() ?? '—' }}</b>
											<small>{{ item.label }}</small>
										</span>
									</span>
								</NuxtLink>
							</div>
							<UEmpty v-if="!data.board.length" variant="naked" size="sm" description="No data" />
							<nav
								v-if="!home && (page || data.total > 100)"
								aria-label="Ranking pages"
								class="pagination"
							>
								<UButton
									v-if="page"
									class="button button-outline col-start-1 justify-self-start"
									variant="ghost"
									:leading-icon="IconChevronLeft"
									:to="statsLink({ ...scope, page: page - 1 })"
									label="Previous"
								/>
								<small class="col-start-2"
									>{{ page + 1 }} / {{ Math.ceil(data.total / 100) }}</small
								>
								<UButton
									v-if="(page + 1) * 100 < data.total"
									class="button button-outline col-start-3 justify-self-end"
									variant="ghost"
									:trailing-icon="IconChevronRight"
									:to="statsLink({ ...scope, page: page + 1 })"
									label="Next 100"
								/>
							</nav>
						</div>
					</section>
					<section v-if="!game" class="box">
						<div class="ranking-header">
							<h3>{{ categoryLists[0]?.title }}</h3>
						</div>
						<div>
							<div v-for="(list, index) in categoryLists" :key="list.title" class="category-list">
								<h3 v-if="index">{{ list.title }}</h3>
								<UEmpty
									v-if="!list.rows.length"
									variant="naked"
									size="sm"
									:description="list.empty"
								/>
								<div v-else class="cards rankings">
									<NuxtLink
										v-for="row in list.rows"
										:key="row.id"
										class="stat-card ranking category"
										:to="categoryUrl(row)"
									>
										<span class="card-person">
											<img :src="cover(row.id)" width="36" height="48" loading="lazy" alt="" />
											<strong>{{ row.name }}</strong>
										</span>
										<span v-if="row.growth !== undefined" class="scores">
											<span
												><b>{{ row.previous.toLocaleString() }}</b
												><small>Previous 7 days</small></span
											>
											<span
												><b>{{ row.current.toLocaleString() }}</b
												><small>Last 7 days</small></span
											>
											<span
												><b :class="{ gain: row.growth > 0, loss: row.growth < 0 }"
													>{{ row.growth > 0 ? '+' : '' }}{{ Number(row.growth.toFixed(1)) }}%</b
												><small>Change</small></span
											>
										</span>
										<span v-else class="scores">
											<span class="primary"
												><b>{{ row.streams.toLocaleString() }}</b
												><small>Livestreams</small></span
											>
											<span v-if="!user"
												><b>{{ row.streamers?.toLocaleString() ?? '—' }}</b
												><small>Unique streamers</small></span
											>
											<span
												><b>{{ row.peakViewers?.toLocaleString() ?? '—' }}</b
												><small>Peak viewers</small></span
											>
										</span>
									</NuxtLink>
								</div>
							</div>
						</div>
					</section>
					<section v-if="badges" class="box">
						<h3>Lifetime achievements</h3>
						<div class="line">
							<strong>Longest streak</strong><b>{{ badges.streak }} days</b>
						</div>
						<div class="line">
							<strong>Best month</strong><b>{{ badges.record }} livestreams</b>
						</div>
						<div class="actions medals">
							<span v-if="badges.streams">{{ milestone(badges.streams) }}+ livestreams</span>
							<span v-if="badges.peak">{{ milestone(badges.peak) }}+ peak viewers reached</span>
							<span v-for="g in data.categories" :key="g.id"
								>{{ milestone(g.lifetime) }}+ in {{ g.name }}</span
							>
						</div>
						<h3>Monthly and yearly podiums</h3>
						<UEmpty
							v-if="!badges.awards.length"
							variant="naked"
							size="sm"
							description="No podium finishes"
						/>
						<NuxtLink
							v-for="award in badges.awards.filter((item) => metrics[item.metric])"
							:key="award.period + award.metric"
							:to="statsLink({ period: award.period, metric: award.metric })"
							class="line"
						>
							<span class="rank">#{{ award.place }}</span
							><strong>{{ metrics[award.metric].label }}</strong
							><small>{{ award.period }}</small
							><strong class="sr-only">Score</strong><b>{{ award.score }}</b>
						</NuxtLink>
					</section>
				</div>
				<section v-if="!home" class="recent">
					<h3>Recent livestreams</h3>
					<UEmpty v-if="!data.recent.length" variant="naked" size="sm" description="No data" />
					<div v-else class="cards recent-grid">
						<NuxtLink
							v-for="row in data.recent"
							:key="row.id"
							class="stat-card recording"
							:to="personUrl(row.login, row.userId)"
						>
							<span class="card-person">
								<span class="avatar" :style="{ backgroundColor: avatarColour(row.name) }">{{
									row.name.slice(0, 2).toUpperCase()
								}}</span>
								<strong>{{ row.name }}</strong>
								<time :datetime="row.day">{{ row.day }}</time>
							</span>
							<span v-if="row.title" class="stream-title" :title="row.title">{{ row.title }}</span>
							<span class="stream-details">
								<span
									><b>{{ row.peakViewers?.toLocaleString() ?? '—' }}</b> peak viewers</span
								>
								<span
									><b>{{ duration(row.durationSeconds) }}</b> duration</span
								>
							</span>
						</NuxtLink>
					</div>
				</section>
			</template>
		</template>
		<LiveStreams :game="game" :user="user" :home="home" />
	</section>
</template>
<style scoped>
.discovery {
	overflow-anchor: none;
	padding-block: 56px 80px;
	overflow-wrap: anywhere;
	font-variant-numeric: tabular-nums;
}

h1,
h2 {
	font-weight: 700;
	line-height: 1.04;
	letter-spacing: -0.045em;
	font-size: clamp(32px, 4vw, 54px);
}
h3,
:deep(.live-panel h3) {
	font-size: clamp(22px, 2vw, 30px);
	font-weight: 650;
	letter-spacing: -0.025em;
	margin-bottom: 8px;
}
.spread,
.actions,
.line {
	display: flex;
	align-items: center;
	gap: 14px;
}
.spread,
.actions {
	flex-wrap: wrap;
}
.spread {
	justify-content: space-between;
	margin-bottom: 24px;
}
.filters,
.recent,
.chart {
	margin-block: 30px;
}
.filters,
.tabs,
.note,
small {
	color: var(--muted);
	font-size: 14px;
}
.back-link {
	flex: none;
	padding: 10px;
}
.filters a:hover,
.actions a:not(.button):hover,
.spread > a:not(.button):hover {
	color: #d1baff;
	text-decoration: underline;
}

.identity {
	display: flex;
	align-items: center;
	gap: 16px;
	min-width: 0;
}
.identity h1 {
	min-width: 0;
}
.filters {
	border-block: 1px solid var(--line);
	padding-block: 12px;
	gap: 20px;
	position: relative;
}
.filters[aria-busy='true']::after {
	content: '';
	position: absolute;
	bottom: -1px;
	left: 0;
	width: 100%;
	height: 2px;
	background: var(--brand);
}
select {
	padding: 6px 8px;
	border: 1px solid var(--line);
	border-radius: 5px;
	background: var(--background);
	color: white;
	font: inherit;
}
.pagination {
	display: grid;
	grid-template-columns: 1fr auto 1fr;
	align-items: center;
	gap: 8px;
	margin-top: 20px;
}
.pagination .button {
	gap: 6px;
	padding: 10px 12px;
	font-size: 13px;
}
.ranking-header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
}
.ranking-header h3 {
	margin: 0;
}
.tabs {
	display: flex;
	padding: 3px;
	border-radius: 9px;
	background: #191822;
	border: 1px solid var(--line);
	font-size: 13px;
	font-weight: 600;
}
.tabs a {
	flex: 1 0 auto;
	text-align: center;
	padding: 7px 10px;
	border-radius: 6px;
}
.tabs a:hover {
	color: white;
	background: var(--line);
}
.tabs a.selected {
	color: white;
	background: #7540cb;
}
.filters a[aria-current='true'] {
	color: white;
	border-color: var(--brand);
}
.tiles,
.columns {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: clamp(28px, 5vw, 84px);
}
.columns {
	margin-block: 44px;
}
@media (min-width: 801px) {
	.hub {
		row-gap: 0;
		--ranking-image: 48px;
	}
	.hub > .box {
		display: grid;
		grid-row: span 2;
		grid-template-rows: subgrid;
		grid-template-columns: minmax(0, 1fr);
	}
}
.wide {
	grid-template-columns: 1fr;
}
.tiles {
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 0;
}
.tiles > div {
	color: var(--muted);
}
.tiles > div + div {
	padding-left: clamp(14px, 3vw, 44px);
	border-left: 1px solid var(--line);
}
.tiles strong {
	display: block;
	font-size: clamp(24px, 4vw, 56px);
	color: white;
	letter-spacing: -0.04em;
}
.tiles span,
.rank {
	color: #c19eff;
	font-weight: 700;
}
.line {
	padding-block: 14px;
	border-bottom: 1px solid var(--line);
}
a.line:hover {
	color: #c8aaff;
}
.line strong {
	flex: 1;
	min-width: 0;
}
.line b {
	font-size: 18px;
}
.category-list + .category-list {
	margin-top: 32px;
}
.gain {
	color: #6ce7bd;
}
.loss {
	color: #ffa3a3;
}
.avatar {
	display: grid;
	place-items: center;
	flex: none;
	border-radius: 50%;

	width: 40px;
	height: 40px;
	color: white;
	font-weight: 700;
}
.identity .avatar {
	width: 80px;
	height: 80px;
	font-size: 30px;
}
img {
	border-radius: 6px;
	flex: none;
	background: #292639;
}
.note {
	margin: 18px 0;
}
.medals {
	margin-block: 24px;
}
.medals span {
	padding-right: 10px;
	color: #ffd48b;
}
.bars {
	display: flex;
	overflow-x: auto;
	align-items: end;
	gap: 6px;
	padding: 8px;
}
.bars div {
	min-width: 30px;
	flex: 1;
	text-align: center;
}
.bars i {
	display: block;
	background: var(--brand);
	border-radius: 4px;
	margin: 6px 0;
}
.bars div:is(:hover, :focus) i {
	background: #69e5bc;
}

.cards {
	display: grid;
	gap: 8px;
	margin-block: 14px;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
}
.rankings {
	container-type: inline-size;
	grid-template-columns: minmax(0, 1fr);
}
.wide .rankings {
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 470px), 1fr));
}
.stat-card {
	display: flex;
	gap: 12px;
	padding: 12px 14px;
	border: 1px solid var(--line);
	border-radius: 10px;
	background: #191822;
}
.stat-card:hover,
.stat-card:focus-visible {
	background: #211e30;
	border-color: #9254ff99;
}
.ranking,
.card-person {
	align-items: center;
	justify-content: space-between;
}
.card-person {
	display: flex;
	min-width: 0;
	gap: 10px;
}
.card-person strong {
	flex: 1;
}
.card-person .avatar {
	width: 34px;
	height: 34px;
	font-size: 14px;
}
.ranking .avatar,
.ranking img {
	height: var(--ranking-image, 40px);
}
.ranking .avatar {
	width: var(--ranking-image, 40px);
}
.ranking img {
	width: auto;
	aspect-ratio: 3 / 4;
	object-fit: cover;
}
.ranking .card-person strong {
	display: -webkit-box;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 2;
	overflow: hidden;
	line-height: 20px;
}
.rank {
	font-size: 14px;
}
.category .scores {
	grid-template-columns: none;
	grid-auto-flow: column;
	grid-auto-columns: 1fr;
}
.scores {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	text-align: center;
	flex: none;
}
.scores > span {
	display: grid;
	gap: 2px;
	padding-inline: 6px;
}
.scores b {
	font-size: 18px;
	line-height: 1.1;
}
.scores small,
time,
.stream-details {
	font-size: 13px;
	color: var(--muted);
}
.scores .primary,
.primary small {
	color: #c9adff;
}
@container (max-width: 350px) {
	.scores small {
		min-height: 2lh;
	}
}
@container (max-width: 530px) {
	.ranking {
		flex-direction: column;
		align-items: stretch;
		gap: 9px;
	}
	.scores > span {
		padding: 0;
	}
	.scores small {
		font-size: 12px;
	}
}
.recording {
	flex-direction: column;
	gap: 8px;
}
time {
	white-space: nowrap;
}
.stream-title {
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	line-height: 1.3;
	font-size: 15px;
}
.stream-details {
	display: flex;
	gap: 6px 18px;
	flex-wrap: wrap;
	margin-top: auto;
}
.stream-details b {
	color: var(--foreground);
	font-size: 14px;
}
summary {
	cursor: pointer;
	width: fit-content;
}
details p {
	margin: 8px 0;
	max-width: 76ch;
}
@media (max-width: 800px) {
	.columns {
		grid-template-columns: 1fr;
	}
	.tiles > div {
		font-size: 13px;
		padding-right: 6px;
	}
	.tiles span {
		display: block;
	}
	.line {
		gap: 9px;
	}
	.line b {
		font-size: 15px;
	}
	.discovery {
		padding-block: 28px;
	}
	.filters {
		gap: 12px;
	}
	.identity .avatar {
		width: 54px;
		height: 54px;
		font-size: 21px;
	}
}
@media (max-width: 640px) {
	.tabs {
		width: 100%;
	}
	.tabs a {
		padding-inline: 3px;
		flex: 1;
	}
	.filters label {
		width: 100%;
	}
}
</style>
