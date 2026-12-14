import React, { useEffect, useMemo, useState } from "react";
import {
  CircleUserRound,
  Hexagon,
  Diamond,
  Star,
  Zap,
  Flame,
  Leaf,
  Mountain,
  Heart,
  Rocket,
} from "lucide-react";

const ICONS: React.ComponentType<any>[] = [
  CircleUserRound,
  Hexagon,
  Diamond,
  Star,
  Zap,
  Flame,
  Leaf,
  Mountain,
  Heart,
  Rocket,
];

const hashToIndex = (str: string, len: number): number => {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % len;
};

const toneFromSeed = (seed: string) => {
  const hue = hashToIndex(seed, 360);
  return {
    bg: `hsla(${hue}, 70%, 55%, 0.15)`,
    color: `hsl(${hue}, 70%, 55%)`,
  };
};

export interface AvatarProps {
  src?: string;
  /** Giá trị dùng để chọn icon + màu fallback khi không có/lỗi ảnh. */
  seed: string;
  size?: number;
  radius?: number;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  seed,
  size = 24,
  radius = 6,
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const key = seed || "?";
  const Icon = useMemo(() => ICONS[hashToIndex(key, ICONS.length)], [key]);
  const tone = useMemo(() => toneFromSeed(key), [key]);
  const showImage = !!src && !failed;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
        background: showImage ? "transparent" : tone.bg,
        color: tone.color,
      }}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <Icon size={Math.round(size * 0.58)} strokeWidth={1.75} />
      )}
    </div>
  );
};