import {createButtonSoundStore, OFF_BUTTON_SOUND} from '../lib/buttonSoundStore';

function fixture() {
  const storage = {getItem: jest.fn<Promise<string|null>, [string]>().mockResolvedValue(null), setItem: jest.fn<Promise<void>, [string,string]>().mockResolvedValue(undefined)};
  return {storage, store: createButtonSoundStore(storage)};
}
const selected = {soundId: 'wood-tap', volume: 'quiet'} as const;

test('first use, corrupt values and anonymous accounts stay off', async () => {
  const {store,storage} = fixture();
  expect(store.read('a').preference).toEqual(OFF_BUTTON_SOUND);
  await store.load('a');
  expect(store.read('a').preference).toEqual(OFF_BUTTON_SOUND);
  storage.getItem.mockResolvedValueOnce('{"soundId":"external","volume":"loud"}');
  await store.load('b');
  expect(store.read('b').preference).toEqual(OFF_BUTTON_SOUND);
  await expect(store.save('',selected)).rejects.toThrow();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('runtime only changes after actual storage success; failed save retains selection', async () => {
  const {store,storage} = fixture();
  await store.load('a');
  let finish!:()=>void;
  storage.setItem.mockImplementationOnce(()=>new Promise<void>(resolve=>{finish=resolve}));
  const pending=store.save('a',selected);
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  expect(store.read('a').preference.soundId).toBeNull();
  finish();await pending;
  expect(store.read('a').preference).toEqual(selected);
  storage.setItem.mockRejectedValueOnce(new Error('disk'));
  await expect(store.save('a',OFF_BUTTON_SOUND)).rejects.toThrow('disk');
  expect(store.read('a').preference).toEqual(selected);
});

test('late loads and queued writes remain isolated to their original account', async () => {
  const {store,storage} = fixture();
  let finish!:(v:string)=>void;
  storage.getItem.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}));
  const old=store.load('a');
  await store.load('b');
  finish(JSON.stringify(selected));await old;
  expect(store.read('b').preference).toEqual(OFF_BUTTON_SOUND);
  await Promise.all([store.save('a',OFF_BUTTON_SOUND),store.save('a',selected)]);
  expect(store.read('a').preference).toEqual(selected);
  expect(storage.setItem.mock.calls[0][0]).not.toBe(storage.getItem.mock.calls[1][0]);
});

test('read failure remains explicit and retries; invalid writes fail closed', async () => {
  const {store,storage} = fixture();
  storage.getItem.mockRejectedValueOnce(new Error('disk'));
  await store.load('a');
  expect(store.read('a').error).toBeTruthy();
  expect(store.read('a').preference.soundId).toBeNull();
  await store.load('a');
  expect(store.read('a').error).toBeNull();
  await expect(store.save('a',{soundId:'bad',volume:'quiet'} as never)).rejects.toThrow();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('a read failure never overwrites an unread normal preference on disk',async()=>{
  const {store,storage}=fixture();
  storage.getItem.mockRejectedValueOnce(new Error('disk read'));
  await store.load('a');
  await expect(store.save('a',OFF_BUTTON_SOUND)).rejects.toThrow();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.getItem).toHaveBeenCalledTimes(1);
  await store.load('a');
  await store.save('a',selected);
  expect(store.read('a').preference).toEqual(selected);
});

test('ABA scope rejects late pref and old cleanup cannot clear the new scope',async()=>{
  const {store,storage}=fixture();
  let finish!:(v:string)=>void;
  storage.getItem.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}));
  const old=store.openScope('a');await Promise.resolve();await Promise.resolve();
  old.close();
  const next=store.openScope('a');await next.ready;
  await store.save('a',selected);
  finish(JSON.stringify(OFF_BUTTON_SOUND));await old.ready;
  old.close();
  expect(store.read('a').preference).toEqual(selected);
  expect(store.read('a').loaded).toBe(true);
});

test('new scope waits for a previous in-flight disk write before loading',async()=>{
  const {store,storage}=fixture();
  const old=store.openScope('a');await old.ready;
  let finish!:()=>void;
  storage.setItem.mockImplementationOnce(()=>new Promise<void>(resolve=>{finish=resolve}));
  const saving=store.save('a',selected);
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  old.close();
  storage.getItem.mockResolvedValue(JSON.stringify(selected));
  const next=store.openScope('a');
  expect(store.read('a').loaded).toBe(false);
  finish();await saving;await next.ready;
  expect(store.read('a').preference).toEqual(selected);
  old.close();expect(store.read('a').loaded).toBe(true);
});
