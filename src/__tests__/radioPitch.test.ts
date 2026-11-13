const mockSounds: any[] = [];
jest.mock('expo-av', () => ({
  Audio: {
    PitchCorrectionQuality: {Low: 'low', Medium: 'timeDomain', High: 'spectral'},
    setAudioModeAsync: jest.fn(async () => {}),
    Sound: {createAsync: jest.fn(async (source: unknown, status: any) => {
      const sound: any = {source, status: {...status}, playAsync: jest.fn(async () => ({isLoaded: true, isPlaying: true})), pauseAsync: jest.fn(async () => {}),
        setRateAsync: jest.fn(async () => {}), unloadAsync: jest.fn(async () => {}), setOnPlaybackStatusUpdate: jest.fn(),
        getStatusAsync: jest.fn(async () => ({isLoaded: true, positionMillis: 0}))};
      mockSounds.push(sound); return {sound};
    })},
  },
}));
jest.mock('../lib/studyAudio', () => ({resolveStudyAudio: () => null}));
jest.mock('../lib/remoteStudyAudio', () => ({cachedRemoteAudio: async () => null}));
import {setLongRate, startLongRadio, stopLongRadio, speechPitch, type LongResolver} from '../lib/longRadioPlayer';
import {speechPitch as commutePitch} from '../lib/commuteRadioPlayer';

/** Faster radio must not sound higher: iOS defaults to Varispeed unless a pitch algorithm is passed. */
const files: LongResolver = s => ({source: `file-${s.id}` as any});
const clips = () => mockSounds.filter(s => s.source !== 'keepalive');

afterEach(async () => { await stopLongRadio(); mockSounds.length = 0; });

test('both radios ask for the speech-quality pitch algorithm', () => {
  expect(speechPitch()).toBe('spectral');
  expect(commutePitch()).toBe('spectral');
});

test('long radio loads clips with pitch kept, and keeps it when the speed changes', async () => {
  await startLongRadio([{id: 'a', ja: 'a'}], files, 0, 'keepalive' as any);
  expect(clips()[0].status).toMatchObject({shouldCorrectPitch: true, pitchCorrectionQuality: 'spectral'});
  await setLongRate(1.5);
  expect(clips()[0].setRateAsync).toHaveBeenCalledWith(1.5, true, 'spectral');
});
