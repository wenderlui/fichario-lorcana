// Peças visuais do fichário, em tema escuro azul-noite com dourado: topo com estrelas, emblema,
// visor do valor, tinteiro (o botão de escanear), botões, selos e o aviso com Desfazer.
import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ink } from '../core/models';
import { useStore } from '../lib/store';
import { FIXED, THEME_COLORS, INK_COLOR, INK_ICON, usePalette } from '../lib/theme';

export const font = {
  display: { fontWeight: '800' as const, letterSpacing: -0.5 },
  mono: { fontFamily: 'Courier', fontVariant: ['tabular-nums' as const] },
};

export function useTheme() {
  const { data } = useStore();
  const t = THEME_COLORS[data.layout.theme];
  // `top` é a cor de destaque; `head`/`deep` são o fundo do topo das telas.
  return { top: t.accent, head: t.head, deep: t.headDeep, ...usePalette() };
}

export function T({ style, muted, size = 15, weight = '600', children, numberOfLines }: {
  style?: StyleProp<TextStyle>; muted?: boolean; size?: number; weight?: TextStyle['fontWeight']; children: React.ReactNode; numberOfLines?: number;
}) {
  const p = usePalette();
  return <Text numberOfLines={numberOfLines} style={[{ color: muted ? p.muted : p.text, fontSize: size, fontWeight: weight }, style]}>{children}</Text>;
}

/** Emblema do topo: círculo com borda dourada e brilho na cor da tinta. */
export function Lens({ size = 44 }: { size?: number }) {
  const { top } = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: FIXED.gold, backgroundColor: 'rgba(255,255,255,0.06)',
        alignItems: 'center', justifyContent: 'center', shadowColor: top, shadowOpacity: 0.8, shadowRadius: 10, elevation: 4 }}>
      <Ionicons name="sparkles" size={size * 0.48} color={FIXED.gold} />
    </View>
  );
}

/** Estrelinhas douradas espalhadas no topo, como um céu à noite. */
const STARS: [number, number, number, number][] = [
  [8, 22, 9, 0.55], [18, 62, 6, 0.4], [30, 38, 11, 0.5], [12, 80, 7, 0.35], [45, 88, 8, 0.45], [60, 70, 5, 0.3], [70, 30, 6, 0.3],
];
function Stars() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {STARS.map(([t, l, s, o], i) => (
        <Ionicons key={i} name="star" size={s} color={FIXED.gold} style={{ position: 'absolute', top: `${t}%`, left: `${l}%`, opacity: o }} />
      ))}
    </View>
  );
}

/** Topo da tela na cor do tema, com a lente. */
export function DexHeader({ children, right, left, lens = true }: { children?: React.ReactNode; right?: React.ReactNode; left?: React.ReactNode; lens?: boolean }) {
  const { head, deep } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: head, paddingTop: insets.top + 8, paddingHorizontal: 18, paddingBottom: 20, borderBottomLeftRadius: 30,
      borderBottomRightRadius: 30, borderBottomWidth: 2, borderBottomColor: FIXED.gold + 'AA', gap: 8, overflow: 'hidden' }}>
      {/* Lua cheia ao fundo e estrelas: o topo é um céu à noite na cor da tinta. */}
      <View style={{ position: 'absolute', right: -70, top: -60, width: 230, height: 230, borderRadius: 115, backgroundColor: deep }} />
      <View style={{ position: 'absolute', right: -40, top: -30, width: 170, height: 170, borderRadius: 85, borderWidth: 1.5, borderColor: FIXED.gold + '33' }} />
      <Stars />
      {(lens || right || left) && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>{left ?? (lens ? <Lens /> : <View />)}{right}</View>}
      {children}
    </View>
  );
}

export const HeaderTitle = ({ children }: { children: React.ReactNode }) => <Text style={[{ color: '#FFF8E7', fontSize: 30, marginTop: 4, textShadowColor: FIXED.gold + '66', textShadowRadius: 12 }, font.display]}>{children}</Text>;
export const HeaderSub = ({ children }: { children: React.ReactNode }) => <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 13.5, fontWeight: '700' }}>{children}</Text>;

export function LCD({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: FIXED.gold + '55', borderRadius: 16, padding: 1.5 }, style]}>
      <View style={{ backgroundColor: FIXED.lcd, borderRadius: 15, padding: 14, gap: 4 }}>{children}</View>
    </View>
  );
}
export const LcdText = ({ children, size = 14, dim }: { children: React.ReactNode; size?: number; dim?: boolean }) => (
  <Text style={[font.mono, { color: dim ? FIXED.lcdDim : FIXED.lcdText, fontSize: size }]}>{children}</Text>
);

/** Tinteiro: o botão de escanear, um círculo azul-noite com borda dourada e uma gota de tinta. */
export function Tinteiro({ size = 62 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: size * 0.07, borderColor: FIXED.gold,
      backgroundColor: FIXED.brand, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', top: size * 0.08, left: size * 0.08, right: size * 0.08, bottom: size * 0.08, borderRadius: size,
        borderWidth: size * 0.025, borderColor: 'rgba(255,255,255,0.25)' }} />
      <Ionicons name="water" size={size * 0.42} color="#fff" />
    </View>
  );
}

export function Pill({ text, dot = '#51CF66' }: { text: string; dot?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.2)' }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} />
      <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

export function SyncPill() {
  const { account, sync } = useStore();
  if (!account) return <Pill text="Só neste aparelho" dot="#C9CED8" />;
  if (sync === 'saving') return <Pill text="Salvando…" dot="#FFD43B" />;
  if (sync === 'error') return <Pill text="Falha ao salvar" dot="#FF8A8A" />;
  return <Pill text="Salvo na nuvem" />;
}

export function Tag({ text, color }: { text: string; color: string }) {
  return <Text style={{ fontSize: 10.5, fontWeight: '900', color, backgroundColor: color + '2E', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' }}>{text}</Text>;
}

export function InkDot({ type, size = 20 }: { type: Ink; size?: number }) {
  return (
    <View accessibilityLabel={type} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: INK_COLOR[type], alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={INK_ICON[type] as any} size={size * 0.58} color="#fff" />
    </View>
  );
}

type BtnKind = 'primary' | 'ghost' | 'danger' | 'dangerSolid' | 'light';
export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, style }: {
  title: string; onPress: () => void; kind?: BtnKind; icon?: string; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { top, sunk, text } = useTheme();
  const bg = { primary: top, ghost: sunk, danger: FIXED.bad + '24', dangerSolid: FIXED.bad, light: '#fff' }[kind];
  const fg = { primary: FIXED.ink, ghost: text, danger: FIXED.bad, dangerSolid: '#fff', light: '#1F1F1F' }[kind];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [{ minHeight: 50, borderRadius: 16, paddingHorizontal: 16, backgroundColor: bg, flexDirection: 'row', gap: 8,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, kind === 'light' && { borderWidth: 1.5, borderColor: '#D5D8DE' }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon as any} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 15.5, fontWeight: '800' }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: on ? p.text : p.surface, borderWidth: 1, borderColor: on ? p.text : p.line }}>
      <Text style={{ color: on ? p.bg : p.text, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({ options, value, onChange }: { options: [K, string][]; value: K; onChange: (k: K) => void }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: p.sunk, borderRadius: 14, padding: 4, gap: 3 }}>
      {options.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: value === k }} onPress={() => onChange(k)}
          style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: value === k ? p.surface : 'transparent' }}>
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: value === k ? p.text : p.muted }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }}>
      <T size={20} weight="700">{title}</T>
      {typeof right === 'string' ? <T size={13} muted weight="700">{right}</T> : right}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return <View style={[{ backgroundColor: p.surface, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line, padding: 14 }, style]}>{children}</View>;
}

export function Hint({ text, onPress }: { text: string; onPress?: () => void }) {
  const p = usePalette();
  const { top } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 14, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: p.line }}>
      {onPress && <Ionicons name="sparkles" size={18} color={top} />}
      <Text style={{ flex: 1, color: p.muted, fontWeight: '700', fontSize: 13.5 }}>{text}</Text>
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{body}</Pressable> : body;
}

export function HPBar({ progress, height = 8 }: { progress: number; height?: number }) {
  return (
    <View accessibilityLabel={`${Math.round(progress * 100)} por cento`} style={{ height, borderRadius: height, backgroundColor: 'rgba(127,127,127,0.2)', overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.max(3, Math.min(100, progress * 100))}%`, borderRadius: height, backgroundColor: '#3CC56B' }} />
    </View>
  );
}

export function ToastBar() {
  const { toast, undo } = useStore();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 96, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: FIXED.ink, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 16, maxWidth: '92%' }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, flexShrink: 1 }}>{toast.text}</Text>
        {toast.undo && <Pressable accessibilityRole="button" onPress={undo}><Text style={{ color: '#FFD43B', fontWeight: '900' }}>Desfazer</Text></Pressable>}
      </View>
    </View>
  );
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>
);

/** "‹ Início" no topo das telas internas. */
/** Botão "Voltar" com texto (não só ícone): sempre dá para sair da tela. Sem tela anterior, vai para o início. */
export function Voltar({ onPress, label = 'Voltar' }: { onPress?: () => void; label?: string }) {
  const { text, sunk } = useTheme();
  const sair = onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={sair}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 8, paddingRight: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: sunk }}>
      <Ionicons name="chevron-back" size={18} color={text} />
      <Text style={{ color: text, fontWeight: '800', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function BackButton({ label = 'Início' }: { label?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
      <Ionicons name="chevron-back" size={20} color="#fff" />
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
