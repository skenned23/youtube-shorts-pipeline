import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// ─── Types ────────────────────────────────────────────────────────────────────

export type DirectoryShortProps = {
  category: string;
  count: number | null;
  hook: string;
  body: string;
  siteUrl: string;
  totalFrames?: number;
  voiceoverEndFrame?: number;
};

// ─── Design tokens ────────────────────────────────────────────────────────────

const GOLD       = "#C9A96E";
const GOLD_DIM   = "rgba(201, 169, 110, 0.5)";
const GOLD_FAINT = "rgba(201, 169, 110, 0.14)";
const BLACK      = "#000000";
const SERIF      = "Georgia, 'Times New Roman', serif";
const SANS       = "Arial, Helvetica, sans-serif";

const CTA_SECS = 5;

// ─── Animation helpers ────────────────────────────────────────────────────────

const fadeIn = (frame: number, start: number, duration = 18): number =>
  interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft:  "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  });

const slideUp = (frame: number, start: number, distance = 12, duration = 18): number =>
  interpolate(frame, [start, start + duration], [distance, 0], {
    extrapolateLeft:  "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  });

const wipeIn = (frame: number, start: number, duration = 28): number =>
  interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft:  "clamp",
    extrapolateRight: "clamp",
    easing: Easing.ease,
  });

// ─── Animation keyframes ──────────────────────────────────────────────────────

const MASTHEAD_START  = 0;
const RULE_START      = 14;
const PILL_START      = 28;
const HOOK_START      = 50;
const BODY_START      = 75;
const SCREENSHOT_START = 100;
const FOOTER_START    = 110;

// ─── Masthead ─────────────────────────────────────────────────────────────────

const Masthead: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{
      opacity: fadeIn(frame, MASTHEAD_START, 22),
      transform: `translateY(${slideUp(frame, MASTHEAD_START, 16, 22)}px)`,
      textAlign: "center",
    }}>
      <div style={{
        color: GOLD,
        fontFamily: SERIF,
        fontSize: 44,
        fontWeight: 700,
        letterSpacing: 8,
        fontVariant: "small-caps",
        lineHeight: 1,
      }}>
        Warner Robins Beauty
      </div>
    </div>
  );
};

// ─── Thin rule ────────────────────────────────────────────────────────────────

const HRule: React.FC<{ delay: number }> = ({ delay }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{
      height: 1,
      background: GOLD_FAINT,
      transformOrigin: "left center",
      transform: `scaleX(${wipeIn(frame, delay)})`,
    }} />
  );
};

// ─── Category section ─────────────────────────────────────────────────────────

const CategorySection: React.FC<{ category: string; count: number | null }> = ({ category, count }) => {
  const frame = useCurrentFrame();

  const displayCategory = category
    .split(" ")
    .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const countLabel = count ? `${count} listings` : "Free directory";

  return (
    <div style={{
      opacity: fadeIn(frame, PILL_START, 20),
      transform: `translateY(${slideUp(frame, PILL_START, 14, 20)}px)`,
      marginTop: 28,
    }}>
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 19,
        letterSpacing: 6,
        textTransform: "uppercase",
        marginBottom: 8,
      }}>
        Category
      </div>
      <div style={{
        color: GOLD,
        fontFamily: SERIF,
        fontSize: 72,
        fontWeight: 700,
        lineHeight: 1,
        letterSpacing: -1,
      }}>
        {displayCategory}
      </div>
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 20,
        letterSpacing: 4,
        textTransform: "uppercase",
        marginTop: 8,
      }}>
        {countLabel} · Warner Robins, GA
      </div>
      <div style={{ height: 1, background: GOLD_DIM, marginTop: 12 }} />
    </div>
  );
};

// ─── Hook line ────────────────────────────────────────────────────────────────

const HookLine: React.FC<{ hook: string }> = ({ hook }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ marginTop: 24 }}>
      <div style={{
        height: 1,
        background: GOLD_FAINT,
        transformOrigin: "left center",
        transform: `scaleX(${wipeIn(frame, HOOK_START - 10)})`,
        marginBottom: 10,
      }} />
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 15,
        letterSpacing: 7,
        textTransform: "uppercase",
        opacity: fadeIn(frame, HOOK_START, 16),
        marginBottom: 10,
      }}>
        Local Spotlight
      </div>
      <div style={{
        color: GOLD,
        fontFamily: SERIF,
        fontSize: 44,
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: -0.5,
        opacity: fadeIn(frame, HOOK_START + 8, 18),
        transform: `translateY(${slideUp(frame, HOOK_START + 8, 12, 18)}px)`,
      }}>
        {hook}
      </div>
    </div>
  );
};

// ─── Body text ────────────────────────────────────────────────────────────────

const BodyText: React.FC<{ body: string }> = ({ body }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{
      opacity: fadeIn(frame, BODY_START, 18),
      transform: `translateY(${slideUp(frame, BODY_START, 10, 18)}px)`,
      marginTop: 16,
    }}>
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 24,
        lineHeight: 1.5,
        letterSpacing: 0.5,
      }}>
        {body}
      </div>
    </div>
  );
};

// ─── Screenshot preview ───────────────────────────────────────────────────────

const ScreenshotPreview: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{
      opacity: fadeIn(frame, SCREENSHOT_START, 22),
      transform: `translateY(${slideUp(frame, SCREENSHOT_START, 16, 22)}px)`,
      marginTop: 24,
      borderRadius: 12,
      overflow: "hidden",
      border: `1px solid ${GOLD_DIM}`,
      flexShrink: 0,
      height: 320,
    }}>
      <Img
        src={staticFile("category-screenshot.png")}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          display: "block",
        }}
      />
    </div>
  );
};

// ─── Footer CTA ───────────────────────────────────────────────────────────────

const FooterCta: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ opacity: fadeIn(frame, FOOTER_START, 22), marginTop: 20 }}>
      <HRule delay={FOOTER_START} />
      <div style={{ textAlign: "center", marginTop: 16 }}>
        <div style={{
          color: GOLD,
          fontFamily: SERIF,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: 3,
          fontVariant: "small-caps",
        }}>
          {siteUrl}
        </div>
        <div style={{
          color: GOLD_DIM,
          fontFamily: SANS,
          fontSize: 18,
          letterSpacing: 1,
          marginTop: 6,
        }}>
          Free · Local · Always Updated
        </div>
      </div>
    </div>
  );
};

// ─── End screen ───────────────────────────────────────────────────────────────

const EndScreen: React.FC<{ startFrame: number; siteUrl: string }> = ({ startFrame, siteUrl }) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  if (local < 0) return null;

  const screenOpacity = interpolate(local, [0, 24], [0, 1], {
    extrapolateRight: "clamp", easing: Easing.ease,
  });
  const ruleScale = interpolate(local, [10, 42], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.ease,
  });
  const contentOpacity = interpolate(local, [20, 44], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.ease,
  });

  return (
    <AbsoluteFill style={{
      backgroundColor: BLACK,
      opacity: screenOpacity,
      justifyContent: "center",
      alignItems: "center",
      flexDirection: "column",
    }}>
      <div style={{
        width: 52, height: 1,
        background: GOLD_DIM,
        transformOrigin: "center",
        transform: `scaleX(${ruleScale})`,
        marginBottom: 38,
      }} />
      <div style={{
        opacity: contentOpacity,
        color: GOLD,
        fontFamily: SERIF,
        fontSize: 56,
        fontWeight: 700,
        letterSpacing: 8,
        fontVariant: "small-caps",
        textAlign: "center",
        lineHeight: 1.4,
      }}>
        Warner Robins{"\n"}Beauty Directory
      </div>
      <div style={{
        width: 52, height: 1,
        background: GOLD_DIM,
        transformOrigin: "center",
        transform: `scaleX(${ruleScale})`,
        marginTop: 38,
        marginBottom: 52,
      }} />
      <div style={{ opacity: contentOpacity, textAlign: "center" }}>
        <div style={{
          color: GOLD,
          fontFamily: SERIF,
          fontSize: 38,
          fontWeight: 700,
          letterSpacing: 3,
          fontVariant: "small-caps",
        }}>
          {siteUrl}
        </div>
        <div style={{
          color: GOLD_DIM,
          fontFamily: SANS,
          fontSize: 24,
          letterSpacing: 2,
          marginTop: 16,
        }}>
          Free · Local · Always Updated
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── Root component ───────────────────────────────────────────────────────────

export const DirectoryShort: React.FC<DirectoryShortProps> = ({
  category,
  count,
  hook,
  body,
  siteUrl,
  voiceoverEndFrame,
}) => {
  const { durationInFrames, fps } = useVideoConfig();
  const endScreenStart = voiceoverEndFrame ?? (durationInFrames - CTA_SECS * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: BLACK }}> 
      <AbsoluteFill style={{
        flexDirection: "column",
        padding: "80px 80px 60px",
        boxSizing: "border-box",
      }}>
        <Masthead />
        <div style={{ marginTop: 16 }}>
          <HRule delay={RULE_START} />
        </div>
        <CategorySection category={category} count={count} />
        <HookLine hook={hook} />
        <BodyText body={body} />
        <ScreenshotPreview />
        <div style={{ flex: 1 }} />
        <FooterCta siteUrl={siteUrl} />
      </AbsoluteFill>
      <EndScreen startFrame={endScreenStart} siteUrl={siteUrl} />
    </AbsoluteFill>
  );
};
