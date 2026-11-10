// BL-120 주간 트렌드 레이더 초안 도구와 BL-123 일본어 내레이션 대본의 형식 검사. 네트워크·유료 호출 없음.
const {buildDraft, renderMarkdown, reasonToSkip, MAX_LINES} = require('../../scripts/trend-radar/radar.cjs');
const sample = require('../../docs/trend-radar/sample-items.json');
const narration = require('../../docs/japanese-narration/script-ep01.json');

type Item = {title: string; url: string; status: string; impact: string; effect: string; date?: string};
const base = (o: Partial<Item> = {}): Item => ({
  title: '소식',
  url: 'https://example.com/a',
  status: '확인',
  impact: '중간',
  effect: '우리에게 이런 뜻',
  date: '2026-11-09',
  ...o,
});

describe('trend radar draft (BL-120)', () => {
  it('never returns more than 3 lines and reports the rest', () => {
    const items = [1, 2, 3, 4, 5].map((n) => base({title: `t${n}`}));
    const d = buildDraft(items);
    expect(d.lines).toHaveLength(MAX_LINES);
    expect(d.leftover).toBe(2);
  });

  it('puts big impact first, then confirmed, then newer', () => {
    const d = buildDraft([
      base({title: 'low', impact: '낮음'}),
      base({title: 'mid-guess', impact: '중간', status: '추정'}),
      base({title: 'mid-old', impact: '중간', date: '2026-11-01'}),
      base({title: 'high', impact: '높음', status: '미확인'}),
      base({title: 'mid-new', impact: '중간', date: '2026-11-09'}),
    ]);
    expect(d.lines.map((l: string) => l.split(' — ')[0])).toEqual(['[미확인] high', '[확인] mid-new', '[확인] mid-old']);
  });

  it('skips items without https link, status, impact or effect and says why', () => {
    expect(reasonToSkip(base({url: 'http://x.com'}))).toMatch(/https/);
    expect(reasonToSkip(base({url: ''}))).toMatch(/https/);
    expect(reasonToSkip(base({status: '맞음'}))).toMatch(/확인\/추정\/미확인/);
    expect(reasonToSkip(base({impact: '엄청'}))).toMatch(/영향/);
    expect(reasonToSkip(base({effect: '  '}))).toMatch(/무슨 뜻/);
    expect(reasonToSkip(base())).toBeNull();
    const d = buildDraft([base(), base({title: '빠질 것', url: ''})]);
    expect(d.lines).toHaveLength(1);
    expect(d.skipped).toEqual([{title: '빠질 것', reason: 'https 출처 링크 없음'}]);
  });

  it('keeps the status label and link on every line, one line each', () => {
    const d = buildDraft([base({title: '두 줄\n제목', effect: '길게\n쓴 글'})]);
    expect(d.lines[0]).toBe('[확인] 두 줄 제목 — 길게 쓴 글 (https://example.com/a)');
  });

  it('handles empty or bad input without throwing', () => {
    expect(buildDraft([]).lines).toEqual([]);
    expect(buildDraft(null as unknown as Item[]).lines).toEqual([]);
    expect(buildDraft([null as unknown as Item]).skipped).toHaveLength(1);
    expect(renderMarkdown(buildDraft([]), '')).toContain('올릴 만한 소식이 없어요');
  });

  it('renders the skipped notes inside a comment so they are not posted', () => {
    const md = renderMarkdown(buildDraft(sample), '2026-11-10');
    expect(md).toContain('## 주간 트렌드 레이더 (2026-11-10)');
    expect(md).toContain('1. [미확인]');
    expect(md).toContain('<!--');
    expect(md.indexOf('뺀 소식')).toBeGreaterThan(md.indexOf('<!--'));
  });
});

describe('Japanese narration script ep01 (BL-123)', () => {
  const lines = narration.lines as {id: string; text: string; tts: string; ko: string; pauseAfterMs: number}[];

  it('is not usable as voice input until the owner agrees', () => {
    expect(narration.voiceConsent).toBe(false);
    expect(narration.status).toBe('draft-not-recorded');
  });

  it('has unique ids and every field filled', () => {
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    for (const l of lines) {
      expect(l.text.trim()).not.toBe('');
      expect(l.tts.trim()).not.toBe('');
      expect(l.ko.trim()).not.toBe('');
      expect(Number.isInteger(l.pauseAfterMs) && l.pauseAfterMs >= 0).toBe(true);
    }
  });

  it('feeds the voice tool kana only, with no kanji or digits to misread', () => {
    for (const l of lines) {
      expect(l.tts).not.toMatch(/[\u4e00-\u9fff0-9０-９]/);
    }
  });
});
