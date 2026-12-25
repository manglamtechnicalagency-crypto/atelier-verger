// A fixed studio rig in view space with subtle pointer-reactive softboxes.
// Evaluating softboxes against the curved surfaces keeps the highlights razor
// sharp and responsive across every jar without a costly transmission pass.
export const jarVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vLocal;
  varying vec2 vUv;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vEye = -p.xyz;
    vNormal = normalMatrix * normal;
    vLocal = position;
    vUv = uv;
    gl_Position = projectionMatrix * p;
  }
`;

export const jarFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vLocal;
  varying vec2 vUv;
  uniform sampler2D surface;
  uniform float opacity;
  uniform vec2 uPointer;
  uniform vec3 uContentColor;

  float strip(float coord, float center, float width, float feather) {
    float aa = max(feather, fwidth(coord) * 1.25);
    return 1. - smoothstep(width, width + aa, abs(coord - center));
  }

  float hashPaper(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(vEye);
    float facing = clamp(dot(n, eye), 0., 1.);
    float rim = pow(1. - facing, 2.);
    vec3 r = reflect(-eye, n);
    float az = atan(r.x, r.z);
    float y = vLocal.y;

    vec2 sway = clamp(uPointer, -1., 1.);
    vec3 keyDir = normalize(vec3(-.52 + sway.x * .26, .48 + sway.y * .18, .79));
    vec3 fillDir = normalize(vec3(.78 - sway.x * .16, .22, .62));
    float key = max(0., dot(n, keyDir));
    float fill = max(0., dot(n, fillDir));
    vec3 halfVec = normalize(keyDir + eye);
    float softSpec = pow(max(0., dot(n, halfVec)), 18.);

    vec3 rgb;
    float alpha = opacity;

    #ifdef PAPER
      vec3 paper = texture2D(surface, vUv).rgb;
      float grain = (hashPaper(floor(vUv * vec2(2400., 640.))) - .5) * .022;
      float laid = sin(vUv.y * 520.) * .006;
      float diffuse = .48 + .37 * key + .14 * fill + .15 * facing;
      // Subtle satin sheen along the cream stock and foil-warm rule lines
      float sheen = .045 * softSpec * smoothstep(.55, .95, facing);
      rgb = (paper + vec3(grain + laid)) * diffuse * (1. - .34 * rim) + vec3(1., .96, .88) * sheen;
    #endif

    #ifdef PRESERVE
      vec3 pulp = texture2D(surface, vUv + vec2(.5, 0.)).rgb;
      float glow = .44 + .68 * key + .20 * fill + .38 * facing;
      float edge = smoothstep(-.94, -.77, y) * (1. - .42 * smoothstep(.54, .655, y));
      float shade = 1. - .29 * strip(y, -.09, .455, .055);
      // Warm subsurface backlight through fruit pulp and syrup
      float sss = pow(facing, 1.8) * .16;
      vec3 richPulp = pow(max(pulp, vec3(.001)), vec3(.95, 1.20, 1.38));
      rgb = richPulp * glow * shade * (.36 + .64 * edge) * (1. - .76 * rim);
      rgb += uContentColor * sss * (1. - .55 * strip(y, -.09, .45, .05));
      // Glossy top syrup meniscus & shoulder catchlight
      float meniscus = strip(y, .646, .004, .012) * (.55 + .45 * key);
      float syrupGlint = pow(max(0., dot(n, halfVec)), 46.) * .24 * smoothstep(.38, .64, y);
      rgb += vec3(.34, .21, .08) * meniscus + vec3(1., .94, .78) * syrupGlint;
    #endif

    #ifdef GLASS
      float shift = sway.x * .16;
      float windows = strip(az, -1.39 + shift, .084, .048) * .56
                    + strip(az, -1.12 + shift, .015, .028) * .46
                    + strip(az, 1.72 + shift * .7, .044, .040) * .42
                    + strip(az, 1.93 + shift * .7, .014, .024) * .36;
      float spec = windows * (1. - smoothstep(.32, .92, abs(r.y - .16 - sway.y * .08)))
                 + strip(az, -1.24 + shift, .16, .52) * .14
                 + strip(az, 1.80 + shift * .7, .13, .40) * .09
                 + .56 * strip(r.y, .84, .042, .12) * smoothstep(-.2, .85, -r.x)
                 + .36 * strip(r.y, -.74, .028, .15);
      float foot = 1. - smoothstep(-.965, -.885, y);
      float neck = smoothstep(.64, .765, y);
      float shoulder = strip(y, .62, .018, .055) * (.35 + .65 * key);
      float density = .56 * foot + .48 * neck + rim * .92;
      float glint = .58 * strip(y, -.945, .0035, .010)
                  + .44 * strip(y, .754, .0035, .008)
                  + .22 * shoulder;
      // Subtle flint-glass green edge tint + warm preserve caustic in thick glass base
      vec3 flintBase = mix(vec3(.032, .042, .030), uContentColor * .32, foot * .55);
      vec3 highlightCol = vec3(1., .992, .93);
      float reflMix = clamp(spec * 2.55 + glint + .52 * pow(1. - facing, 8.5), 0., 1.);
      rgb = mix(flintBase, highlightCol, reflMix);
      rgb += uContentColor * foot * rim * .22;
      alpha *= clamp(.010 + spec + density + glint, 0., .965);
    #endif

    #ifdef LID
      float ridge = .5 + .5 * sin(vUv.x * 6.283185 * 148.);
      float freq = max(fwidth(vUv.x) * 148., 0.001);
      float grooves = strip(y, .939, .056, .008) * (1. - smoothstep(.24, .68, freq));
      float shift = sway.x * .22;
      float light = .055 + .29 * strip(az, -1.2 + shift, .065, .82)
                  + .15 * strip(az, 1.56 + shift * .6, .12, .80)
                  + .36 * max(r.y, 0.)
                  + .10 * softSpec;
      float spec = light * (1. + grooves * (ridge - .5) * 1.55);
      float trim = strip(y, .854, .0042, .0045) + strip(y, 1.017, .0024, .0045);
      float domeRing = strip(length(vLocal.xz), .36, .008, .016) * smoothstep(1.03, 1.05, y);
      // Brushed charcoal metal body + warm copper/brass rolled rim lines
      rgb = vec3(.90, .84, .73) * (.008 + spec * spec);
      rgb += vec3(1., .56, .18) * trim * (.34 + 2.1 * light);
      rgb += vec3(.22, .19, .15) * (strip(r.y, .8, .015, .12) + domeRing * .45);
    #endif

    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`;
