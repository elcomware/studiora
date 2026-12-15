package stylecss

// WaveDividerCSS uses a fixed original silhouette. The element is still a
// native separator; its dimensions and background are ordinary style props.
func WaveDividerCSS(selector string) string {
	return selector + ` {
	display: block;
	border: 0;
	width: 100%;
	max-width: none;
	height: 30px;
	background: currentColor;
	opacity: 1;
	clip-path: polygon(0% 62.8%, 2.5% 65.5%, 5% 65.9%, 7.5% 63.9%, 10% 59.8%, 12.5% 54.0%, 15% 47.0%, 17.5% 39.5%, 20% 32.2%, 22.5% 25.9%, 25% 21.2%, 27.5% 18.5%, 30% 18.1%, 32.5% 20.1%, 35% 24.2%, 37.5% 30.0%, 40% 37.0%, 42.5% 44.5%, 45% 51.8%, 47.5% 58.1%, 50% 62.8%, 52.5% 65.5%, 55% 65.9%, 57.5% 63.9%, 60% 59.8%, 62.5% 54.0%, 65% 47.0%, 67.5% 39.5%, 70% 32.2%, 72.5% 25.9%, 75% 21.2%, 77.5% 18.5%, 80% 18.1%, 82.5% 20.1%, 85% 24.2%, 87.5% 30.0%, 90% 37.0%, 92.5% 44.5%, 95% 51.8%, 97.5% 58.1%, 100% 62.8%, 100% 100%, 0% 100%);
}
@media (forced-colors: active) {
	` + selector + ` { background: transparent; border-block-start: 2px solid CanvasText; height: 0; clip-path: none; }
}
`
}
