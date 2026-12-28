// Writes the Caddyfile for the production image. The page CSP allows the SvelteKit bootstrap by the
// SHA-256 of each inline <script> in build/index.html, so no 'unsafe-inline' is needed for scripts.
// Runtime settings stay in env: PORT (set by Railway) and API_URL (the backend, e.g. a private URL).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('build/index.html', 'utf8');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
	.map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
	.join(' ');

const csp = [
	"default-src 'self'",
	"img-src 'self' data: https:",
	"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
	"font-src 'self' https://fonts.gstatic.com",
	// The back office preview shows the site's own pages in a frame; other sites still cannot frame it.
	"frame-src 'self' https://www.youtube-nocookie.com",
	"connect-src 'self'",
	"object-src 'none'",
	"frame-ancestors 'self'",
	"base-uri 'self'",
	"form-action 'self'",
	'upgrade-insecure-requests',
	`script-src 'self' ${hashes}`
].join('; ');

// Addresses the app has a page for; anything else still gets the app, which draws "not found", but with status 404.
const known = '^/(|index\\.html|(about|articles|ask|calendar|settings|community|guide|history|places|plan|visit|wish)(/.*)?|admin(/(login|users|settings|audit|account|ai-usage|feedback|c/.*))?)/?$';

const caddyfile = `{
	admin off
	auto_https off
}

:{$PORT:8080} {
	encode zstd gzip
	# Videos may be 500 MB (see maxVideoUpload in the API); everything else stays small.
	@video path /api/v1/admin/upload-video
	request_body @video {
		max_size 520MB
	}
	@notvideo not path /api/v1/admin/upload-video
	request_body @notvideo {
		max_size 10MB
	}
	header {
		-Server
		X-Content-Type-Options nosniff
		Referrer-Policy strict-origin-when-cross-origin
		X-Frame-Options SAMEORIGIN
		Strict-Transport-Security "max-age=63072000; includeSubDomains"
		Permissions-Policy "geolocation=(self), camera=(), microphone=(), payment=(), usb=()"
		Cross-Origin-Opener-Policy same-origin
		X-Permitted-Cross-Domain-Policies none
	}

	# The API answers with its own headers; the browser only ever sees this one origin.
	@backend path /api/* /uploads/*
	handle @backend {
		# Railway's edge sets X-Real-IP to the visitor's address. Replacing X-Forwarded-For with it means the
		# client cannot pick its own address, so per-visitor rate limits apply to each visitor.
		reverse_proxy {$API_URL} {
			header_up Host {upstream_hostport}
			header_up X-Forwarded-For {http.request.header.X-Real-IP}
		}
	}

	handle {
		root * /srv
		@immutable path /_app/immutable/*
		header @immutable Cache-Control "public, max-age=31536000, immutable"
		@sw path /sw.js
		header @sw Cache-Control no-cache
		header Content-Security-Policy "${csp}"
		@unknown {
			not file
			not path_regexp ${known}
		}
		handle @unknown {
			rewrite * /index.html
			file_server {
				status 404
			}
		}
		handle {
			try_files {path} /index.html
			file_server
		}
	}
}
`;

writeFileSync('Caddyfile', caddyfile);
console.log('Caddyfile written with', hashes.split(' ').length, 'script hash(es)');
