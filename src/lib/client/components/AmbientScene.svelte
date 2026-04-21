<!--
	Background ambience: distant hills, drifting tumbleweed, swaying signboard.
	Kept under a fixed aspect wrapper so it doesn't obscure foreground content.
	Satisfies the "subtle ambient motion" requirement without impeding play.
-->
<div aria-hidden="true" class="absolute inset-0 pointer-events-none overflow-hidden">
	<!-- Sky gradient + sun glow (parchment-toned) -->
	<div
		class="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-sunset/30 via-parchment/0 to-transparent"
	></div>

	<!-- Distant hills -->
	<svg
		class="absolute bottom-24 inset-x-0 w-full h-32 text-saddle/40"
		viewBox="0 0 800 120"
		preserveAspectRatio="none"
	>
		<path
			fill="currentColor"
			d="M0,80 Q120,20 220,50 T440,55 T660,45 T800,70 L800,120 L0,120 Z"
		/>
	</svg>
	<svg
		class="absolute bottom-16 inset-x-0 w-full h-24 text-saddleDark/40"
		viewBox="0 0 800 80"
		preserveAspectRatio="none"
	>
		<path
			fill="currentColor"
			d="M0,60 Q100,10 200,40 T400,35 T600,45 T800,30 L800,80 L0,80 Z"
		/>
	</svg>

	<!-- Ground line -->
	<div class="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-saddle/30 to-transparent"></div>

	<!-- Rolling tumbleweed -->
	<div
		class="absolute bottom-8 left-0 animate-tumbleweed text-3xl opacity-70"
		style="animation-delay: 0s;"
	>
		🌾
	</div>
	<div
		class="absolute bottom-14 left-0 animate-tumbleweed text-2xl opacity-50"
		style="animation-delay: 5s;"
	>
		🌾
	</div>

	<!-- Swinging saloon sign (top right) -->
	<div class="absolute top-6 right-8 origin-top animate-swaySlow">
		<div
			class="w-16 h-1.5 bg-saddleDark rounded-full shadow-panel mx-auto"
		></div>
		<div
			class="mt-2 px-3 py-1 border-4 border-saddleDark bg-parchment text-saddleDark font-display uppercase text-xs tracking-widest shadow-panel"
		>
			Open
		</div>
	</div>

	<!-- Dust puffs along the ground -->
	<div class="absolute bottom-4 left-1/4 text-xl animate-dust opacity-40">💨</div>
	<div
		class="absolute bottom-6 left-2/3 text-lg animate-dust opacity-40"
		style="animation-delay: 1.5s;"
	>
		💨
	</div>
</div>
