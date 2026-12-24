import { useId } from 'react';
import { Image, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { color } from './theme';

const W = 440;
const H = 560;
/** A band that leans right as it rises: `x` is its left edge at the bottom. */
const band = (x: number, w: number) => `M${x} ${H} L${x + H / 2} 0 h${w} L${x + w} ${H} Z`;

/**
 * The neighbourhood pitch at night, crossed by bands of light. `quiet` keeps
 * the bands in the top corner so lists and forms stay easy to read.
 */
export function Backdrop({ quiet }: { quiet?: boolean }) {
  // Several screens stay mounted on web, so each backdrop needs its own gradient ids.
  const id = `b${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: W / H, opacity: quiet ? 0.5 : 1, overflow: 'hidden' }}>
      <Image source={require('../../assets/neighbourhood.jpg')} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={`${id}-ivory`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFF9E9" stopOpacity={0.96} />
            <Stop offset="0.55" stopColor={color.ivoryDeep} stopOpacity={0.9} />
            <Stop offset="1" stopColor={color.ivoryDeep} stopOpacity={0.35} />
          </LinearGradient>
          <LinearGradient id={`${id}-green`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#13976B" stopOpacity={0.75} />
            <Stop offset="1" stopColor={color.green} stopOpacity={0.3} />
          </LinearGradient>
          <LinearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={quiet ? '0.1' : '0.6'} stopColor={color.night} stopOpacity={0} />
            <Stop offset={quiet ? '0.42' : '1'} stopColor={color.night} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <G transform={`translate(${quiet ? -20 : -44} 0)`}>
          <Path d={band(150, 5)} fill={color.red} />
          <Path d={band(206, 22)} fill={`url(#${id}-ivory)`} />
          <Path d={band(228, 40)} fill={color.night} fillOpacity={0.55} />
          <Path d={band(262, 3)} fill={color.night} />
          <Path d={band(272, 34)} fill={`url(#${id}-green)`} />
          <Path d={band(312, 62)} fill={`url(#${id}-ivory)`} />
          <Path d={band(374, 26)} fill={color.night} fillOpacity={0.7} />
          <Path d={band(404, 16)} fill={color.red} fillOpacity={0.92} />
          <Path d={band(424, 90)} fill={`url(#${id}-green)`} />
        </G>
        <Rect width={W} height={H} fill={`url(#${id}-fade)`} />
      </Svg>
    </View>
  );
}
