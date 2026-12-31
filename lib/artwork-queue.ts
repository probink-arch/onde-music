const MAX_CONCURRENT = 4;
let active = 0;
const waiting: (() => void)[] = [];

function release() {
  active = Math.max(0, active - 1);
  const next = waiting.shift();
  if (next) next();
}

export function enqueueArtworkTask<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      active += 1;
      task()
        .then(resolve, reject)
        .finally(release);
    };
    if (active < MAX_CONCURRENT) run();
    else waiting.push(run);
  });
}
