<template>
	<div>
		<NuxtLink class="skip-link" to="#main">Skip to content</NuxtLink>
		<SiteHeader />
		<main id="main" tabindex="-1">
			<DiscoveryPanel :key="$route.path" />
		</main>
		<SiteFooter />
	</div>
</template>
