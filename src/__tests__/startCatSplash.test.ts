import fs from 'fs';
import path from 'path';
// BL-111: 시작 화면은 검정 고정 하나, 그림은 Diana의 splash-A-dark(1170×2532, 글자 없음).
const root = path.join(__dirname, '../..');
test('splash stays black-fixed and uses the full-screen cat picture', () => {
  const splash = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo.splash;
  expect(splash).toMatchObject({image: './assets/splash-icon.png', resizeMode: 'contain', backgroundColor: '#000000'});
  const png = fs.readFileSync(path.join(root, 'assets/splash-icon.png'));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1170, 2532]);
});
