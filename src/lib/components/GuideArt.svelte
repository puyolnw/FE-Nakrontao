<script lang="ts">
	export type GuideArtKind = 'dress' | 'offerings' | 'incense' | 'pray' | 'vow' | 'rain';

	let { kind, alt = '' }: { kind: GuideArtKind; alt?: string } = $props();
</script>

<div class="art-frame" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : 'true'}>
	<svg viewBox="0 0 360 270" fill="none" xmlns="http://www.w3.org/2000/svg">
		<defs>
			<radialGradient id="wash-{kind}" cx="50%" cy="46%" r="54%">
				<stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
				<stop offset="68%" stop-color="var(--accent)" stop-opacity="0.06" />
				<stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
			</radialGradient>
			<linearGradient id="paper-{kind}" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0%" stop-color="var(--bg-tint)" stop-opacity="0.55" />
				<stop offset="100%" stop-color="var(--bg-sunken)" stop-opacity="0.92" />
			</linearGradient>
		</defs>

		<!-- Editorial paper plate & fine double border -->
		<rect x="0" y="0" width="360" height="270" fill="url(#paper-{kind})" />
		<circle cx="180" cy="128" r="118" fill="url(#wash-{kind})" />
		<rect x="12" y="12" width="336" height="246" rx="14" stroke="var(--line-strong)" stroke-width="0.9" stroke-opacity="0.55" />
		<rect x="18" y="18" width="324" height="234" rx="10" stroke="var(--line)" stroke-width="0.7" stroke-dasharray="3 4" stroke-opacity="0.75" />

		<!-- Delicate corner filigree arcs -->
		<path d="M22 36 C22 26, 26 22, 36 22 M324 22 C334 22, 338 26, 338 36 M22 234 C22 244, 26 248, 36 248 M324 248 C334 248, 338 244, 338 234" stroke="var(--accent)" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round" />

		{#if kind === 'dress'}
			<!-- Step 1: Traditional Isan shrine wooden archway + respectful figure with woven shoulder cloth -->
			<!-- Soft tree canopy foliage lines -->
			<path d="M36 168 C40 120, 72 92, 108 98 M44 196 C54 148, 80 126, 104 134" stroke="var(--fg-muted)" stroke-width="1.1" stroke-opacity="0.45" stroke-linecap="round" />
			<path d="M324 166 C318 122, 290 98, 254 104 M314 198 C302 156, 282 134, 258 140" stroke="var(--fg-muted)" stroke-width="1.1" stroke-opacity="0.45" stroke-linecap="round" />

			<!-- Shrine gateway silhouette (curved Thai gable & eaves) -->
			<path d="M84 118 Q132 104 180 62 Q228 104 276 118" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
			<path d="M100 114 Q142 102 180 72 Q218 102 260 114" stroke="var(--accent)" stroke-width="1.2" stroke-opacity="0.75" stroke-linecap="round" />
			<path d="M74 122 Q86 114 96 118 M286 122 Q274 114 264 118" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" />
			<path d="M180 46 L180 62 M173 56 Q180 48 187 56" stroke="var(--accent)" stroke-width="1.4" stroke-linecap="round" />
			<!-- Wooden gate pillars & lintel -->
			<path d="M114 114 L114 224 M124 114 L124 224 M236 114 L236 224 M246 114 L246 224" stroke="var(--fg)" stroke-width="1.5" stroke-opacity="0.82" stroke-linecap="round" />
			<path d="M108 134 H252 M124 142 H236" stroke="var(--accent)" stroke-width="1.3" stroke-linecap="round" />

			<!-- Respectful visitor standing modestly with hands gently folded (wai / serene posture) -->
			<circle cx="180" cy="145" r="11" stroke="var(--fg)" stroke-width="1.7" />
			<path d="M169 143 C172 132, 188 132, 191 143" stroke="var(--fg)" stroke-width="1.5" stroke-linecap="round" />
			<!-- Modest collared top & Isan woven shawl sash -->
			<path d="M160 190 C161 168, 168 160, 180 160 C192 160, 199 168, 200 190" stroke="var(--fg)" stroke-width="1.6" stroke-linecap="round" />
			<path d="M166 164 L192 198 M172 161 L197 192" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" />
			<!-- Folded hands in front of chest -->
			<path d="M174 178 Q180 166 186 178 Q180 183 174 178 Z" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)" stroke-width="1.4" stroke-linejoin="round" />
			<!-- Long traditional sarong / modest lower garment -->
			<path d="M162 192 L156 224 H204 L198 192" stroke="var(--fg)" stroke-width="1.5" stroke-linejoin="round" />
			<path d="M159 212 H201" stroke="var(--accent)" stroke-width="1.1" stroke-dasharray="4 3" />
			<!-- Ground path line -->
			<path d="M72 225 Q180 222 288 225" stroke="var(--line-strong)" stroke-width="1.3" stroke-linecap="round" />

		{:else if kind === 'offerings'}
			<!-- Step 2: Thai pedestal tray (พานบูชา) with folded lotus buds, 3 incense sticks & twin candles -->
			<!-- Pedestal tray (Phan) -->
			<path d="M98 176 H262 Q250 198 220 202 H140 Q110 198 98 176 Z" fill="var(--accent)" fill-opacity="0.14" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round" />
			<path d="M152 202 C156 218, 140 228, 128 232 H232 C220 228, 204 218, 208 202" stroke="var(--accent)" stroke-width="1.7" stroke-linejoin="round" />
			<path d="M112 184 H248" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.65" />

			<!-- Lotus buds (3 folded traditional lotus flowers) -->
			<g stroke="var(--fg)" stroke-width="1.5" stroke-linejoin="round">
				<!-- Left lotus -->
				<path d="M132 175 C118 160, 118 134, 134 116 C150 134, 150 160, 136 175" fill="var(--accent)" fill-opacity="0.12" />
				<path d="M134 116 C128 138, 129 158, 134 175 C139 158, 140 138, 134 116" stroke="var(--accent)" stroke-width="1.2" />
				<!-- Center tall lotus -->
				<path d="M178 175 C158 152, 160 116, 180 92 C200 116, 202 152, 182 175" fill="var(--accent)" fill-opacity="0.2" />
				<path d="M180 92 C170 124, 172 152, 180 175 C188 152, 190 124, 180 92" stroke="var(--accent)" stroke-width="1.3" />
				<!-- Right lotus -->
				<path d="M224 175 C210 160, 210 134, 226 116 C242 134, 242 160, 228 175" fill="var(--accent)" fill-opacity="0.12" />
				<path d="M226 116 C220 138, 221 158, 226 175 C231 158, 232 138, 226 116" stroke="var(--accent)" stroke-width="1.2" />
			</g>

			<!-- Pair of beeswax candles leaning gracefully beside offerings -->
			<path d="M108 164 L124 88 L131 90 L115 166" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
			<path d="M128 84 Q129 74 132 82 Q130 88 128 84" stroke="var(--accent)" stroke-width="1.3" />
			<path d="M252 164 L236 88 L229 90 L245 166" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
			<path d="M232 84 Q231 74 228 82 Q230 88 232 84" stroke="var(--accent)" stroke-width="1.3" />

			<!-- Bundle of 3 incense sticks tied with ceremonial thread -->
			<path d="M168 176 L154 74 M180 176 L180 68 M192 176 L206 74" stroke="var(--fg-muted)" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.7" />
			<!-- Decorative floral garland drape below tray -->
			<path d="M126 196 Q180 218 234 196" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="2 3" stroke-linecap="round" />

		{:else if kind === 'incense'}
			<!-- Step 3: Lit incense urn (กระถางธูป) with calligraphic rising smoke & soft candle glow -->
			<!-- Twin soft candlelight auras -->
			<circle cx="96" cy="148" r="26" fill="var(--accent)" fill-opacity="0.08" />
			<circle cx="264" cy="148" r="26" fill="var(--accent)" fill-opacity="0.08" />
			<!-- Left & right slender candlesticks -->
			<path d="M96 154 V216 M86 216 H106 M91 174 Q96 178 101 174" stroke="var(--fg)" stroke-width="1.4" stroke-linecap="round" />
			<path d="M96 134 C91 142, 93 150, 96 152 C99 150, 101 142, 96 134 Z" fill="var(--accent)" fill-opacity="0.45" stroke="var(--accent)" stroke-width="1.2" />
			<path d="M264 154 V216 M254 216 H274 M259 174 Q264 178 269 174" stroke="var(--fg)" stroke-width="1.4" stroke-linecap="round" />
			<path d="M264 134 C259 142, 261 150, 264 152 C267 150, 269 142, 264 134 Z" fill="var(--accent)" fill-opacity="0.45" stroke="var(--accent)" stroke-width="1.2" />

			<!-- Ornate brass incense urn (center) -->
			<path d="M132 168 H228 L216 210 Q180 222 144 210 Z" fill="var(--accent)" fill-opacity="0.14" stroke="var(--accent)" stroke-width="1.9" stroke-linejoin="round" />
			<path d="M126 164 Q180 158 234 164 L228 171 H132 Z" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round" />
			<path d="M150 214 L144 226 H216 L210 214" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round" />
			<!-- Lotus band engraving on urn -->
			<path d="M148 188 Q164 178 180 188 Q196 178 212 188" stroke="var(--accent)" stroke-width="1.1" stroke-opacity="0.7" />
			<circle cx="180" cy="196" r="5" stroke="var(--accent)" stroke-width="1.1" stroke-opacity="0.75" />

			<!-- Three incense sticks & glowing ember tips -->
			<path d="M168 162 L156 104 M180 162 L180 96 M192 162 L204 104" stroke="var(--fg)" stroke-width="1.8" stroke-linecap="round" />
			<circle cx="156" cy="102" r="3" fill="var(--accent)" />
			<circle cx="180" cy="94" r="3.4" fill="var(--accent)" />
			<circle cx="204" cy="102" r="3" fill="var(--accent)" />

			<!-- Calligraphic rising incense smoke wisps -->
			<path d="M156 98 C144 82, 166 66, 154 48" stroke="var(--fg-muted)" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round" />
			<path d="M180 90 C196 72, 168 54, 184 36" stroke="var(--accent)" stroke-width="1.3" stroke-opacity="0.7" stroke-linecap="round" />
			<path d="M204 98 C216 80, 196 66, 208 48" stroke="var(--fg-muted)" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round" />
			<path d="M70 226 H290" stroke="var(--line-strong)" stroke-width="1.2" stroke-linecap="round" />

		{:else if kind === 'pray'}
			<!-- Step 4: Graceful hands joined in prayer (พนมมือ) with serene aura & lotus petals -->
			<!-- Concentric serene meditation arcs -->
			<circle cx="180" cy="135" r="76" stroke="var(--accent)" stroke-width="0.9" stroke-opacity="0.32" stroke-dasharray="4 5" />
			<circle cx="180" cy="135" r="54" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.48" />

			<!-- Left & right joined hands silhouette in fine continuous ink line -->
			<path d="M152 214 C150 184, 152 156, 162 126 C167 110, 174 96, 180 86 C186 96, 193 110, 198 126 C208 156, 210 184, 208 214" fill="var(--accent)" fill-opacity="0.14" stroke="var(--fg)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
			<!-- Inner finger contour / thumb line -->
			<path d="M180 86 V188" stroke="var(--accent)" stroke-width="1.3" stroke-opacity="0.85" stroke-linecap="round" />
			<path d="M167 166 C162 152, 163 138, 170 128 M193 166 C198 152, 197 138, 190 128" stroke="var(--fg)" stroke-width="1.3" stroke-opacity="0.7" stroke-linecap="round" />
			<!-- Wrist sleeves / cuffs -->
			<path d="M144 218 Q180 208 216 218" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" />

			<!-- Drifting lotus petals / calm light sparkles -->
			<path d="M104 114 C112 106, 120 112, 114 122 C108 120, 104 118, 104 114 Z" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity="0.2" />
			<path d="M254 110 C246 102, 238 108, 244 118 C250 116, 254 114, 254 110 Z" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity="0.2" />
			<path d="M122 178 C128 172, 134 178, 128 186 C123 184, 122 181, 122 178 Z" stroke="var(--fg-muted)" stroke-width="1.1" />
			<path d="M238 178 C232 172, 226 178, 232 186 C237 184, 238 181, 238 178 Z" stroke="var(--fg-muted)" stroke-width="1.1" />
			<!-- Radiating halo rays at fingertip crown -->
			<path d="M180 54 V68 M156 62 L164 74 M204 62 L196 74" stroke="var(--accent)" stroke-width="1.4" stroke-linecap="round" />

		{:else if kind === 'vow'}
			<!-- Step 5: Returning in gratitude — Thai flower garland (พวงมาลัย) & offering bowl -->
			<!-- Ceremonial offering bowl / khan -->
			<path d="M108 176 H252 C246 206, 224 222, 180 222 C136 222, 114 206, 108 176 Z" fill="var(--accent)" fill-opacity="0.14" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round" />
			<path d="M124 190 H236" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.6" />
			<path d="M148 222 L140 232 H220 L212 222" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round" />

			<!-- Braided Thai Phuang Malai garland -->
			<path d="M180 78 C154 78, 138 98, 138 122 C138 148, 156 164, 180 164 C204 164, 222 148, 222 122 C222 98, 206 78, 180 78 Z" stroke="var(--fg)" stroke-width="2" />
			<path d="M180 90 C162 90, 150 105, 150 122 C150 140, 164 152, 180 152 C196 152, 210 140, 210 122 C210 105, 198 90, 180 90 Z" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="3 3" />
			<!-- Garland ribbons & jasmine tails (อุบะ) -->
			<path d="M172 164 L164 196 M180 166 L180 202 M188 164 L196 196" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" />
			<circle cx="164" cy="198" r="3" fill="var(--accent)" />
			<circle cx="180" cy="204" r="3.5" fill="var(--accent)" />
			<circle cx="196" cy="198" r="3" fill="var(--accent)" />
			<!-- Blossom nodes around garland -->
			<circle cx="180" cy="78" r="5" fill="var(--bg-sunken)" stroke="var(--accent)" stroke-width="1.5" />
			<circle cx="144" cy="144" r="4" fill="var(--bg-sunken)" stroke="var(--accent)" stroke-width="1.4" />
			<circle cx="216" cy="144" r="4" fill="var(--bg-sunken)" stroke="var(--accent)" stroke-width="1.4" />
			<path d="M78 232 H282" stroke="var(--line-strong)" stroke-width="1.2" stroke-linecap="round" />

		{:else}
			<!-- Rain ceremony: Stylized Thai sky clouds (ลายเมฆ), blessing rain & golden rice panicles -->
			<!-- Stylized swirling cloud lines -->
			<path d="M84 92 C84 76, 102 68, 116 76 C126 58, 154 56, 168 72 C182 60, 206 62, 216 78 C230 70, 250 76, 254 92 C268 92, 276 104, 268 114 H86 C72 114, 72 96, 84 92 Z" fill="var(--accent)" fill-opacity="0.1" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round" />
			<path d="M108 100 Q124 88 140 98 M194 98 Q210 86 228 96" stroke="var(--accent)" stroke-width="1.1" stroke-linecap="round" />

			<!-- Gentle diagonal rainlines -->
			<g stroke="var(--fg-muted)" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.72" stroke-dasharray="6 5">
				<path d="M110 124 L98 164" />
				<path d="M142 124 L130 170" />
				<path d="M174 124 L162 174" />
				<path d="M206 124 L194 170" />
				<path d="M238 124 L226 164" />
			</g>

			<!-- Slender bowing rice stalks (รวงข้าวทุ่งกุลา) nourished by rain -->
			<path d="M134 226 C134 196, 146 176, 164 166" stroke="var(--fg)" stroke-width="1.5" stroke-linecap="round" />
			<path d="M150 174 L158 170 M155 170 L164 167 M146 180 L154 176" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" />
			<path d="M180 226 C180 192, 194 168, 214 156" stroke="var(--fg)" stroke-width="1.6" stroke-linecap="round" />
			<path d="M196 168 L206 163 M202 162 L212 158 M191 175 L200 170" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" />
			<path d="M222 226 C220 202, 230 184, 246 176" stroke="var(--fg)" stroke-width="1.4" stroke-linecap="round" />
			<path d="M232 184 L240 180 M237 179 L245 176" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" />

			<!-- Soft rice-field earth contour -->
			<path d="M56 226 Q180 218 304 226" stroke="var(--line-strong)" stroke-width="1.3" stroke-linecap="round" />
		{/if}
	</svg>
</div>

<style>
	.art-frame {
		position: relative;
		width: 100%;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		background: var(--bg-sunken);
	}
	.art-frame svg {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
