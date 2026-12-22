/**
 * Long builds run in slices: `await breathe()` between two steps lets the browser paint and answer
 * input whenever the current slice has used up its time, and costs nothing when it has not.
 */
const SLICE_MS = 12;
let since = 0;

const channel = new MessageChannel();
const waiting: (() => void)[] = [];
channel.port1.onmessage = () => waiting.shift()?.();

export async function breathe(): Promise<void> {
  if (performance.now() - since < SLICE_MS) return;
  await new Promise<void>((r) => {
    waiting.push(r);
    channel.port2.postMessage(0);
  });
  since = performance.now();
}
