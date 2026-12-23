<script setup lang="ts">
import { IconArrowUpRight } from '@tabler/icons-vue'
</script>

<template>
	<footer class="site-footer shell">
		<NuxtLink to="/" class="wordmark"><BrandMark />Streamkist</NuxtLink>
		<nav aria-label="Footer">
			<NuxtLink to="/#commands">Commands</NuxtLink><NuxtLink to="/stats/">Statistics</NuxtLink
			><a href="https://ko-fi.com/wopian">Ko-fi</a
			><a href="https://zeepki.st"
				>ZeepCentraal <IconArrowUpRight :size="16" aria-hidden="true"
			/></a>
		</nav>
		<p class="footer-disclaimer micro muted">
			Streamkist is an independent bot. Not affiliated with Discord or Twitch.
		</p>
	</footer>
</template>
