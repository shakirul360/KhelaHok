import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from './backdrop';
import { LEAN, color, font, space } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = ({ name, size = 22, tint = color.text }: { name: IconName; size?: number; tint?: string }) => (
  <MaterialCommunityIcons name={name} size={size} color={tint} />
);

export function T({ size = 16, weight = 'regular', color: c = color.text, style, children, ...rest }: TextProps & {
  size?: number; weight?: keyof typeof font; color?: string; style?: StyleProp<TextStyle>;
}) {
  // The slab has no taka sign, so that one letter comes from Anek Bangla.
  const taka = weight === 'slab' && typeof children === 'string' && children.startsWith('৳');
  return (
    <Text
      {...rest}
      style={[{ fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * (size >= 24 ? 1.18 : 1.42)), color: c }, weight === 'caps' && { textTransform: 'uppercase' }, style]}
    >
      {taka ? <><Text style={{ fontFamily: font.heavy }}>৳</Text>{children.slice(1)}</> : children}
    </Text>
  );
}
export const Muted = (p: ComponentProps<typeof T>) => <T size={15} color={color.muted} {...p} />;
export const H = ({ style, ...p }: ComponentProps<typeof T>) => (
  <T size={17} weight="caps" color={color.ivory} accessibilityRole="header" style={[{ marginTop: 30, marginBottom: 8 }, style]} {...p} />
);

/** The red block that marks what is selected. */
export const Marker = ({ height = 30, width = 16 }: { height?: number; width?: number }) => (
  <View style={{ width, height, backgroundColor: color.red, transform: [{ skewX: LEAN }] }} />
);

/** A pushed screen: back button, title, scrolling body and an optional fixed footer. */
export function Screen({ title, children, footer, flush }: { title: string; children: ReactNode; footer?: ReactNode; flush?: boolean }) {
  const inset = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: color.night }}>
      <Backdrop quiet />
      <View style={[styles.bar, { paddingTop: inset.top + 6 }]}>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Back" style={styles.barButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <Icon name="chevron-left" size={30} />
        </Pressable>
        <T size={18} weight="caps" color={color.ivory} numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: flush ? 0 : space, paddingBottom: 32 + (footer ? 0 : inset.bottom) }}>
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: inset.bottom + 12 }]}>{footer}</View>}
    </View>
  );
}

/** A main tab: the same ground, with a large title in the page. */
export function TabPage({ title, children }: { title: string; children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: color.night }}>
      <Backdrop quiet />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 18, paddingHorizontal: space, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <Marker />
          <T size={32} weight="slab" color={color.ivory} accessibilityRole="header">{title}</T>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled, icon, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'plain'; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const fg = kind === 'primary' ? color.onIvory : color.ivory;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}
    >
      <View style={[styles.slant, kind === 'primary' ? { backgroundColor: color.ivory } : { borderWidth: 1.5, borderColor: color.ivory }]} />
      {icon && <Icon name={icon} size={20} tint={fg} />}
      <T weight="bold" color={fg}>{label}</T>
    </Pressable>
  );
}

export const LinkText = ({ label, onPress, tint = color.ivory }: { label: string; onPress: () => void; tint?: string }) => (
  <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
    <T weight="bold" color={tint}>{label}</T>
  </Pressable>
);

export function Chip({ label, on, onPress, disabled }: { label: string; on?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: !!on, disabled }} disabled={disabled} onPress={onPress}
      style={[styles.chip, disabled && { opacity: 0.4 }]}
    >
      <View style={[styles.slant, { borderWidth: 1.5, borderColor: on ? color.red : color.line, backgroundColor: on ? color.red : color.surface }]} />
      <T size={15} weight="medium">{label}</T>
    </Pressable>
  );
}
export const Chips = ({ children, scroll }: { children: ReactNode; scroll?: boolean }) => scroll
  ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space, flexGrow: 0 }} contentContainerStyle={{ gap: 2, paddingHorizontal: space - 6 }}>{children}</ScrollView>
  : <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 2, rowGap: 8, marginHorizontal: -6 }}>{children}</View>;

export function Row({ title, sub, icon, left, right, onPress }: {
  title: string; sub?: string; icon?: IconName; left?: ReactNode; right?: ReactNode; onPress?: () => void;
}) {
  const body = (
    <>
      {left ?? (icon && <Icon name={icon} tint={color.ivory} />)}
      <View style={{ flex: 1 }}>
        <T weight="medium">{title}</T>
        {!!sub && <Muted>{sub}</Muted>}
      </View>
      {right ?? (onPress && <Icon name="chevron-right" tint={color.muted} />)}
    </>
  );
  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>{body}</Pressable>
    : <View style={styles.row}>{body}</View>;
}

export const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact}>
    <Muted style={{ flexShrink: 0 }}>{label}</Muted>
    <T weight="medium" style={{ flex: 1, textAlign: 'right' }}>{value}</T>
  </View>
);

export function Note({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'warn' }) {
  const warn = tone === 'warn';
  return (
    <View style={{ backgroundColor: warn ? color.ivory : color.surface, padding: 14, paddingLeft: warn ? 40 : 14, marginTop: 16, overflow: 'hidden' }}>
      {warn && <View style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 14, backgroundColor: color.red, transform: [{ skewX: LEAN }] }} />}
      <T size={15} weight={warn ? 'medium' : 'regular'} color={warn ? color.onIvory : color.text}>{children}</T>
    </View>
  );
}

export const Field = ({ label, ...p }: ComponentProps<typeof TextInput> & { label: string }) => (
  <View style={{ marginTop: 18 }}>
    <T size={15} weight="medium" style={{ marginBottom: 6 }}>{label}</T>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} {...p} style={[styles.input, p.multiline && { minHeight: 88, textAlignVertical: 'top' }]} />
  </View>
);

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const step = (by: number, name: IconName, word: string) => (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${word} ${label.toLowerCase()}`} disabled={value + by < min || value + by > max}
      onPress={() => onChange(value + by)} style={[styles.step, (value + by < min || value + by > max) && { opacity: 0.3 }]}
    >
      <Icon name={name} tint={color.ivory} />
    </Pressable>
  );
  return (
    <View style={[styles.fact, { alignItems: 'center' }]}>
      <T weight="medium" style={{ flex: 1 }}>{label}</T>
      {step(-1, 'minus', 'Fewer')}
      <T size={22} weight="bold" style={{ width: 40, textAlign: 'center' }}>{value}</T>
      {step(1, 'plus', 'More')}
    </View>
  );
}

export const Initials = ({ name, size = 40 }: { name: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.green, alignItems: 'center', justifyContent: 'center' }}>
    <T size={size * 0.36} weight="bold" color={color.ivory}>{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</T>
  </View>
);

export const Empty = ({ title, body, action }: { title: string; body: string; action?: ReactNode }) => (
  <View style={{ paddingVertical: 28, gap: 6 }}>
    <T size={18} weight="bold">{title}</T>
    <Muted style={{ marginBottom: 10 }}>{body}</Muted>
    {action}
  </View>
);

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingRight: space, paddingBottom: 6 },
  barButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: space, paddingTop: 12, borderTopWidth: 1, borderColor: color.line, gap: 10, backgroundColor: color.night },
  button: { minHeight: 52, paddingHorizontal: 22, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  slant: { position: 'absolute', top: 0, bottom: 0, left: 6, right: 6, transform: [{ skewX: LEAN }] },
  chip: { minHeight: 44, paddingHorizontal: 20, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: color.line },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: color.line },
  input: { minHeight: 52, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface, paddingHorizontal: 14, paddingVertical: 12, fontFamily: font.regular, fontSize: 17, color: color.text },
  step: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: color.ivory, alignItems: 'center', justifyContent: 'center' },
});
