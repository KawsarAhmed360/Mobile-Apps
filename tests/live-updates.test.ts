import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createLiveUpdates } from '../src/live-updates';

class FakeSource extends EventTarget {
  static instances: FakeSource[] = [];
  readyState = 0;
  constructor(public url: string) { super(); FakeSource.instances.push(this); }
  close() { this.readyState = 2; }
  open() { this.readyState = 1; this.dispatchEvent(new Event('open')); }
  fail() { this.readyState = 0; this.dispatchEvent(new Event('error')); }
  send(type: string) { this.dispatchEvent(new Event(type)); }
}
class FakeDocument extends EventTarget { visibilityState = 'visible'; }
const keys = ['EventSource', 'window', 'document'] as const;
const originals = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
function install(key: typeof keys[number], value: unknown) {
  Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
}

describe('Live updates across browser and phone reconnections', () => {
  let page: FakeDocument;
  beforeEach(() => {
    FakeSource.instances = [];
    page = new FakeDocument();
    install('document', page);
    install('window', new EventTarget());
    install('EventSource', FakeSource);
  });
  afterEach(() => {
    for (const key of keys) {
      const descriptor = originals.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });

  it('shares a single stream and catches up on every connection, including missed changes', () => {
    const live = createLiveUpdates(() => 'http://localhost:3001');
    let first = 0, second = 0;
    const stopFirst = live.subscribe(() => first++);
    const stopSecond = live.subscribe(() => second++);
    assert.equal(FakeSource.instances.length, 1);
    const source = FakeSource.instances[0];
    source.open(); source.send('change');
    assert.deepEqual([first, second], [2, 2]);
    source.fail();
    assert.equal(live.getStatus(), 'reconnecting');
    source.open(); // Another device changed data while this stream was disconnected.
    assert.deepEqual([first, second], [3, 3]);
    assert.equal(live.getStatus(), 'live');
    stopFirst(); source.send('change');
    assert.deepEqual([first, second], [3, 4]);
    stopSecond();
    assert.equal(source.readyState, 2);
  });

  it('recovers a silently stalled stream while healthy heartbeats do not reload data', t => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000 });
    const live = createLiveUpdates(() => '');
    let updates = 0;
    const stop = live.subscribe(() => updates++);
    const first = FakeSource.instances[0];
    first.open();
    for (let i = 0; i < 3; i++) { t.mock.timers.tick(25_000); first.send('heartbeat'); }
    assert.equal(updates, 1);
    assert.equal(FakeSource.instances.length, 1);
    for (let i = 0; i < 9; i++) t.mock.timers.tick(5_000);
    assert.equal(first.readyState, 2);
    assert.equal(FakeSource.instances.length, 2);
    assert.equal(updates, 2); // Background HTTP fallback during reconnection.
    FakeSource.instances[1].open();
    assert.equal(updates, 3);
    stop();
  });

  it('keeps fetching updates when EventSource is unavailable and cleans up timers', t => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000 });
    install('EventSource', undefined);
    const live = createLiveUpdates(() => '');
    let updates = 0;
    const stop = live.subscribe(() => updates++);
    assert.equal(live.getStatus(), 'reconnecting');
    t.mock.timers.tick(15_000);
    assert.equal(updates, 3);
    stop(); t.mock.timers.tick(10_000);
    assert.equal(updates, 3);
  });

  it('uses background fetches when a stream is blocked, then stops polling after reconnect', t => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000 });
    const live = createLiveUpdates(() => '');
    let updates = 0;
    const stop = live.subscribe(() => updates++);
    const source = FakeSource.instances[0];
    source.open(); source.fail();
    t.mock.timers.tick(10_000);
    assert.equal(updates, 3);
    source.open(); t.mock.timers.tick(10_000);
    assert.equal(updates, 4);
    stop();
  });

  it('refreshes on app resume, network return and focus without background polling while hidden', t => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000 });
    const live = createLiveUpdates(() => '');
    let updates = 0;
    const stop = live.subscribe(() => updates++);
    const first = FakeSource.instances[0];
    first.open();
    page.visibilityState = 'hidden'; page.dispatchEvent(new Event('visibilitychange'));
    first.send('change'); first.fail(); t.mock.timers.tick(60_000);
    assert.equal(updates, 1);
    page.visibilityState = 'visible'; page.dispatchEvent(new Event('visibilitychange'));
    assert.equal(first.readyState, 2);
    assert.equal(updates, 2);
    FakeSource.instances.at(-1)!.open();
    window.dispatchEvent(new Event('focus'));
    assert.equal(updates, 4);
    window.dispatchEvent(new Event('offline'));
    assert.equal(live.getStatus(), 'reconnecting');
    window.dispatchEvent(new Event('online'));
    assert.equal(updates, 5);
    FakeSource.instances.at(-1)!.open();
    assert.equal(updates, 6);
    stop();
    window.dispatchEvent(new Event('online')); page.dispatchEvent(new Event('visibilitychange'));
    assert.equal(updates, 6);
  });

  it('switches shop streams and ignores late events from an old connection, even when hidden', () => {
    let base = 'http://localhost:3001';
    const live = createLiveUpdates(() => base);
    let updates = 0;
    const states: string[] = [];
    const stopStatus = live.subscribeStatus(() => states.push(live.getStatus()));
    const stop = live.subscribe(() => updates++);
    const old = FakeSource.instances[0]; old.open();
    page.visibilityState = 'hidden';
    base = 'http://192.168.1.10:3001'; live.restart();
    assert.equal(old.readyState, 2);
    old.send('change'); old.open();
    assert.equal(updates, 1);
    page.visibilityState = 'visible'; page.dispatchEvent(new Event('visibilitychange'));
    const current = FakeSource.instances.at(-1)!;
    assert.equal(current.url, `${base}/api/events`);
    current.open(); old.send('change'); old.fail();
    assert.equal(live.getStatus(), 'live');
    assert.equal(updates, 3);
    assert.deepEqual(states, ['live', 'connecting', 'live']);
    stopStatus(); stop();
  });
});
