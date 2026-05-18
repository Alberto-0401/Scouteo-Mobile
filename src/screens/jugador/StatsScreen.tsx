import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { getJugadorEstadisticas } from '../../api/jugadores';
import { useTheme, type Theme } from '../../theme';

// ─── Animation helpers ────────────────────────────────────────

function FadeSlide({ delay = 0, fromY = 20, children, style }: { delay?: number; fromY?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(fromY)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 350, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 350, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

function FadeSlideLeft({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(-20)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, delay, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 300, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ translateX }] }, style]}>{children}</Animated.View>;
}

function ZoomIn({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, delay, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, delay, useNativeDriver: true, damping: 12 } as any),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ scale }] }, style]}>{children}</Animated.View>;
}

// ─────────────────────────────────────────────────────────────

function SummaryBox({ label, value, color, delay, s }: { label: string; value: number; color: string; delay: number; s: any }) {
  return (
    <ZoomIn delay={delay} style={[s.summaryBox, { borderColor: color + '44' }]}>
      <Text style={[s.summaryNum, { color }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </ZoomIn>
  );
}

function StatRow({ icon, label, value, color, total, s }: {
  icon: string; label: string; value: number; color: string; total?: number; s: any;
}) {
  const pct = total && total > 0 ? (value / total) * 100 : 0;
  return (
    <FadeSlideLeft style={s.statRow}>
      <View style={[s.statRowIcon, { backgroundColor: color + '22' }]}>
        {icon === 'A'
          ? <Text style={{ fontSize: 13, fontWeight: '900', color, lineHeight: 14 }}>A</Text>
          : icon === 'rect'
          ? <View style={{ width: 9, height: 13, backgroundColor: color, borderRadius: 2 }} />
          : <Ionicons name={icon as any} size={14} color={color} />}
      </View>
      <Text style={s.statRowLabel}>{label}</Text>
      <View style={s.statRowRight}>
        {total != null && (
          <View style={s.miniBar}>
            <View style={[s.miniBarFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
          </View>
        )}
        <Text style={[s.statRowValue, { color }]}>{value}</Text>
      </View>
    </FadeSlideLeft>
  );
}

export default function StatsScreen() {
  const { user } = useAuth();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const jugadorId = user?.jugadorId ?? 0;

  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats', jugadorId],
    queryFn: () => getJugadorEstadisticas(jugadorId),
    enabled: jugadorId > 0,
  });

  const esPortero = stats?.posicion === 'portero';
  const valoracion = stats?.valoracionMedia ?? null;

  function valorColor(v: number | null) {
    if (!v) return t.text2;
    if (v >= 8) return t.green;
    if (v >= 6) return t.gold;
    return t.red;
  }

  if (isLoading) {
    return (
      <View style={s.loading}>
        <Text style={s.loadingText}>Cargando...</Text>
      </View>
    );
  }

  if (!stats) {
    return (
      <View style={s.noData}>
        <Ionicons name="stats-chart-outline" size={48} color={t.text2} />
        <Text style={s.noDataText}>Sin estadísticas disponibles</Text>
      </View>
    );
  }

  return (
    <ScrollView style={s.scroll} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

      {/* Resumen top */}
      <FadeSlide delay={0}>
        <View style={s.summaryRow}>
          <SummaryBox label="Partidos"    value={stats.partidosJugados} color={t.blue}   delay={0}   s={s} />
          <SummaryBox label="Minutos"     value={stats.minutosTotales}  color={t.purple} delay={60}  s={s} />
          <SummaryBox label="Goles"       value={stats.goles}           color={t.green}  delay={120} s={s} />
          <SummaryBox label="Asistencias" value={stats.asistencias}     color={t.blue}   delay={180} s={s} />
        </View>
      </FadeSlide>

      {/* Valoración */}
      {valoracion != null && (
        <FadeSlide delay={80}>
          <View style={s.valorCard}>
            <View style={s.valorCardHeader}>
              <View style={s.valorCardLeft}>
                <Text style={s.valorCardTitle}>Valoración Media</Text>
                <Text style={s.valorCardSub}>Basada en {stats.partidosJugados} partidos</Text>
              </View>
              <Text style={[s.valorBig, { color: valorColor(valoracion) }]}>
                {Number(valoracion).toFixed(2)}
              </Text>
            </View>
            <View style={s.valorBarBg}>
              <View style={[s.valorBarFill, {
                width: `${(Number(valoracion) / 10) * 100}%` as any,
                backgroundColor: valorColor(valoracion),
              }]} />
            </View>
            <View style={s.valorHints}>
              <Text style={s.valorHint}>0 — Muy malo</Text>
              <Text style={s.valorHint}>10 — Perfecto</Text>
            </View>
          </View>
        </FadeSlide>
      )}

      {/* Stats ofensivos */}
      <FadeSlide delay={160}>
        <View style={s.card}>
          <Text style={s.cardTitle}>ATAQUE</Text>
          <StatRow icon="football"     label="Goles"           value={stats.goles}           color={t.green}  total={stats.partidosJugados} s={s} />
          <StatRow icon="A"            label="Asistencias"     value={stats.asistencias}     color={t.blue}   total={stats.partidosJugados} s={s} />
          <StatRow icon="time-outline" label="Minutos jugados" value={stats.minutosTotales}  color={t.purple} s={s} />
        </View>
      </FadeSlide>

      {/* Stats disciplina */}
      <FadeSlide delay={220}>
        <View style={s.card}>
          <Text style={s.cardTitle}>DISCIPLINA</Text>
          <StatRow icon="rect" label="Tarjetas amarillas" value={stats.amarillas} color={t.orange} s={s} />
          <StatRow icon="rect" label="Tarjetas rojas"     value={stats.rojas}     color={t.red}    s={s} />
        </View>
      </FadeSlide>

      {/* Stats portero */}
      {esPortero && (
        <FadeSlide delay={280}>
          <View style={s.card}>
            <Text style={s.cardTitle}>PORTERÍA</Text>
            <StatRow icon="shield-checkmark-outline" label="Paradas"            value={stats.paradas}        color={t.green} s={s} />
            <StatRow icon="close-circle-outline"     label="Goles encajados"    value={stats.golesEncajados} color={t.red}   s={s} />
            <StatRow icon="lock-closed-outline"      label="Porterías a cero"   value={stats.porteriasCero}  color={t.gold}  s={s} />
          </View>
        </FadeSlide>
      )}

      {/* Promedio por partido */}
      <FadeSlide delay={340}>
        <View style={s.card}>
          <Text style={s.cardTitle}>PROMEDIO POR PARTIDO</Text>
          <StatRow
            icon="football"
            label="Goles / partido"
            value={stats.partidosJugados > 0 ? parseFloat((stats.goles / stats.partidosJugados).toFixed(2)) : 0}
            color={t.green}
            s={s}
          />
          <StatRow
            icon="A"
            label="Asistencias / partido"
            value={stats.partidosJugados > 0 ? parseFloat((stats.asistencias / stats.partidosJugados).toFixed(2)) : 0}
            color={t.blue}
            s={s}
          />
          <StatRow
            icon="time-outline"
            label="Minutos / partido"
            value={stats.partidosJugados > 0 ? Math.round(stats.minutosTotales / stats.partidosJugados) : 0}
            color={t.purple}
            s={s}
          />
        </View>
      </FadeSlide>

    </ScrollView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    scroll: { flex: 1, backgroundColor: t.bg },
    loading: { flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' },
    loadingText: { color: t.text2 },
    noData: { flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
    noDataText: { color: t.text2, fontSize: 15 },
    summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    summaryBox: {
      flex: 1, backgroundColor: t.card, borderRadius: 12, padding: 12,
      alignItems: 'center', borderWidth: 1,
    },
    summaryNum: { fontSize: 20, fontWeight: '800' },
    summaryLabel: { fontSize: 9, color: t.text2, marginTop: 2, fontWeight: '600' },
    valorCard: {
      backgroundColor: t.card, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.gold + '44', marginBottom: 12,
    },
    valorCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    valorCardLeft: { flex: 1 },
    valorCardTitle: { fontSize: 14, fontWeight: '700', color: t.text },
    valorCardSub: { fontSize: 11, color: t.text2, marginTop: 2 },
    valorBig: { fontSize: 32, fontWeight: '800' },
    valorBarBg: { height: 10, backgroundColor: t.border, borderRadius: 5, overflow: 'hidden' },
    valorBarFill: { height: 10, borderRadius: 5 },
    valorHints: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    valorHint: { fontSize: 9, color: t.text2 },
    card: {
      backgroundColor: t.card, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border, marginBottom: 12,
    },
    cardTitle: { fontSize: 10, fontWeight: '700', color: t.text2, letterSpacing: 1.2, marginBottom: 12 },
    statRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.card, gap: 10 },
    statRowIcon: { borderRadius: 8, padding: 5 },
    statRowLabel: { flex: 1, fontSize: 13, color: t.text2 },
    statRowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    miniBar: { width: 60, height: 4, backgroundColor: t.border, borderRadius: 2, overflow: 'hidden' },
    miniBarFill: { height: 4, borderRadius: 2 },
    statRowValue: { fontSize: 16, fontWeight: '700', width: 40, textAlign: 'right' },
  });
}
