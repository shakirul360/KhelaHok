import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { T } from './kit';
import { color } from './theme';

const SHIRT = 'M8 2 L2 6 L4.5 11.5 L7 10.5 V22 H17 V10.5 L19.5 11.5 L22 6 L16 2 C15 4.6 9 4.6 8 2 Z';

export function Shirt({ size = 24, filled = true, tint = color.ivory }: { size?: number; filled?: boolean; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={SHIRT} fill={filled ? tint : 'none'} stroke={tint} strokeWidth={filled ? 1 : 1.3}
        strokeDasharray={filled ? undefined : '2.4 1.8'} strokeLinejoin="round"
      />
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
        {[-2, 0, 2, 4].map((i) => <Path key={i} d={`M${i * 60} 200 L${i * 60 + 100} 0 h60 L${i * 60 + 60} 200 Z`} fill={color.greenDark} />)}
        <G stroke={color.ivory} strokeOpacity={0.6} strokeWidth={1.4} fill="none">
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
            <Shirt size={28} filled={!!name} tint={color.ivory} />
            <T size={12} weight="medium" color={color.ivory} numberOfLines={1}>{name ? name.split(' ')[0] : 'Free'}</T>
          </View>
        );
      })}
      {bench > 0 && (
        <T size={12} weight="medium" color={color.ivory} style={{ position: 'absolute', bottom: 2, alignSelf: 'center' }}>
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
