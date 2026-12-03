import {studyExampleMatch} from '../lib/studyExampleHighlight';

test.each([
 ['手紙を書いた。','書く','書いた'],
 ['朝ご飯を食べました。','食べる','食べました'],
 ['旅行は楽しかった。','楽しい','楽しかった'],
 ['図書館に行った。','行く','行った'],
 ['昨日は勉強しなかった。','勉強する','勉強しなかった'],
])('highlights the full surface form in %s', (sentence,word,expected)=>{
 const match=studyExampleMatch(sentence,word);
 expect(match&&sentence.slice(match.start,match.start+match.length)).toBe(expected);
});

test('does not highlight a lone stem',()=>{
 expect(studyExampleMatch('書店に寄った。','書く')).toBeUndefined();
});
