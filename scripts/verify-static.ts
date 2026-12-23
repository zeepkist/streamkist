import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { siteUrl } from '../shared/content'

const root = resolve('.output/public')
const html = await readFile(join(root, 'index.html'), 'utf8')
assert(html.includes('id="__nuxt"'), 'Missing SPA mount')
assert(html.includes('data-ssr="false"') && !html.includes('<h1'), 'Expected client rendering')
assert(html.includes(`rel="canonical" href="${siteUrl}/"`), 'Missing canonical')
const entry = html.match(/<script[^>]+src="\/(_nuxt\/[^"]+\.js)"/)?.[1]
assert(entry, 'Missing Nuxt entry script')
const styles = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)]
	.map((match) => match[0])
	.join('')
await writeFile(
	join(root, '404.html'),
	`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#101019"><link rel="icon" href="/favicon.svg?v=2"><title>Page not found — Streamkist</title>${styles}</head><body><main class="shell"><p class="error-code">404 / Page not found</p><h1 style="font-size:clamp(40px,8vw,100px);margin:40px 0">This stream took<br>a different turn.</h1><p class="muted" style="margin-bottom:30px">The page you requested could not be found.</p><a href="/" class="button">Back to Streamkist</a></main></body></html>\n`,
)
const files: Record<string, string> = {}
async function collect(directory: string) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name)
		if (entry.isSymbolicLink()) throw new Error(`Unexpected output symlink: ${path}`)
		if (entry.isDirectory()) await collect(path)
		else if (entry.isFile() && entry.name !== 'release-manifest.json')
			files[relative(root, path).replaceAll('\\', '/')] = createHash('sha256')
				.update(await readFile(path))
				.digest('hex')
	}
}
await collect(root)
assert(files[entry], 'Missing client entry asset')
for (const asset of [
	'logo.svg',
	'favicon.svg',
	'stream-preview.avif',
	'social-preview.png',
	'robots.txt',
	'sitemap.xml',
	'404.html',
])
	assert(files[asset], `Missing asset: ${asset}`)
assert(
	Object.keys(files).some((path) => path.startsWith('_nuxt/')),
	'Missing client assets',
)
await writeFile(
	join(root, 'release-manifest.json'),
	`${JSON.stringify({ formatVersion: 1, spa: true, revision: process.env.GITHUB_SHA ?? 'local', generatedAt: new Date().toISOString(), routes: ['/', '/stats/'], files }, null, 2)}\n`,
)
console.log(`Verified SPA shell, 404, and ${Object.keys(files).length} release files.`)
