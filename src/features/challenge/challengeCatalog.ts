import type {ImageSourcePropType} from 'react-native';

export type ChallengeKind='presentation'|'imitation';
export type ChallengeCard={id:string;title:string;description:string;cover:ImageSourcePropType;video?:string;source?:string;sourceLabel?:string;cue?:string;lines?:string[];note?:string};

export const presentations:readonly ChallengeCard[]=[
  {"id":"marketing","title":"미미미누 · 대학생 마케팅 PT","description":"제미나이 마케팅 제안","video":"https://www.youtube.com/shorts/nQyFNOtDvCQ","cue":"대학생이 겪는 상황에서 아이디어 제안으로 넘어가는 부분.",cover:require('../../../assets/challenge-covers/challenge-c05-c-talk.webp')},
  {"id":"pt2","title":"미미미누 · 신제품 고객 PT","description":"미미미생 · LG생활건강","video":"https://www.youtube.com/watch?v=k_VdQ7Yxw5E","cue":"제품 특징을 고객이 써보고 싶은 이유로 설명하는 부분.",cover:require('../../../assets/challenge-covers/challenge-pt2.webp')},
  {"id":"pt3","title":"미미미생 · 신입사원 PT","description":"LG생활건강 · 사내 제안","video":"https://www.youtube.com/watch?v=rBLdlOCFDwQ","cue":"제안 배경을 짚고 핵심 메시지를 전달하는 부분.",cover:require('../../../assets/challenge-covers/challenge-pt3.webp')},
  {"id":"demo","title":"정주영 창업경진대회 · 결선 피칭","description":"2025 데모데이 · 팀별 발표","video":"https://www.youtube.com/watch?v=PWY_TQYMNBY","cue":"한 팀을 골라 문제와 제품을 소개하는 도입을 연습해요.",cover:require('../../../assets/challenge-covers/challenge-demo.webp')},
  {"id":"keynote","title":"최수연 · DAN25 오프닝 키노트","description":"네이버 · 연결의 진화, 경험의 확장","source":"https://dan.naver.com/25/sessions","sourceLabel":"공식 세션 영상 목록","cue":"지난 발표의 메시지와 새로 공개할 서비스를 잇는 부분.",cover:require('../../../assets/challenge-covers/challenge-keynote.webp')},
  {"id":"product","title":"네이버 DAN25 · 사용자가 이끄는 경험","description":"네이버 · 제품 발표","video":"https://www.youtube.com/watch?v=jE6PxeZzF2s","cue":"사용자 데이터를 제품 의사결정의 근거로 설명하는 부분.",cover:require('../../../assets/challenge-covers/challenge-product.webp')},
  {"id":"persona","title":"네이버 DAN25 · PersonA","description":"네이버 · 기술 발표","source":"https://d2.naver.com/news/9333656","sourceLabel":"공식 기술 세션 영상 안내","cue":"해결할 문제와 시스템 구현을 차례로 소개하는 부분.",cover:require('../../../assets/challenge-covers/challenge-persona.webp')},
];

export const imitations:readonly ChallengeCard[]=[
  {
    id:'practice-chicken-call',title:'극한직업 톤 · 주문 전화',description:'5문장 · 빠르고 또렷한 전화 응대',
    note:'암송용 창작 대본',
    lines:[
      '네, 주문 도와드리겠습니다!',
      '매운맛 하나에 순한맛 하나, 맞으시죠?',
      '소스는 따로 담아 드릴게요.',
      '지금 막 튀기기 시작해서 십오 분쯤 걸립니다.',
      '도착하시면 주문하신 이름만 말씀해 주세요!',
    ],
    cover:require('../../../assets/challenge-covers/challenge-chicken.webp'),
  },
  {
    id:'practice-detective-witness',title:'살인의 추억 톤 · 늦은 밤의 질문',description:'5문장 · 가벼운 인사에서 낮은 추궁으로',
    note:'암송용 창작 대본',
    lines:[
      '이 시간까지 불이 켜져 있네요.',
      '어젯밤에도 여기 계셨어요?',
      '그럼 마지막 버스가 지나갈 때쯤 누가 문을 두드렸는지도 아시겠네요.',
      '얼굴이 기억 안 나면 목소리부터 떠올려 보세요.',
      '천천히요, 처음 들은 말부터요.',
    ],
    cover:require('../../../assets/challenge-covers/challenge-detective.webp'),
  },
  {
    id:'practice-king-seer',title:'관상 톤 · 거울 속의 얼굴',description:'6문장 · 여유 있게 시작해 마지막 질문에 힘 싣기',
    note:'암송용 창작 대본',
    lines:[
      '거울을 이리 내오너라.',
      '아침에는 분명 편안한 얼굴이었는데, 지금 보니 눈빛이 달라졌구나.',
      '오늘 내 앞에 선 사람들은 하나같이 좋은 소식만 가져왔다.',
      '그중 한 사람은 내 얼굴을 한 번도 똑바로 보지 못했지.',
      '너는 조금 전부터 내 눈을 피하지 않는구나.',
      '그러니 네가 말해 보아라, 내가 오늘 무엇을 놓쳤느냐?',
    ],
    cover:require('../../../assets/challenge-covers/challenge-king.webp'),
  },
  {
    id:'practice-lawyer-clue',title:'우영우 톤 · 영수증의 단서',description:'6문장 · 시간과 순서를 또렷하게 전달하기',
    note:'암송용 창작 대본',
    lines:[
      '영수증에 적힌 시간은 오후 세 시 십이 분입니다.',
      '그런데 가게 문을 연 시간은 오후 세 시 반입니다.',
      '그래서 저는 처음에 시계가 틀렸다고 생각했습니다.',
      '하지만 같은 날 찍힌 다른 영수증은 모두 정확했습니다.',
      '틀린 것은 시간이 아니라 날짜였습니다.',
      '이 영수증은 사건 당일이 아니라 그 전날에 발행됐습니다.',
    ],
    cover:require('../../../assets/challenge-covers/challenge-lawyer.webp'),
  },
  {
    id:'practice-geumja-return',title:'친절한 금자씨 톤 · 돌려받을 열쇠',description:'5문장 · 친절한 인사 뒤에 짧고 단호하게',
    note:'암송용 창작 대본',
    lines:[
      '차가 식었네요, 새로 따라 드릴까요?',
      '오래 앉아 있을 이야기는 아니에요.',
      '지난번에 제가 빌려드린 열쇠 있죠.',
      '이제는 돌려주실 때가 됐어요.',
      '오늘은 여기 두고 가세요.',
    ],
    cover:require('../../../assets/challenge-covers/challenge-geumja.webp'),
  },
  {"id":"assassination","title":"이정재 · 암살","description":"낮은 목소리와 질문 끝 억양","source":"https://news.sbs.co.kr/news/endPage.do?news_id=N1008164404","lines":["구멍이 두 개지요?"],"note":"사용자 제안 문구 · 원본 자막 확인 전",cover:require('../../../assets/challenge-covers/challenge-c05-c-act.webp')},
  {"id":"king","title":"이정재 · 관상","description":"여유 있게 시작해 끝에 힘 싣기","source":"https://news.sbs.co.kr/news/endPage.do?news_id=N1008164404","lines":["내가 왕이 될 상인가?"],cover:require('../../../assets/challenge-covers/challenge-king.webp')},
  {"id":"new-world","title":"이정재 · 신세계","description":"호칭 뒤에 한 박자 쉬기","source":"https://news.sbs.co.kr/news/endPage.do?news_id=N1008164404","lines":["중구형, 거 장난이 심한 거 아니오?"],cover:require('../../../assets/challenge-covers/challenge-new-world.webp')},
  {"id":"lawyer","title":"박은빈 · 이상한 변호사 우영우","description":"단어를 정확하고 일정한 박자로","video":"https://www.youtube.com/watch?v=x_hLL1OobH0","sourceLabel":"KBS 보도 속 장면 보기","lines":["기러기, 토마토, 스위스, 인도인, 별똥별, 역삼역."],"note":"자기소개에서 단어 나열 부분만 연습",cover:require('../../../assets/challenge-covers/challenge-lawyer.webp')},
  {"id":"card","title":"김응수 · 타짜","description":"짧고 단호하게 끊기","lines":["묻고 더블로 가!"],cover:require('../../../assets/challenge-covers/challenge-card.webp')},
  {"id":"madam","title":"김혜수 · 타짜","description":"늘이는 발음과 자신감 있는 말끝","source":"https://www.youtube.com/watch?v=l08YnkgQOB4","lines":["나 이대 나온 여자야."],cover:require('../../../assets/challenge-covers/challenge-madam.webp')},
  {"id":"veteran","title":"유아인 · 베테랑","description":"긴 설명 뒤에 짧게 마무리","lines":["어이가 없네."],cover:require('../../../assets/challenge-covers/challenge-veteran.webp')},
  {"id":"chicken","title":"류승룡 · 극한직업","description":"전화 응대처럼 빠르고 또렷하게","source":"https://cine21.com/news/view/?mag_id=92426","lines":["지금까지 이런 맛은 없었다."],cover:require('../../../assets/challenge-covers/challenge-chicken.webp')},
  {id:'detective',title:'송강호 · 살인의 추억',description:'평범한 질문에 감정 싣기',video:'https://www.youtube.com/watch?v=G773dhC1Vd0',sourceLabel:'KBS의 영화 장면 보도',source:'https://www.cjenm.com/ko/featured-contents/살인의-추억/',lines:['밥은 먹고 다니냐?'],cover:require('../../../assets/challenge-covers/challenge-detective.webp')},
  {"id":"geumja","title":"이영애 · 친절한 금자씨","description":"차분하게 시작하고 말끝 끊기","source":"https://dl.nanet.go.kr/detail/MONO12025000019546","lines":["너나 잘하세요."],cover:require('../../../assets/challenge-covers/challenge-geumja.webp')},
];
