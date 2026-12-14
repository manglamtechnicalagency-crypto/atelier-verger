// A fixed studio rig in view space. Evaluating softboxes against the curved
// surfaces keeps the highlights responsive without a transmission render pass.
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
  float strip(float coord, float center, float width, float feather) {
    return 1. - smoothstep(width, width + feather, abs(coord - center));
  }
  void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(vEye);
    float facing = clamp(dot(n, eye), 0., 1.);
    float rim = pow(1. - facing, 2.);
    vec3 r = reflect(-eye, n);
    float az = atan(r.x, r.z);
    float y = vLocal.y;
    float key = max(0., dot(n, normalize(vec3(-.54,.46,.79))));
    vec3 rgb;
    float alpha = opacity;

    #ifdef PAPER
      vec3 paper = texture2D(surface, vUv).rgb;
      float diffuse = .49 + .39 * key + .18 * facing;
      rgb = paper * diffuse * (1. - .37 * rim);
    #endif

    #ifdef PRESERVE
      vec3 pulp = texture2D(surface, vUv + vec2(.5,0.)).rgb;
      float glow = .46 + .72 * key + .34 * facing;
      float edge = smoothstep(-.94,-.79,y) * (1. - .48 * smoothstep(.53,.65,y));
      float shade = 1. - .31 * strip(y, -.09, .45, .06);
      rgb = pow(pulp, vec3(.96,1.25,1.45)) * glow * shade
          * (.34 + .66 * edge) * (1. - .82 * rim);
      rgb += vec3(.25,.13,.03) * strip(y,.648,.002,.009);
    #endif

    #ifdef GLASS
      float windows = strip(az, -1.39,.084,.056) * .53
                    + strip(az, -1.13,.014,.035) * .42
                    + strip(az, 1.72,.042,.046) * .39
                    + strip(az, 1.92,.013,.03) * .34;
      float spec = windows * (1. - smoothstep(.32,.92,abs(r.y - .16)))
                 + strip(az,-1.24,.15,.54) * .13
                 + strip(az,1.8,.12,.41) * .085
                 + .53 * strip(r.y,.84,.04,.13) * smoothstep(-.2,.85,-r.x)
                 + .32 * strip(r.y,-.74,.025,.17);
      float foot = 1. - smoothstep(-.96,-.89,y);
      float neck = smoothstep(.65,.76,y);
      float density = .57 * foot + .48 * neck + rim * .94;
      float glint = .52 * strip(y,-.945,.003,.012) + .38 * strip(y,.754,.003,.009);
      rgb = mix(vec3(.027,.033,.021),vec3(1.,.99,.91),
                clamp(spec * 2.5 + glint + .48 * pow(1. - facing, 9.),0.,1.));
      alpha *= clamp(.012 + spec + density + glint,0.,.96);
    #endif

    #ifdef LID
      float ridge = .5 + .5 * sin(vUv.x * 6.283185 * 148.);
      float grooves = strip(y,.939,.056,.009) * (1. - smoothstep(.24,.63,fwidth(vUv.x)*148.));
      float light = .05 + .26 * strip(az,-1.2,.06,.85)
                  + .13 * strip(az,1.56,.12,.83) + .33 * max(r.y,0.);
      float spec = light * (1. + grooves * (ridge - .5) * 1.45);
      float trim = strip(y,.854,.004,.005) + strip(y,1.017,.002,.005);
      rgb = vec3(.89,.83,.72) * (.006 + spec * spec);
      rgb += vec3(1.,.54,.15) * trim * (.3 + 2. * light);
      rgb += vec3(.16,.14,.11) * strip(r.y,.8,.015,.12);
    #endif

    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`;
