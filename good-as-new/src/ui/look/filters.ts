/** What a pencil, a ribbon, a stamp and chalk do to a letter. Used by the style sheet as `filter: url(#gan-…)`. */
import { SVG } from './strokes.ts';

const FILTERS = `
<filter id="gan-pencil" x="-3%" y="-10%" width="106%" height="120%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/>
  <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2 2.15" result="g"/>
  <feComposite in="SourceGraphic" in2="g" operator="in"/>
</filter>
<filter id="gan-print" x="-3%" y="-10%" width="106%" height="120%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="8" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 2.1" result="g"/>
  <feComposite in="d" in2="g" operator="in"/>
</filter>
<filter id="gan-marker" x="-3%" y="-10%" width="106%" height="120%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".12 .5" numOctaves="2" seed="5" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<filter id="gan-stamp" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="21" result="n"/>
  <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.3" result="g"/>
  <feComposite in="SourceGraphic" in2="g" operator="in" result="c"/>
  <feDisplacementMap in="c" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<filter id="gan-chalk" x="-3%" y="-8%" width="106%" height="116%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".34 .62" numOctaves="3" seed="14" result="n"/>
  <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5.5 3.75" result="g"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feComposite in="d" in2="g" operator="in"/>
</filter>
<filter id="gan-paint" x="-3%" y="-8%" width="106%" height="116%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".018 .05" numOctaves="3" seed="6" result="slow"/>
  <feDisplacementMap in="SourceGraphic" in2="slow" scale="5" xChannelSelector="R" yChannelSelector="G"/>
</filter>`;

export function filters(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.innerHTML = FILTERS;
  return svg;
}
