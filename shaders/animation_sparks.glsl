#version 330
// 星點：centers/radii 定義軌道；vec3 為光色；指數控制光暈大小；phase
// 驅動週期運動。

in vec2 uv;
out vec4 frag;
uniform vec2 centers[32];
uniform float radii[32];
uniform float phase;
uniform int body_count;
void main() {
  vec3 col = vec3(0.);
  for (int i = 0; i < 32; i++) {
    if (i >= body_count)
      break;
    float n = float(i);
    vec2 p = (uv - centers[i]) * vec2(960., 540.);
    float pulse =
        .35 + .65 * pow(.5 + .5 * sin(phase * (1. + mod(n, 3.)) + n * 1.9), 4.);
    float r = length(p);
    float core = exp(-r * r * .7);
    float halo = exp(-r * r * .015) * .2;
    float cross = exp(-abs(p.x) * 2.0 - abs(p.y) * .2) +
                  exp(-abs(p.y) * 2.0 - abs(p.x) * .2);
    col += vec3(.55, .78, 1.) * (core + halo + cross * .35) * pulse;
    float rr = radii[i];
    float theta = atan(p.y, p.x);
    float cycle = fract(phase / 6.2831853 + n * .137);
    float envelope = pow(sin(cycle * 3.14159265), 2.);
    float ring = exp(-pow((r - rr * (.35 + cycle * 1.35)) / .7, 2.)) * envelope;
    col += vec3(.20, .43, .65) * ring * .30;
    for (int j = 0; j < 3; j++) {
      float a = phase * (1. + mod(n, 2.)) + n + float(j) * 2.0943951;
      vec2 orbit = vec2(cos(a), sin(a)) * (rr * (.72 + float(j) * .18));
      vec2 d = p - orbit;
      float spark = exp(-dot(d, d) * .45) + .14 * exp(-dot(d, d) * .025);
      col += mix(vec3(.48, .76, 1.), vec3(1., .76, .40), float(j) / 2.) * spark;
    }
    float streak = exp(-pow((r - rr) / .8, 2.)) *
                   pow(.5 + .5 * cos(theta - phase * 2. - n), 30.);
    col += vec3(.5, .75, 1.) * streak * .6;
  }
  frag = vec4(col, 1.);
}