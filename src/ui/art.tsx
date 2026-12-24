import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { T } from './kit';
import { color } from './theme';

const SHIRT = 'M8 2 L2 6 L4.5 11.5 L7 10.5 V22 H17 V10.5 L19.5 11.5 L22 6 L16 2 C15 4.6 9 4.6 8 2 Z';

export function Shirt({ size = 24, filled = true, tint = color.green }: { size?: number; filled?: boolean; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={SHIRT} fill={filled ? tint : 'none'} stroke={tint} strokeWidth={filled ? 1 : 1.3}
        strokeDasharray={filled ? undefined : '2.4 1.8'} strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The shapla's petals cut into diamonds, after the sleeve of the national shirt. */
export function ShaplaBand({ height = 22, tint = color.white, opacity = 1 }: { height?: number; tint?: string; opacity?: number }) {
  const w = height * 2;
  const h = height;
  const id = `shapla-${height}-${tint.slice(1)}`;
  return (
    <Svg width="100%" height={h} aria-hidden>
      <Defs>
        <Pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
          <G fill={tint} opacity={opacity}>
            <Path d={`M${w / 2} 0 L${w * 0.6} ${h * 0.5} L${w / 2} ${h} L${w * 0.4} ${h * 0.5} Z`} />
            <Path d={`M${w * 0.22} ${h * 0.14} L${w * 0.37} ${h * 0.56} L${w * 0.46} ${h} L${w * 0.27} ${h * 0.7} Z`} />
            <Path d={`M${w * 0.78} ${h * 0.14} L${w * 0.63} ${h * 0.56} L${w * 0.54} ${h} L${w * 0.73} ${h * 0.7} Z`} />
            <Path d={`M0 ${h * 0.5} L${w * 0.22} ${h * 0.8} L${w * 0.4} ${h} L0 ${h} Z`} />
            <Path d={`M${w} ${h * 0.5} L${w * 0.78} ${h * 0.8} L${w * 0.6} ${h} L${w} ${h} Z`} />
          </G>
        </Pattern>
      </Defs>
      <Rect width="100%" height={h} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Where players stand, as [x, y] from 0 to 1. The left team attacks right. */
const SHAPES: Record<number, [number, number][]> = {
  5: [[0.085, 0.5], [0.2, 0.24], [0.2, 0.76], [0.36, 0.34], [0.36, 0.68]],
  6: [[0.085, 0.5], [0.2, 0.22], [0.2, 0.78], [0.31, 0.5], [0.42, 0.24], [0.42, 0.76]],
  7: [[0.085, 0.5], [0.19, 0.2], [0.19, 0.8], [0.225, 0.5], [0.4, 0.2], [0.4, 0.8], [0.36, 0.5]],
};

/** The game as a pitch: a solid shirt is a paid player, a dashed one is a place you can take. */
export function PitchMap({ side, names, max }: { side: 5 | 6 | 7; names: string[]; max: number }) {
  const left = SHAPES[side];
  // Fill both teams evenly, keeper first, so the picture stays balanced.
  const spots = left.flatMap(([x, y]) => [[x, y], [1 - x, y]]);
  const onPitch = spots.slice(0, Math.min(max, spots.length));
  const bench = Math.max(0, max - spots.length);
  return (
    <View
      accessible accessibilityLabel={`${names.length} of ${max} places filled`}
      style={{ backgroundColor: color.green, aspectRatio: 1.5 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 200" style={{ position: 'absolute' }}>
        {[0, 2, 4].map((i) => <Rect key={i} x={i * 50} width={50} height={200} fill={color.pitch} />)}
        <G stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.4} fill="none">
          <Rect x={8} y={10} width={284} height={180} />
          <Path d="M150 10 V190" />
          <Path d="M8 62 H42 V138 H8 M292 62 H258 V138 H292" />
        </G>
        <Circle cx={150} cy={100} r={24} fill={color.red} />
      </Svg>
      {onPitch.map(([x, y], i) => {
        const name = names[i];
        return (
          <View key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, width: 64, marginLeft: -32, marginTop: -20, alignItems: 'center' }}>
            <Shirt size={28} filled={!!name} tint={color.white} />
            <T size={12} weight="medium" color={color.white} numberOfLines={1}>{name ? name.split(' ')[0] : 'Free'}</T>
          </View>
        );
      })}
      {bench > 0 && (
        <T size={12} weight="medium" color={color.white} style={{ position: 'absolute', bottom: 2, alignSelf: 'center' }}>
          {`+${bench} on the bench`}
        </T>
      )}
    </View>
  );
}

/** One small shirt per place. */
export function PlaceStrip({ filled, max }: { filled: number; max: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1 }} accessible accessibilityLabel={`${filled} of ${max} places filled`}>
      {Array.from({ length: max }, (_, i) => <Shirt key={i} size={15} filled={i < filled} />)}
    </View>
  );
}
