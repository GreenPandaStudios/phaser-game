import "./CrtEffect.css";

/** One phosphor/curvature pass for the rendered page, followed by the glass. */
export function CrtEffect() {
	return <>
		<svg className="crt-filters" aria-hidden="true" focusable="false">
			<defs>
				<filter id="crt-phosphor" x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
					<feImage href="/gameAssets/Effects/crt-displacement.png" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="curvature" />
					<feDisplacementMap in="SourceGraphic" in2="curvature" scale="24" xChannelSelector="R" yChannelSelector="G" result="tube" />
					<feColorMatrix in="tube" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red" />
					<feOffset in="red" dx="1.25" result="red-shift" />
					<feColorMatrix in="tube" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green" />
					<feColorMatrix in="tube" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue" />
					<feOffset in="blue" dx="-1.25" result="blue-shift" />
					<feBlend in="red-shift" in2="green" mode="screen" result="rg" />
					<feBlend in="rg" in2="blue-shift" mode="screen" result="rgb" />
					<feGaussianBlur in="rgb" stdDeviation="0.65" result="bloom" />
					<feComposite in="bloom" in2="rgb" operator="arithmetic" k2="0.14" k3="1.08" />
				</filter>
			</defs>
		</svg>
		<div className="crt-overlay" aria-hidden="true" />
	</>;
}
