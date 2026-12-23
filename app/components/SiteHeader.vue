<script setup lang="ts">
import { IconBrandDiscord } from '@tabler/icons-vue'
import { inviteUrl } from '~~/shared/content'
</script>

<template>
	<header class="site-header">
		<div class="shell header-inner">
			<NuxtLink to="/" class="wordmark" aria-label="Streamkist home"
				><BrandMark />Streamkist</NuxtLink
			>
			<nav aria-label="Main navigation">
				<NuxtLink to="/#demo">See it live</NuxtLink><NuxtLink to="/#commands">Commands</NuxtLink
				><NuxtLink to="/stats/">Statistics</NuxtLink>
			</nav>
			<a :href="inviteUrl" class="button button-small button-discord"
				><IconBrandDiscord :size="20" aria-hidden="true" />Add to Discord</a
			>
		</div>
	</header>
</template>
