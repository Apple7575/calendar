import {SUBJECTS} from '../lib/bookStudy';
// BL-117: 공부 주제 마지막에 '기타'. 주제는 이름 글자로만 집계되므로 보상 규칙은 다른 주제와 같다.
test('기타 is the last study subject and the first stays the default', () => {
  expect(SUBJECTS[SUBJECTS.length - 1]).toBe('기타');
  expect(SUBJECTS[0]).toBe('전기공사기사 실기');
  expect(new Set(SUBJECTS).size).toBe(SUBJECTS.length);
});
