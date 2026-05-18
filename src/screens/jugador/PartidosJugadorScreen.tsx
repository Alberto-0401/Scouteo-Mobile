import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { getPartidos } from '../../api/partidos';
import { getAlineacionesByPartido } from '../../api/alineaciones';
import type { Partido } from '../../api/partidos';
import type { Alineacion } from '../../api/alineaciones';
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

// ─────────────────────────────────────────────────────────────

function MiniStat({ icon, value, color }: { icon: any; value: string; color: string }) {
  return (
    <View style={miniStatStyle.row}>
      {icon === 'A'
        ? <Text style={{ fontSize: 12, fontWeight: '900', color, lineHeight: 13 }}>A</Text>
        : icon === 'rect'
        ? <View style={{ width: 8, height: 11, backgroundColor: color, borderRadius: 2 }} />
        : <Ionicons name={icon} size={13} color={color} />}
      <Text style={[miniStatStyle.text, { color }]}>{value}</Text>
    </View>
  );
}

const miniStatStyle = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { fontSize: 12, fontWeight: '600' },
});

function PartidoRow({ partido, jugadorId, index }: { partido: Partido; jugadorId: number; index: number }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  const { data: alineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
    staleTime: 60_000,
  });

  const myAlin = (alineaciones ?? []).find(a => a.jugadorId === jugadorId) ?? null;
  if (!myAlin) return null;

  const fecha = new Date(partido.fechaHora);
  const resultColor = partido.resultado === 'victoria' ? t.green : partido.resultado === 'derrota' ? t.red : t.gold;

  function valorColor(v: number | null) {
    if (!v) return t.text2;
    if (v >= 8) return t.green;
    if (v >= 6) return t.gold;
    return t.red;
  }

  return (
    <FadeSlide delay={index * 60}>
      <View style={s.card}>
        {/* Top row */}
        <View style={s.cardTop}>
          <View style={s.dateBox}>
            <Text style={s.dateDay}>{fecha.getDate().toString().padStart(2, '0')}</Text>
            <Text style={s.dateMonth}>{fecha.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Text>
          </View>
          <View style={s.cardInfo}>
            <Text style={s.rival}>vs {partido.rival}</Text>
            <Text style={s.meta}>{partido.tipo?.toUpperCase()}  ·  {partido.campo ?? '—'}</Text>
            {(partido.golesFavor != null && partido.golesContra != null) && (
              <Text style={[s.marcador, { color: resultColor }]}>
                {partido.golesFavor} – {partido.golesContra}
              </Text>
            )}
          </View>
          {partido.resultado && (
            <View style={[s.resultBadge, { backgroundColor: resultColor }]}>
              <Text style={s.resultText}>
                {partido.resultado === 'victoria' ? 'V' : partido.resultado === 'derrota' ? 'D' : 'E'}
              </Text>
            </View>
          )}
        </View>

        {/* Stats del jugador en ese partido */}
        <View style={s.statsBar}>
          <MiniStat icon="time-outline" value={`${myAlin.minutosJugados}'`} color={t.text2} />
          {myAlin.goles > 0 && <MiniStat icon="football" value={String(myAlin.goles)} color={t.green} />}
          {myAlin.asistencias > 0 && <MiniStat icon="A" value={String(myAlin.asistencias)} color={t.blue} />}
          {myAlin.tarjetasAmarillas > 0 && <MiniStat icon="rect" value={String(myAlin.tarjetasAmarillas)} color={t.orange} />}
          {myAlin.tarjetasRojas > 0 && <MiniStat icon="rect" value={String(myAlin.tarjetasRojas)} color={t.red} />}
          {myAlin.posicionPartido && (
            <View style={s.posBadge}>
              <Text style={s.posText}>{myAlin.posicionPartido}</Text>
            </View>
          )}
          {myAlin.valoracion != null && (
            <View style={[s.valorChip, { backgroundColor: valorColor(myAlin.valoracion) + '22' }]}>
              <Ionicons name="star" size={10} color={valorColor(myAlin.valoracion)} />
              <Text style={[s.valorText, { color: valorColor(myAlin.valoracion) }]}>
                {Number(myAlin.valoracion).toFixed(1)}
              </Text>
            </View>
          )}
        </View>

        {/* Nota del entrenador */}
        {myAlin.notaEntrenador && (
          <View style={s.notaBox}>
            <Ionicons name="chatbubble-outline" size={12} color={t.gold} />
            <Text style={s.notaText} numberOfLines={2}>{myAlin.notaEntrenador}</Text>
          </View>
        )}
      </View>
    </FadeSlide>
  );
}

export default function PartidosJugadorScreen() {
  const { user } = useAuth();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const jugadorId = user?.jugadorId ?? 0;

  const { data: partidos, isLoading, refetch } = useQuery({
    queryKey: ['partidos'],
    queryFn: getPartidos,
  });

  const sorted = [...(partidos ?? [])].sort(
    (a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()
  );

  return (
    <View style={s.container}>
      <FlatList
        data={sorted}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        renderItem={({ item, index }) => (
          <PartidoRow partido={item} jugadorId={jugadorId} index={index} />
        )}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="football-outline" size={40} color={t.text2} />
            <Text style={s.emptyText}>Sin partidos jugados</Text>
          </View>
        }
      />
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    card: {
      backgroundColor: t.card, borderRadius: 14, marginBottom: 10,
      borderWidth: 1, borderColor: t.border, overflow: 'hidden',
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', padding: 14 },
    dateBox: {
      backgroundColor: t.sidebar, borderRadius: 10, width: 48, paddingVertical: 8,
      alignItems: 'center', marginRight: 14, borderWidth: 1, borderColor: t.gold + '33',
    },
    dateDay: { fontSize: 18, fontWeight: '800', color: t.gold, lineHeight: 20 },
    dateMonth: { fontSize: 9, color: t.text2, fontWeight: '700' },
    cardInfo: { flex: 1 },
    rival: { fontSize: 15, fontWeight: '700', color: t.text },
    meta: { fontSize: 11, color: t.text2, marginTop: 2 },
    marcador: { fontSize: 15, fontWeight: '800', marginTop: 3 },
    resultBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    resultText: { color: '#fff', fontWeight: '800', fontSize: 12 },
    statsBar: {
      flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
      paddingHorizontal: 14, paddingBottom: 12, gap: 8,
      borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10,
    },
    posBadge: { backgroundColor: t.metaChip, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    posText: { fontSize: 10, color: t.text2, fontWeight: '700' },
    valorChip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
    valorText: { fontSize: 12, fontWeight: '800' },
    notaBox: {
      flexDirection: 'row', alignItems: 'flex-start', gap: 6,
      paddingHorizontal: 14, paddingBottom: 12,
    },
    notaText: { flex: 1, fontSize: 12, color: t.text2, fontStyle: 'italic' },
    empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyText: { color: t.text2, fontSize: 14 },
  });
}
