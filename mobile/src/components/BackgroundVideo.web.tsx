import React, { useEffect, useRef, useState } from "react";
import { Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { Asset } from "expo-asset";
import { useStore } from "../state/store";
// The SDK 58 web player ignores the promise returned by HTMLMediaElement.play.
// Handle cancellation explicitly so navigating during startup cannot show an error overlay.
export function BackgroundVideo({
  source,
  cover,
  loop = true,
  enabled = true,
  onReady,
  onFailure,
  onEnd,
  children,
}: {
  source: number | null;
  cover: ImageSourcePropType;
  loop?: boolean;
  enabled?: boolean;
  onReady?: () => void;
  onFailure?: () => void;
  onEnd?: () => void;
  children?: React.ReactNode;
}) {
  const { active, reducedMotion } = useStore();
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false),
    [failed, setFailed] = useState(false);
  const fail = useRef(onFailure);
  useEffect(() => {
    fail.current = onFailure;
  }, [onFailure]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    element.playbackRate = 1;
    if (active && enabled && !reducedMotion)
      void element.play().catch((error) => {
        if (error?.name !== "AbortError") {
          setFailed(true);
          fail.current?.();
        }
      });
    else element.pause();
    return () => element.pause();
  }, [active, enabled, reducedMotion, loop, source]);
  return (
    <View style={{ flex: 1 }}>
      <Image
        testID="local-video-cover"
        source={cover}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
      />
      {!!source && !reducedMotion && !failed && (
        <video
          ref={video}
          data-testid="background-video"
          src={Asset.fromModule(source).uri}
          muted
          playsInline
          loop={loop}
          preload="auto"
          onLoadedData={() => {
            setVisible(true);
            onReady?.();
          }}
          onEnded={onEnd}
          onError={() => {
            setFailed(true);
            fail.current?.();
          }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: visible ? 1 : 0,
            pointerEvents: "none",
          }}
        />
      )}
      {children}
    </View>
  );
}
