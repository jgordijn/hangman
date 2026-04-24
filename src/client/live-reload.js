export function connectLiveReload({ endpoint, eventSourceFactory, reload }) {
  if (!endpoint || !eventSourceFactory) {
    return null;
  }

  const source = new eventSourceFactory(endpoint);
  source.onmessage = () => {
    if (typeof source.close === 'function') {
      source.close();
    }

    reload();
  };
  source.onerror = () => {};
  return source;
}

export function bootLiveReload({
  document,
  eventSourceFactory = globalThis.EventSource,
  reload = () => globalThis.location.reload(),
}) {
  const endpoint = document?.body?.dataset?.liveReload;
  return connectLiveReload({ endpoint, eventSourceFactory, reload });
}
