// The three .glsl files are unchanged upstream GLSL 330. Adapt their interfaces to WebGL 2.
export const vertex = `#version 300 es
uniform vec4 area, view;
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = area.xy + corner * area.zw;
  gl_Position = vec4((uv - view.xy) / view.zw * vec2(2., -2.), 0., 1.);
}`;

// The original uses a separate full-screen texture per layer. Sample the same
// coordinates from the packed, premultiplied atlas, with transparent borders.
const atlas = `
uniform vec2 offset;
uniform float atlasScale;
uniform vec4 bounds;
vec4 sampleLayer(vec2 t) {
  vec2 pixel = t * vec2(1920.,1080.) + offset;
  vec4 col = texture(layer, (pixel * atlasScale) / vec2(textureSize(layer, 0)));
  if (any(lessThan(pixel,bounds.xy)) || any(greaterThan(pixel,bounds.zw))) return vec4(0.);
  return vec4(col.rgb / max(col.a, .0001), col.a);
}
`;

async function load(name) {
  const url = new URL(`./shaders/animation_${name}.glsl`, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Shader ${name}: HTTP ${response.status}`);
  const src = await response.text();
  return src.replace("#version 330", "#version 300 es\nprecision highp float;");
}

export async function loadShaders() {
  const [background, layer, sparks] = await Promise.all(["background", "layer", "sparks"].map(load));
  return {
    background,
    layer: layer.replace("void main()", atlas + "void main()")
      .replace("texture(layer, t)", "sampleLayer(t)"),
    // The original sums all bodies at each pixel. Use additive blending and
    // shade just the quad around each orbit. GLSL ES pow needs a nonnegative base.
    sparks: sparks.replace("int i = 0; i < 32", "int i = body_count - 1; i < body_count")
      .replaceAll(/pow\((\(r - rr[^;]+?\/[ .0-9]+), 2\.\)/g, "pow(abs($1), 2.)")
  };
}
