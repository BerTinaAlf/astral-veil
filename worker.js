import { createEngine } from "./engine.js";

let handle;
self.onmessage = ({ data }) => {
  if (data.canvas) {
    handle = createEngine(data.canvas, (id, reason) => self.postMessage({ id, reason }));
  } else handle(data);
};
