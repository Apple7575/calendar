jest.mock('../lib/supabase', () => ({supabase:{}}));
import {albumView, recordAlbumScene, weekStart} from '../lib/friendAlbum';
import {prepareSpeakingImport, registerSpeakingImport, selectedImportLines} from '../lib/speakingImport';
import {makeBackup, openBackup} from '../lib/routineBackup';
import {openSavedData} from '../lib/safeLoad';
import {AUDIT_DAY as DAY, AUDIT_NOW as NOW, AUDIT_OWNER as OWNER, build59Record, jsonCopy} from './build59DataSafety.fixture';
import type {RoutineData} from '../lib/routineModel';

const sentence = 'Quiero un café con leche y un pastel de manzana, por favor.';
const roundTrip = (data:RoutineData) => openBackup(jsonCopy(makeBackup(data, OWNER)), OWNER, NOW).data;
const record = () => {
  const data = recordAlbumScene(build59Record(), {friend:'C01',action:'A25',place:'morning'}, DAY);
  return registerSpeakingImport(data, {id:'audit-import',language:'es',mode:'own',lines:selectedImportLines(prepareSpeakingImport(data,sentence,'own').rows)}, NOW.getTime());
};

test('other fields added since build 58, album and speaking import marks, survive round trips and unrelated corruption', () => {
  const data = record(), expected = jsonCopy(data);
  data.words[0].card.due = 'broken';
  const opened = roundTrip(openSavedData(data, NOW));
  expect(opened.album).toEqual(expected.album);
  expect(opened.speakingImports).toEqual(expected.speakingImports);
  expect(albumView(opened,weekStart(DAY)).scenes).toHaveLength(1);
  expect(prepareSpeakingImport(opened,sentence,'own').rows[0].state).toBe('already');
  expect(JSON.stringify(opened.speakingImports)).not.toContain(sentence);
});

test.each([null, 5, 'broken', {}, {scenes:'broken'}, {scenes:[null,{friend:'C01',action:'constructor',place:'morning',days:[DAY]}]}])('broken album value %j remains recoverable and produces no invalid scene', value => {
  const data = record();
  data.album = {[weekStart(DAY)]:value} as RoutineData['album'];
  const opened = roundTrip(openSavedData(data, NOW));
  expect(opened.album).toEqual(data.album);
  expect(albumView(opened,weekStart(DAY)).scenes).toEqual([]);
  expect(opened.speakingImports).toEqual(data.speakingImports);
});

test('audit limitation: setting aside a corrupt speaking import preserves its row but loses its active duplicate marker', () => {
  const data = record();
  data.speakingImports![0].confirmedChars = -1;
  const broken = jsonCopy(data.speakingImports![0]), opened = roundTrip(openSavedData(data, NOW));
  expect(opened.setAside).toContainEqual({at:NOW.toISOString(),where:'speakingImports[0]',value:broken});
  expect(opened.speakingImports).toEqual([]);
  // Characterization of an unresolved safety gap, not the desired acceptance criterion.
  // Do not silently change reward rules here: report it for the owner to resolve.
  expect(prepareSpeakingImport(opened,sentence,'own').rows[0].state).toBe('new');
});
