<script setup lang="ts">
import { donationUrl } from '~~/shared/content'
</script>
<template>
	<section id="support" class="shell">
		<div>
			<h2>Keep Streamkist free.</h2>
			<p class="muted">
				One Twitch category per Discord server, free forever. Optional donations help cover hosting.
			</p>
		</div>
		<a class="button" :href="donationUrl">Support on Ko-fi ↗</a>
	</section>
</template>
<style scoped>
section {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 24px;
	padding-block: 48px;
	border-block: 1px solid var(--line);
}
h2 {
	font-size: clamp(28px, 4vw, 48px);
	font-weight: 700;
	letter-spacing: -0.035em;
	margin-bottom: 8px;
}
</style>
