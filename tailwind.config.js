/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	theme: {
		extend: {
			fontFamily: {
				display: ['"Rye"', '"Smokum"', 'serif'],
				body: ['"Special Elite"', '"Courier Prime"', 'monospace']
			},
			colors: {
				parchment: '#f3e8c8',
				parchmentDark: '#e0cfa3',
				saddle: '#6b3a1f',
				saddleDark: '#3d1f10',
				rust: '#b84a1c',
				rustDark: '#7c2c0e',
				sunset: '#e9a23b',
				sky: '#d9c896',
				sage: '#657b58',
				outlaw: '#f2c94c',
				outlawStripe: '#1a1a1a',
				noose: '#4a2e19'
			},
			boxShadow: {
				panel: '4px 4px 0 0 #3d1f10',
				button: '3px 3px 0 0 #3d1f10',
				buttonHover: '5px 5px 0 0 #3d1f10'
			},
			keyframes: {
				sway: {
					'0%,100%': { transform: 'rotate(-1.8deg)' },
					'50%': { transform: 'rotate(1.8deg)' }
				},
				dust: {
					'0%': { transform: 'translateX(0) translateY(0)', opacity: '0' },
					'40%': { opacity: '0.6' },
					'100%': { transform: 'translateX(40px) translateY(-10px)', opacity: '0' }
				},
				reveal: {
					'0%': { transform: 'scale(1.6) rotate(-6deg)', opacity: '0' },
					'100%': { transform: 'scale(1) rotate(0)', opacity: '1' }
				},
				wrongShake: {
					'0%,100%': { transform: 'translateX(0)' },
					'20%,60%': { transform: 'translateX(-6px)' },
					'40%,80%': { transform: 'translateX(6px)' }
				},
				tumbleweed: {
					'0%': { transform: 'translateX(-10%) rotate(0)' },
					'100%': { transform: 'translateX(110vw) rotate(720deg)' }
				},
				resultPop: {
					'0%': { transform: 'scale(0.5) rotate(-10deg)', opacity: '0' },
					'60%': { transform: 'scale(1.15) rotate(3deg)', opacity: '1' },
					'100%': { transform: 'scale(1) rotate(0)', opacity: '1' }
				}
			},
			animation: {
				sway: 'sway 4s ease-in-out infinite',
				swaySlow: 'sway 6.5s ease-in-out infinite',
				dust: 'dust 3s ease-out infinite',
				reveal: 'reveal 400ms ease-out',
				wrongShake: 'wrongShake 0.5s ease-in-out',
				tumbleweed: 'tumbleweed 14s linear infinite',
				resultPop: 'resultPop 600ms ease-out'
			}
		}
	}
};
