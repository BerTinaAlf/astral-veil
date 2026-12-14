import { createEngine } from "./engine.js";

let handle;
self.onmessage = ({ data }) => {
  if (data.canvas) {
    handle = createEngine(
      data.canvas,
      (id, reason) => self.postMessage({ id, reason }),
      id => self.postMessage({ id, type: "first-frame" })
    );
  } else handle(data);
};
