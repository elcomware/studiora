package stylecss

// MirroredIconCSS turns left and right arrows round on right-to-left pages.
// The parent carries the test, since :dir() is defined for HTML elements.
const MirroredIconCSS = ":dir(rtl) > svg.studiora-directional { transform: scaleX(-1); }\n"
