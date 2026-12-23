<script setup lang="ts">
defineProps<{ avatar?: boolean }>()
</script>

<template>
	<img
		class="brand-mark"
		:class="{ 'brand-avatar': avatar }"
		src="/logo.svg?v=2"
		width="40"
		height="40"
		alt=""
		aria-hidden="true"
	/>
</template>
