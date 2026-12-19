import React, { useEffect, useState } from "react";
import { Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useStore } from "../state/store";
function VideoLayer({
  source,
  loop,
  enabled,
  onReady,
  onFailure,
  onEnd,
}: {
  source: number;
  loop: boolean;
  enabled: boolean;
  onReady?: () => void;
  onFailure?: () => void;
  onEnd?: () => void;
}) {
  const { active } = useStore();
  const [visible, setVisible] = useState(false);
  const player = useVideoPlayer(source, (p) => {
    p.loop = loop;
    p.muted = true;
    p.playbackRate = 1;
    p.keepScreenOnWhilePlaying = false;
  });
  useEffect(() => {
    if (active && enabled) player.play();
    else player.pause();
  }, [active, enabled, player]);
  useEffect(() => {
    const subscription = player.addListener("statusChange", (event) => {
      if (event.status === "error") {
        setVisible(false);
        onFailure?.();
      }
    });
    return () => subscription.remove();
  }, [player, onFailure]);
  useEffect(() => {
    const sub = player.addListener("playToEnd", () => onEnd?.());
    return () => sub.remove();
  }, [player, onEnd]);
  return (
    <VideoView
      testID="background-video"
      player={player}
      nativeControls={false}
      contentFit="cover"
      surfaceType="textureView"
      allowsPictureInPicture={false}
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { width: "100%", height: "100%", opacity: visible ? 1 : 0 },
      ]}
      onFirstFrameRender={() => {
        setVisible(true);
        onReady?.();
      }}
    />
  );
}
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
  const { reducedMotion } = useStore();
  const [failed, setFailed] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <Image
        testID="local-video-cover"
        source={cover}
        style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
        resizeMode="cover"
      />
      {!!source && !reducedMotion && !failed && (
        <VideoLayer
          source={source}
          loop={loop}
          enabled={enabled}
          onReady={onReady}
          onEnd={onEnd}
          onFailure={() => {
            setFailed(true);
            onFailure?.();
          }}
        />
      )}
      {children}
    </View>
  );
}
