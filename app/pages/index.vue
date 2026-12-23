<script setup lang="ts">
useScrollReveal()
</script>

<template>
	<div>
		<NuxtLink class="skip-link" to="#main">Skip to content</NuxtLink>
		<SiteHeader />
		<main id="main" tabindex="-1">
			<HeroSection />
			<DiscordDemo />
			<StatsSection />
			<DiscoveryPanel home />
			<FeaturesSection />
			<CommandsSection />
			<SupportSection />
		</main>
		<SiteFooter />
	</div>
</template>
