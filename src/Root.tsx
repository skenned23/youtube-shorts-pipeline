import { CalculateMetadataFunction, Composition } from "remotion";
import { ShortTemplate, ShortTemplateProps } from "./ShortTemplate";
import { DirectoryShort, DirectoryShortProps } from "./DirectoryShort";

const SHORTS_WIDTH  = 1080;
const SHORTS_HEIGHT = 1920;
const FPS           = 30;
const DURATION_FRAMES = 900; // 30 seconds — minimum to fit voiceover + padding

// Makes useVideoConfig().durationInFrames reflect the actual audio length at render time.
// In Studio it falls back to DURATION_FRAMES via defaultProps.totalFrames.
const calculateMetadata: CalculateMetadataFunction<ShortTemplateProps> = ({ props }) => ({
  durationInFrames: props.totalFrames ?? DURATION_FRAMES,
});

const calculateDirectoryMetadata: CalculateMetadataFunction<DirectoryShortProps> = ({ props }) => ({
  durationInFrames: props.totalFrames ?? DURATION_FRAMES,
});

export const RemotionRoot = () => {
  return (
    <>
      {/* ── RhymeItNow: love ────────────────────────────────────── */}
      <Composition
        id="ShortTemplate"
        component={ShortTemplate}
        calculateMetadata={calculateMetadata}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        defaultProps={
          {
            word: "love",
            perfectRhymes: ["above", "dove", "glove"],
            nearRhymes:    ["shove", "of", "gov"],
            slantRhymes:   ["move", "groove", "approve"],
            hook: "Need a rhyme for 'love'?",
            totalFrames: DURATION_FRAMES,
          } satisfies ShortTemplateProps
        }
      />

      {/* ── RhymeItNow: time ────────────────────────────────────── */}
      <Composition
        id="ShortTemplate-Time"
        component={ShortTemplate}
        calculateMetadata={calculateMetadata}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        defaultProps={
          {
            word: "time",
            perfectRhymes: ["rhyme", "climb", "lime"],
            nearRhymes:    ["dime", "prime", "mime"],
            slantRhymes:   ["fine", "mind", "wine"],
            hook: "Every word rhymes with something.",
            totalFrames: DURATION_FRAMES,
          } satisfies ShortTemplateProps
        }
      />

      {/* ── RhymeItNow: night ───────────────────────────────────── */}
      <Composition
        id="ShortTemplate-Night"
        component={ShortTemplate}
        calculateMetadata={calculateMetadata}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        defaultProps={
          {
            word: "night",
            perfectRhymes: ["light", "right", "bright"],
            nearRhymes:    ["might", "fight", "sight"],
            slantRhymes:   ["find", "mind", "kind"],
            hook: "Writers block? Try rhymeitnow.",
            totalFrames: DURATION_FRAMES,
          } satisfies ShortTemplateProps
        }
      />

      {/* ── Warner Robins Beauty Directory ──────────────────────── */}
      <Composition
        id="DirectoryShort"
        component={DirectoryShort}
        calculateMetadata={calculateDirectoryMetadata}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        defaultProps={
          {
            category: "nail salons",
            count: null,
            hook: "Warner Robins has more nail salons than you think.",
            body: "Find every one for free at warnerrobinsbeautydirectory.com",
            siteUrl: "warnerrobinsbeautydirectory.com",
            totalFrames: DURATION_FRAMES,
            voiceoverEndFrame: 750,
          } satisfies DirectoryShortProps
        }
      />
    </>
  );
};
