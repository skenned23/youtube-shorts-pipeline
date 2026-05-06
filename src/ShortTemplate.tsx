import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ShortTemplateProps = {
  word: string;
  perfectRhymes: string[];
  nearRhymes: string[];
  slantRhymes: string[];
  hook?: string;              // voiceover opening line — not rendered visually
  totalFrames?: number;       // drives calculateMetadata — not rendered
  voiceoverEndFrame?: number; // frame at which audio ends — EndScreen starts here
};

// ─── Design tokens ────────────────────────────────────────────────────────────

const GOLD       = "#C9A96E";
const GOLD_DIM   = "rgba(201, 169, 110, 0.5)";
const GOLD_FAINT = "rgba(201, 169, 110, 0.14)";
const BLACK      = "#000000";
const SERIF      = "Georgia, 'Times New Roman', serif";
const SANS       = "Arial, Helvetica, sans-serif";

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

// Sections animate sequentially. Timings assume up to MAX_PER_SECTION words
// per section so each section's start is predictable regardless of actual count.
const MAX_PER_SECTION = 3;
const WORD_STAGGER    = 30; // frames between words within a section
const LABEL_DELAY     = 18; // frames from section label to its first word
const SECTION_GAP     = 14; // frames from last assumed word to next label

const sectionSpan = (MAX_PER_SECTION - 1) * WORD_STAGGER; // 60 frames

const MASTHEAD_START = 0;
const RULE_START     = 14;
const SEARCH_START   = 28;
const FOOTER_START   = 65;
const CTA_SECS       = 5;

const PERF_LABEL  = 62;
const PERF_WORDS  = PERF_LABEL + LABEL_DELAY;                       // 80
const NEAR_LABEL  = PERF_WORDS + sectionSpan + SECTION_GAP;         // 154
const NEAR_WORDS  = NEAR_LABEL + LABEL_DELAY;                        // 172
const SLANT_LABEL = NEAR_WORDS + sectionSpan + SECTION_GAP;         // 246
const SLANT_WORDS = SLANT_LABEL + LABEL_DELAY;                       // 264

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
        fontSize: 54,
        fontWeight: 700,
        letterSpacing: 12,
        fontVariant: "small-caps",
        lineHeight: 1,
      }}>
        RhymeItNow
      </div>
    </div>
  );
};

// ─── Thin rule (wipes left → right) ──────────────────────────────────────────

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

// ─── Search section ───────────────────────────────────────────────────────────

const SearchSection: React.FC<{ word: string }> = ({ word }) => {
  const frame = useCurrentFrame();
  const cursorOn = Math.floor(frame / 20) % 2 === 0;

  return (
    <div style={{
      opacity: fadeIn(frame, SEARCH_START, 20),
      transform: `translateY(${slideUp(frame, SEARCH_START, 14, 20)}px)`,
      marginTop: 42,
    }}>
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 19,
        letterSpacing: 6,
        textTransform: "uppercase",
        marginBottom: 12,
      }}>
        Word
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          color: GOLD,
          fontFamily: SERIF,
          fontSize: 96,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: -2,
        }}>
          {word}
        </span>
        <div style={{
          width: 3, height: 72,
          background: GOLD,
          borderRadius: 1,
          opacity: cursorOn ? 0.7 : 0,
          flexShrink: 0,
        }} />
      </div>

      <div style={{ height: 1, background: GOLD_DIM, marginTop: 16 }} />
    </div>
  );
};

// ─── Section header (rule + label) ───────────────────────────────────────────

const SectionHeader: React.FC<{ label: string; startFrame: number }> = ({ label, startFrame }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ marginTop: 28 }}>
      <div style={{
        height: 1,
        background: GOLD_FAINT,
        transformOrigin: "left center",
        transform: `scaleX(${wipeIn(frame, startFrame)})`,
        marginBottom: 14,
      }} />
      <div style={{
        color: GOLD_DIM,
        fontFamily: SANS,
        fontSize: 17,
        letterSpacing: 7,
        textTransform: "uppercase",
        opacity: fadeIn(frame, startFrame, 16),
        marginBottom: 6,
      }}>
        {label}
      </div>
    </div>
  );
};

// ─── Single rhyme word ────────────────────────────────────────────────────────

const RhymeLine: React.FC<{ rhyme: string; startFrame: number }> = ({ rhyme, startFrame }) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  if (local < 0) return null;

  return (
    <div style={{
      opacity: fadeIn(frame, startFrame, 14),
      transform: `translateY(${slideUp(frame, startFrame, 10, 14)}px)`,
    }}>
      <div style={{
        color: GOLD,
        fontFamily: SERIF,
        fontSize: 64,
        fontWeight: 700,
        lineHeight: 1.28,
        letterSpacing: -0.5,
      }}>
        {rhyme}
      </div>
    </div>
  );
};

// ─── Rhyme section (header + words) ──────────────────────────────────────────

const RhymeSection: React.FC<{
  label: string;
  rhymes: string[];
  labelFrame: number;
  wordsStartFrame: number;
}> = ({ label, rhymes, labelFrame, wordsStartFrame }) => {
  const visible = rhymes.slice(0, MAX_PER_SECTION);
  return (
    <div>
      <SectionHeader label={label} startFrame={labelFrame} />
      {visible.map((rhyme, i) => (
        <RhymeLine
          key={`${rhyme}-${i}`}
          rhyme={rhyme}
          startFrame={wordsStartFrame + i * WORD_STAGGER}
        />
      ))}
    </div>
  );
};

// ─── Footer CTA ───────────────────────────────────────────────────────────────

const FooterCta: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{ opacity: fadeIn(frame, FOOTER_START, 22) }}>
      <HRule delay={FOOTER_START} />
      <div style={{ textAlign: "center", marginTop: 20 }}>
        <div style={{
          color: GOLD,
          fontFamily: SERIF,
          fontSize: 34,
          fontWeight: 700,
          letterSpacing: 3,
          fontVariant: "small-caps",
        }}>
          rhymeitnow.com
        </div>
        <div style={{
          color: GOLD_DIM,
          fontFamily: SANS,
          fontSize: 24,
          letterSpacing: 1,
          marginTop: 8,
        }}>
          youtube.com/@rhymeitnow
        </div>
      </div>
    </div>
  );
};

// ─── End screen (last 5 seconds) ─────────────────────────────────────────────

const EndScreen: React.FC<{ startFrame: number }> = ({ startFrame }) => {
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
        fontSize: 76,
        fontWeight: 700,
        letterSpacing: 12,
        fontVariant: "small-caps",
        textAlign: "center",
        lineHeight: 1,
      }}>
        RhymeItNow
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
          fontSize: 46,
          fontWeight: 700,
          letterSpacing: 3,
          fontVariant: "small-caps",
        }}>
          rhymeitnow.com
        </div>
        <div style={{
          color: GOLD_DIM,
          fontFamily: SANS,
          fontSize: 28,
          letterSpacing: 2,
          marginTop: 16,
        }}>
          youtube.com/@rhymeitnow
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── Root component ───────────────────────────────────────────────────────────

export const ShortTemplate: React.FC<ShortTemplateProps> = ({
  word,
  perfectRhymes = [],
  nearRhymes = [],
  slantRhymes = [],
  voiceoverEndFrame,
}) => {
  const { durationInFrames, fps } = useVideoConfig();
  const endScreenStart = voiceoverEndFrame ?? (durationInFrames - CTA_SECS * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: BLACK }}>
      <AbsoluteFill style={{
        flexDirection: "column",
        padding: "100px 80px 80px",
        boxSizing: "border-box",
      }}>
        <Masthead />
        <div style={{ marginTop: 20 }}>
          <HRule delay={RULE_START} />
        </div>
        <SearchSection word={word} />

        <RhymeSection
          label="Perfect Rhymes"
          rhymes={perfectRhymes}
          labelFrame={PERF_LABEL}
          wordsStartFrame={PERF_WORDS}
        />
        <RhymeSection
          label="Near Rhymes"
          rhymes={nearRhymes}
          labelFrame={NEAR_LABEL}
          wordsStartFrame={NEAR_WORDS}
        />
        <RhymeSection
          label="Slant Rhymes"
          rhymes={slantRhymes}
          labelFrame={SLANT_LABEL}
          wordsStartFrame={SLANT_WORDS}
        />

        <div style={{ flex: 1 }} />
        <FooterCta />
      </AbsoluteFill>
      <EndScreen startFrame={endScreenStart} />
    </AbsoluteFill>
  );
};
