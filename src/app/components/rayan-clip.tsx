"use client";

import { useEffect, useRef, useState } from "react";

export type Clip = "wink" | "surprise" | "point" | "laugh" | "show";

/**
 * Animated Rayan cut out on a transparent background (the Higgsfield clips of the ads).
 * Transparent video codecs are unreliable on iPhone, so every browser gets the same plain H.264
 * file with the colour on top and the alpha mask underneath, recombined in WebGL on a canvas.
 * The still poster shows until the first frame is drawn, and stays if WebGL or autoplay is off.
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
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(false);
  // The poster sits under the canvas until the first frame is drawn
  const [painted, setPainted] = useState(false);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setEnabled(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Draw loop: one texture upload and one quad per video frame
  useEffect(() => {
    const v = video.current;
    const c = canvas.current;
    if (!enabled || !v || !c) return;
    const gl = c.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return;
    const program = makeProgram(gl);
    if (!program) return;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let frame = 0;
    let first = true;
    let last = -1;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      // Upload only when the video moved on (a paused or ended clip keeps its last frame)
      if (v.readyState >= 2 && v.videoWidth && v.currentTime !== last) {
        last = v.currentTime;
        const w = v.videoWidth;
        const h = v.videoHeight / 2;
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
          gl.viewport(0, 0, w, h);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (first && v.currentTime > 0) {
          first = false;
          setPainted(true);
        }
      }
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [enabled, clip]);

  useEffect(() => {
    const v = video.current;
    if (!v || !enabled) return;
    if (playing) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else v.pause();
  }, [playing, enabled, clip]);

  return (
    <span className={`block ${/\babsolute\b/.test(className ?? "") ? "" : "relative"} ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/rayan/clips/${clip}.webp`} alt="" aria-hidden className={`absolute inset-0 h-full w-full object-contain ${painted ? "opacity-0" : ""}`} />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full object-contain" />
      {enabled && (
        <video
          ref={video}
          key={clip}
          src={`/rayan/clips/${clip}.stack.mp4`}
          muted
          playsInline
          loop={loop}
          preload="auto"
          onEnded={() => ended.current?.()}
          aria-hidden
          // Stays in the layout so iOS keeps decoding frames, but is never seen
          className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
        />
      )}
    </span>
  );
}

const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2((p.x + 1.0) / 2.0, (1.0 - p.y) / 2.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Colour from the top half, alpha from the bottom half, premultiplied for the page
const FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D t;
void main() {
  vec3 rgb = texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(t, vec2(uv.x, 0.5 + uv.y * 0.5)).r;
  a = clamp((a - 0.04) / 0.92, 0.0, 1.0);
  gl_FragColor = vec4(rgb * a, a);
}`;

function makeProgram(gl: WebGLRenderingContext) {
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERTEX);
  const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}
