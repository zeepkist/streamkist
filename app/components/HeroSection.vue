<script setup lang="ts">
import { IconHeart } from '@tabler/icons-vue'
import { donationUrl } from '~~/shared/content'
</script>

<template>
	<section class="hero" aria-labelledby="hero-title">
		<div aria-hidden="true" />
		<div class="shell">
			<h1 id="hero-title">
				Your games.<br /><span class="purple">Live in</span> Discord<span class="purple">.</span>
			</h1>
			<div class="hero-bottom">
				<div>
					<p class="hero-description">
						Showcase your game’s Twitch streaming community in your Discord server.
					</p>
					<p class="hero-plan">Free forever. One Twitch category per Discord server.</p>
				</div>
				<div class="hero-support">
					<strong>Keep Streamkist free.</strong>
					<a class="button button-outline" :href="donationUrl">
						<IconHeart :size="19" aria-hidden="true" />Support on Ko-fi
					</a>
				</div>
			</div>
		</div>
	</section>
</template>
