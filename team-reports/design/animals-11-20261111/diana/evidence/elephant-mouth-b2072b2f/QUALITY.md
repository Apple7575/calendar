# 코끼리 입 위치 수정 · Rey
- [수정 전후 f0 PNG](before-after-f0.png), [실제재생 전후 HTML](preview.html), before/after JSON 각20.97/20.94KB. 512²·30fps·2초 반복.
- 입만 코뿌리 아래 얼굴 오른쪽 면으로 이동했다. 코끝에 붙이거나 코를 가로지르지 않는다. 다른 레이어 geometry/색/부모/키는 JSON 비교로 완전히 동일하다. 원본base 보존.
- 같은프레임 light/dark/transparent 렌더, 코 움직임 있는2초 전후 프레임을 생성했다. 입은 head에 붙고 trunk 움직임을 따라 코끝으로 이동하지 않는다.
- 새 입 위치의 최종 시각 판정은 June→Diana 대상이다. iPhone 미확인(native_iphone_verified:false). 렌더 bbox만으로 관통 없음 전체를 자동 보증하지 않는다.
- 이 수정본 입 geometry는 별도 owned-r2 파일럿에도 반영했다. 유료/키/삭제/앱수정/merge/push/빌드/커밋 없음.
