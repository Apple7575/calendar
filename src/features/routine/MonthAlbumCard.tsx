import React, { forwardRef, useRef } from "react";
import { Image, Text, View } from "react-native";
import type { MonthAlbumCard } from "../../lib/monthAlbum";

/**
 * S2-07 한 달 앨범 카드(사진첩에 저장되는 그림). 360x450으로 그리고 1080x1350으로 찍는다.
 * 사진첩에 남는 그림이라 앱의 어두운 모드와 상관없이 늘 밝은 앱 색을 쓴다.
 * 글자는 monthAlbumText와 같은 것만 그린다(달·동물·날짜·숫자 3개). 다른 기록을 받지 않는다.
 */
const STICKERS = {
  "done1-otter": require("../../../assets/stickers/done1-otter.png"), "done1-cat": require("../../../assets/stickers/done1-cat.png"),
  "done1-bear": require("../../../assets/stickers/done1-bear.png"), "done1-hedgehog": require("../../../assets/stickers/done1-hedgehog.png"),
  "done2-otter": require("../../../assets/stickers/done2-otter.png"), "done2-cat": require("../../../assets/stickers/done2-cat.png"),
  "done2-bear": require("../../../assets/stickers/done2-bear.png"), "done2-hedgehog": require("../../../assets/stickers/done2-hedgehog.png"),
} as const;
const FACES = {
  otter: require("../../../assets/notification-faces/smile-otter.png"), cat: require("../../../assets/notification-faces/smile-cat.png"),
  bear: require("../../../assets/notification-faces/smile-bear.png"), hedgehog: require("../../../assets/notification-faces/smile-hedgehog.png"),
} as const;
const C = { paper: "#F8F5EE", card: "#FFFDF9", line: "#E9E4D8", ink: "#29261D", muted: "#6A6658", brand: "#3E6A2A", soft: "#E9F0D9", stage: "#FFF1E2" };
export const MONTH_ALBUM_VIEW = { width: 360, height: 450 } as const;

export const MonthAlbumCardView = forwardRef<View, { card: MonthAlbumCard; onReady?: () => void }>(function MonthAlbumCardView({ card, onReady }, ref) {
  const stickers = new Map(card.stickers.map(s => [s.dayKey, s]));
  // 동물 얼굴 1장 + 스티커 수만큼 불러오기(실패 포함)가 끝나면 한 번 알린다. 찍기 전에 그림이 비지 않게(Felix 리뷰).
  const settled = useRef(new Set<string>()), told = useRef(false), total = 1 + card.stickers.length;
  const settle = (id: string) => () => { settled.current.add(id); if (!told.current && settled.current.size >= total) { told.current = true; onReady?.(); } };
  return (
    <View ref={ref} collapsable={false} style={{ ...MONTH_ALBUM_VIEW, backgroundColor: C.paper, padding: 22, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Image source={FACES[card.animal]} onLoad={settle("face")} onError={settle("face")} style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: "#fff" }} />
        <View>
          <Text style={{ fontSize: 24, lineHeight: 30, fontWeight: "800", letterSpacing: -0.6, color: C.ink }}>{card.title}</Text>
          <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: "700", color: C.muted }}>{card.animalName}</Text>
        </View>
      </View>
      <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line, paddingVertical: 8, paddingHorizontal: 6, justifyContent: "space-evenly" }}>
        {card.weeks.map((week, i) => (
          <View key={i} style={{ flexDirection: "row" }}>
            {week.map((key, j) => {
              const sticker = key ? stickers.get(key) : undefined;
              return (
                <View key={key ?? `empty-${i}-${j}`} style={{ width: `${100 / 7}%`, height: 40, alignItems: "center", justifyContent: "center" }}>
                  {key && sticker ? (
                    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" }}>
                      <Image source={STICKERS[`done${sticker.pose}-${sticker.animal}`]} onLoad={settle(key)} onError={settle(key)} style={{ width: 32, height: 32 }} resizeMode="contain" />
                      <View style={{ position: "absolute", right: -3, bottom: -3, minWidth: 16, height: 16, paddingHorizontal: 2, borderRadius: 8, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 10, lineHeight: 13, fontWeight: "800", color: C.ink }}>{String(Number(key.slice(-2)))}</Text>
                      </View>
                    </View>
                  ) : key ? (
                    <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: "600", color: C.muted, opacity: 0.6 }}>{String(Number(key.slice(-2)))}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {card.stats.map(s => (
          <View key={s.label} style={{ flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 16, backgroundColor: C.stage }}>
            <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: "700", color: C.muted }}>{s.label}</Text>
            <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: "900", color: C.brand }}>{`${s.value}일`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});
