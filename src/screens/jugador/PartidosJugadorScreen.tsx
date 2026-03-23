import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { getPartidos } from '../../api/partidos';
import { getAlineacionesByPartido } from '../../api/alineaciones';
import type { Partido } from '../../api/partidos';
import type { Alineacion } from '../../api/alineaciones';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
const TEXT = '#FFFFFF';
const TEXT2 = '#8899AA';
const GREEN = '#2ECC71';
const RED = '#E74C3C';
const ORANGE = '#F39C12';
const BLUE = '#3498DB';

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

function valorColor(v: number | null) {
  if (!v) return TEXT2;
  if (v >= 8) return GREEN;
  if (v >= 6) return GOLD;
  return RED;
}

function PartidoRow({ partido, jugadorId, index }: { partido: Partido; jugadorId: number; index: number }) {
  const { data: alineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
    staleTime: 60_000,
  });

  const myAlin = (alineaciones ?? []).find(a => a.jugadorId === jugadorId) ?? null;
  if (!myAlin) return null;

  const fecha = new Date(partido.fechaHora);
  const resultColor = partido.resultado === 'victoria' ? GREEN : partido.resultado === 'derrota' ? RED : GOLD;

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
          <MiniStat icon="time-outline" value={`${myAlin.minutosJugados}'`} color={TEXT2} />
          {myAlin.goles > 0 && <MiniStat icon="football" value={String(myAlin.goles)} color={GREEN} />}
          {myAlin.asistencias > 0 && <MiniStat icon="git-branch-outline" value={String(myAlin.asistencias)} color={BLUE} />}
          {myAlin.tarjetasAmarillas > 0 && <MiniStat icon="card" value={String(myAlin.tarjetasAmarillas)} color={ORANGE} />}
          {myAlin.tarjetasRojas > 0 && <MiniStat icon="card" value={String(myAlin.tarjetasRojas)} color={RED} />}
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
            <Ionicons name="chatbubble-outline" size={12} color={GOLD} />
            <Text style={s.notaText} numberOfLines={2}>{myAlin.notaEntrenador}</Text>
          </View>
        )}
      </View>
    </FadeSlide>
  );
}

function MiniStat({ icon, value, color }: { icon: any; value: string; color: string }) {
  return (
    <View style={s.miniStat}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={[s.miniStatText, { color }]}>{value}</Text>
    </View>
  );
}

export default function PartidosJugadorScreen() {
  const { user } = useAuth();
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
            <Ionicons name="football-outline" size={40} color={TEXT2} />
            <Text style={s.emptyText}>Sin partidos jugados</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: NAVY },
  card: {
    backgroundColor: CARD, borderRadius: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#243550', overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  dateBox: {
    backgroundColor: SIDEBAR, borderRadius: 10, width: 48, paddingVertical: 8,
    alignItems: 'center', marginRight: 14, borderWidth: 1, borderColor: GOLD + '33',
  },
  dateDay: { fontSize: 18, fontWeight: '800', color: GOLD, lineHeight: 20 },
  dateMonth: { fontSize: 9, color: TEXT2, fontWeight: '700' },
  cardInfo: { flex: 1 },
  rival: { fontSize: 15, fontWeight: '700', color: TEXT },
  meta: { fontSize: 11, color: TEXT2, marginTop: 2 },
  marcador: { fontSize: 15, fontWeight: '800', marginTop: 3 },
  resultBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  resultText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  statsBar: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
    paddingHorizontal: 14, paddingBottom: 12, gap: 8,
    borderTopWidth: 1, borderTopColor: '#243550', paddingTop: 10,
  },
  miniStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniStatText: { fontSize: 12, fontWeight: '600' },
  posBadge: { backgroundColor: '#243550', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  posText: { fontSize: 10, color: TEXT2, fontWeight: '700' },
  valorChip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  valorText: { fontSize: 12, fontWeight: '800' },
  notaBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    paddingHorizontal: 14, paddingBottom: 12,
  },
  notaText: { flex: 1, fontSize: 12, color: TEXT2, fontStyle: 'italic' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { color: TEXT2, fontSize: 14 },
});
