#version 330
// 法陣圖層：angle 旋轉、zoom 展開、alpha 透明度、shine 掃光；顏色取原始 SVG。

in vec2 uv;
out vec4 frag;
uniform sampler2D layer;
uniform vec2 center;
uniform float angle, alpha, phase, shine, zoom;
void main() {
  vec2 p = (uv - center) * vec2(1600., 900.);
  mat2 r = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 t = center + r * p / zoom / vec2(1600., 900.);
  vec4 col = texture(layer, t);
  if (any(lessThan(t, vec2(0.))) || any(greaterThan(t, vec2(1.))))
    col = vec4(0.);
  float theta = atan(p.y, p.x);
  float sweep = pow(.5 + .5 * cos(theta - phase * 2. - length(p) * .014), 24.);
  float shimmer = .5 + .5 * sin(length(p) * .09 - phase * 3.);
  frag = vec4(col.rgb * (1. + shine * sweep * 1.3),
              col.a * alpha * (1. - shine * .13 + shine * .13 * shimmer));
}