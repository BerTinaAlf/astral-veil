#version 330
// 背景星雲：flow_amount 調整流速視覺幅度；波動頻率為整數週期，保持無縫。

in vec2 uv;
out vec4 frag;
uniform sampler2D neb;
uniform float phase;
uniform float flow_amount;
void main() {
  vec2 q = uv;
  vec2 flow = flow_amount * .028 *
              vec2(sin(q.y * 9. + phase) + .4 * cos(q.x * 13. - phase * 2.),
                   cos(q.x * 8. - phase) + .4 * sin(q.y * 14. + phase * 2.));
  vec3 a = texture(neb, clamp(q + flow, vec2(.001), vec2(.999))).rgb;
  vec3 b = texture(neb, clamp(q - flow * .55, vec2(.001), vec2(.999))).rgb;
  float wave = sin(q.x * 11. + phase) * cos(q.y * 7. - phase);
  vec2 flow2 = flow_amount * .016 *
               vec2(cos(q.y * 15. - phase * 2.), sin(q.x * 12. + phase));
  vec3 far = texture(neb, clamp(q + flow2, vec2(.001), vec2(.999))).rgb;
  vec3 cloud = mix(mix(a, b, .35 + .15 * sin(phase)), far, .2);
  float shafts = pow(
      max(0., sin(q.x * 18. + q.y * 7. + phase + sin(q.y * 5. - phase))), 12.);
  frag =
      vec4(cloud * (1.06 + .20 * wave) + vec3(.012, .025, .042) * shafts, 1.);
}