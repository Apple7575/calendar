import React, { useEffect, useRef } from "react";
import LottieView from "lottie-react-native";

export type BoriAnimationProps = {
  source: React.ComponentProps<typeof LottieView>["source"]; loop: boolean; active: boolean;
  onFinish: () => void; onFailure: () => void; stillFrame?:number;
};

export function BoriAnimation({ source, loop, active, onFinish, onFailure,stillFrame }: BoriAnimationProps) {
  const animation = useRef<LottieView>(null);
  useEffect(() => {
    if(stillFrame!==undefined)animation.current?.pause();
    else if (active) animation.current?.play();
    else animation.current?.pause();
  }, [active,stillFrame]);
  const total=typeof source==='object'&&source!==null&&'op' in source?Number(source.op):120;
  return <LottieView ref={animation} source={source} autoPlay={false} loop={loop} progress={stillFrame===undefined?undefined:stillFrame/Math.max(1,total)}
    resizeMode="contain" style={{ width: "100%", height: "100%" }}
    onAnimationLoaded={() => { if(stillFrame===undefined&&active) animation.current?.play(); }}
    onAnimationFinish={canceled => { if (!canceled) onFinish(); }}
    onAnimationFailure={() => onFailure()} />;
}
