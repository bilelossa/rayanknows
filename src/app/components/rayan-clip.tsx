"use client";

import { useEffect, useRef, useState } from "react";

export type Clip = "wink" | "surprise" | "point" | "laugh" | "show";

/**
 * Animated Rayan cut out on a transparent background (the Higgsfield clips of the ads).
 * Chrome/Firefox/Android get VP9 with alpha; Safari and every iOS browser need HEVC with alpha,
 * so the source is picked on the client. The still poster shows until then, or with reduced motion.
 */
export function RayanClip({
  clip,
  className,
  playing = true,
  loop = false,
  onEnded,
}: {
  clip: Clip;
  className?: string;
  /** Starts (or restarts) the clip each time this turns true */
  playing?: boolean;
  loop?: boolean;
  onEnded?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  // The poster sits under the video until its first frame paints (transparent pixels would show both)
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ua = navigator.userAgent;
    const webkit = /iPhone|iPad|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Edg|Android|Firefox/.test(ua));
    const id = requestAnimationFrame(() => {
      setPainted(false);
      setSrc(`/rayan/clips/${clip}.${webkit ? "mp4" : "webm"}`);
    });
    return () => cancelAnimationFrame(id);
  }, [clip]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    if (playing) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else v.pause();
  }, [playing, src]);

  return (
    <span className={`block ${/\babsolute\b/.test(className ?? "") ? "" : "relative"} ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/rayan/clips/${clip}.webp`} alt="" aria-hidden className={`absolute inset-0 h-full w-full object-contain ${painted ? "opacity-0" : ""}`} />
      {src && (
        <video
          ref={ref}
          key={src}
          src={src}
          muted
          playsInline
          loop={loop}
          preload="auto"
          onEnded={onEnded}
          onPlaying={() => setPainted(true)}
          aria-hidden
          className="relative h-full w-full object-contain"
        />
      )}
    </span>
  );
}
