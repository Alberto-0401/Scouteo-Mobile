import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getJugadorEstadisticas } from '../../api/jugadores';
import { getHistorialByJugador } from '../../api/historial-medico';
import type { PlantillaStackParamList } from '../../navigation/EntrenadorNavigator';
import { useTheme, type Theme } from '../../theme';

type Props = NativeStackScreenProps<PlantillaStackParamList, 'JugadorDetalle'>;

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

function StatCard({ label, value, color, icon, delay, t, s }: {
  label: string; value: string | number; color?: string; icon: string; delay: number; t: Theme; s: any;
}) {
  return (
    <ZoomIn delay={delay} style={s.statCard}>
      <View style={[s.statIcon, { backgroundColor: (color ?? t.gold) + '22' }]}>
        {icon === 'A'
          ? <Text style={{ fontSize: 15, fontWeight: '900', color: color ?? t.gold, lineHeight: 18 }}>A</Text>
          : icon === 'rect'
          ? <View style={{ width: 11, height: 16, backgroundColor: color ?? t.gold, borderRadius: 2 }} />
          : <Ionicons name={icon as any} size={18} color={color ?? t.gold} />}
      </View>
      <Text style={[s.statValue, { color: color ?? t.text }]}>{value ?? '—'}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </ZoomIn>
  );
}

export default function JugadorDetalleScreen({ route }: Props) {
  const { jugadorId } = route.params;
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  const { data: stats, isLoading } = useQuery({
    queryKey: ['jugador-stats', jugadorId],
    queryFn: () => getJugadorEstadisticas(jugadorId),
  });

  const { data: historial } = useQuery({
    queryKey: ['historial-medico', jugadorId],
    queryFn: () => getHistorialByJugador(jugadorId),
  });

  const esPortero = stats?.posicion === 'portero';

  function valoracionColor(v: number | null) {
    if (!v) return t.text2;
    if (v >= 8) return t.green;
    if (v >= 6) return t.gold;
    return t.red;
  }

  const valoracion = stats?.valoracionMedia;

  return (
    <ScrollView style={s.scroll} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

      {/* Header del jugador */}
      <FadeSlide delay={0} style={s.header}>
        <View style={s.avatarBig}>
          <Text style={s.avatarBigText}>
            {stats ? `${stats.nombre[0]}${stats.apellidos[0]}`.toUpperCase() : '?'}
          </Text>
        </View>
        <Text style={s.playerName}>{stats ? `${stats.nombre} ${stats.apellidos}` : '...'}</Text>
        <View style={s.headerMeta}>
          {stats?.posicion && (
            <View style={s.posBadge}>
              <Text style={s.posText}>{stats.posicion.replace(/_/g, ' ').toUpperCase()}</Text>
            </View>
          )}
          {stats?.dorsal != null && (
            <View style={s.dorsalBadge}>
              <Text style={s.dorsalText}>#{stats.dorsal}</Text>
            </View>
          )}
        </View>
        {valoracion != null && (
          <View style={[s.valoracionBig, { backgroundColor: valoracionColor(valoracion) + '22' }]}>
            <Text style={[s.valoracionNum, { color: valoracionColor(valoracion) }]}>
              {valoracion.toFixed(1)}
            </Text>
            <Text style={s.valoracionLabel}>Valoración media</Text>
          </View>
        )}
      </FadeSlide>

      {isLoading && (
        <View style={s.loading}>
          <Text style={s.loadingText}>Cargando estadísticas...</Text>
        </View>
      )}

      {stats && (
        <>
          {/* Stats principales */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>ESTADÍSTICAS</Text>
            <View style={s.statsGrid}>
              <StatCard label="Partidos" value={stats.partidosJugados} icon="football-outline" color={t.blue} delay={0} t={t} s={s} />
              <StatCard label="Minutos" value={stats.minutosTotales} icon="time-outline" color={t.text2} delay={60} t={t} s={s} />
              <StatCard label="Goles" value={stats.goles} icon="football" color={t.green} delay={120} t={t} s={s} />
              <StatCard label="Asistencias" value={stats.asistencias} icon="A" color={t.blue} delay={180} t={t} s={s} />
              <StatCard label="Amarillas" value={stats.amarillas} icon="rect" color={t.orange} delay={240} t={t} s={s} />
              <StatCard label="Rojas" value={stats.rojas} icon="rect" color={t.red} delay={300} t={t} s={s} />
            </View>
          </View>

          {/* Stats de portero */}
          {esPortero && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>ESTADÍSTICAS PORTERO</Text>
              <View style={s.statsGrid}>
                <StatCard label="Paradas" value={stats.paradas} icon="shield-checkmark-outline" color={t.green} delay={0} t={t} s={s} />
                <StatCard label="Goles encajados" value={stats.golesEncajados} icon="close-circle-outline" color={t.red} delay={60} t={t} s={s} />
                <StatCard label="Portería cero" value={stats.porteriasCero} icon="lock-closed-outline" color={t.gold} delay={120} t={t} s={s} />
              </View>
            </View>
          )}

          {/* Barra de rendimiento */}
          {valoracion != null && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>RENDIMIENTO</Text>
              <View style={s.rendCard}>
                <View style={s.rendHeader}>
                  <Text style={s.rendLabel}>Valoración media</Text>
                  <Text style={[s.rendValue, { color: valoracionColor(valoracion) }]}>
                    {valoracion.toFixed(1)} / 10
                  </Text>
                </View>
                <View style={s.barBg}>
                  <View
                    style={[s.barFill, {
                      width: `${(valoracion / 10) * 100}%` as any,
                      backgroundColor: valoracionColor(valoracion),
                    }]}
                  />
                </View>
                <View style={s.rendHints}>
                  <Text style={s.rendHint}>0</Text>
                  <Text style={s.rendHint}>5</Text>
                  <Text style={s.rendHint}>10</Text>
                </View>
              </View>
            </View>
          )}
        </>
      )}

      {/* Historial médico */}
      {historial && historial.length > 0 && (
        <FadeSlide delay={400}>
          <View style={s.section}>
            <Text style={s.sectionTitle}>HISTORIAL MÉDICO</Text>
            {historial.map((h) => (
              <View key={h.id} style={s.medicoCard}>
                <View style={s.medicoHeader}>
                  <Ionicons name="medkit-outline" size={14} color={t.red} />
                  <Text style={s.medicoTipo}>{h.tipoLesion}</Text>
                  {h.diasFuera != null && (
                    <View style={s.diasBadge}>
                      <Text style={s.diasText}>{h.diasFuera}d</Text>
                    </View>
                  )}
                </View>
                {h.zonaAfectada && <Text style={s.medicoMeta}>{h.zonaAfectada}</Text>}
                <Text style={s.medicoFecha}>
                  {new Date(h.fechaLesion).toLocaleDateString('es-ES')}
                  {h.fechaAlta ? ` → Alta: ${new Date(h.fechaAlta).toLocaleDateString('es-ES')}` : ' → En curso'}
                </Text>
              </View>
            ))}
          </View>
        </FadeSlide>
      )}
    </ScrollView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    scroll: { flex: 1, backgroundColor: t.bg },
    header: {
      backgroundColor: t.sidebar, paddingVertical: 28, paddingHorizontal: 20,
      alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.card,
    },
    avatarBig: {
      width: 80, height: 80, borderRadius: 40,
      backgroundColor: t.gold + '22', borderWidth: 2, borderColor: t.gold + '66',
      alignItems: 'center', justifyContent: 'center', marginBottom: 12,
    },
    avatarBigText: { fontSize: 28, fontWeight: '800', color: t.gold },
    playerName: { fontSize: 20, fontWeight: '700', color: t.text, marginBottom: 8 },
    headerMeta: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    posBadge: { backgroundColor: t.metaChip, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
    posText: { color: t.text2, fontSize: 11, fontWeight: '700' },
    dorsalBadge: { backgroundColor: t.gold + '22', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
    dorsalText: { color: t.gold, fontSize: 11, fontWeight: '800' },
    valoracionBig: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10, alignItems: 'center' },
    valoracionNum: { fontSize: 28, fontWeight: '800' },
    valoracionLabel: { fontSize: 11, color: t.text2, marginTop: 2 },
    loading: { padding: 40, alignItems: 'center' },
    loadingText: { color: t.text2 },
    section: { padding: 20, paddingBottom: 0 },
    sectionTitle: { fontSize: 11, fontWeight: '700', color: t.text2, letterSpacing: 1.2, marginBottom: 12 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    statCard: {
      width: '30.5%', backgroundColor: t.card, borderRadius: 12, padding: 12,
      alignItems: 'center', borderWidth: 1, borderColor: t.border,
    },
    statIcon: { borderRadius: 16, padding: 6, marginBottom: 8 },
    statValue: { fontSize: 20, fontWeight: '800', color: t.text },
    statLabel: { fontSize: 10, color: t.text2, marginTop: 2, fontWeight: '600', textAlign: 'center' },
    rendCard: { backgroundColor: t.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border },
    rendHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
    rendLabel: { color: t.text2, fontSize: 13 },
    rendValue: { fontSize: 16, fontWeight: '700' },
    barBg: { height: 8, backgroundColor: t.border, borderRadius: 4, overflow: 'hidden' },
    barFill: { height: 8, borderRadius: 4 },
    rendHints: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    rendHint: { color: t.text2, fontSize: 10 },
    medicoCard: {
      backgroundColor: t.card, borderRadius: 10, padding: 12, marginBottom: 8,
      borderWidth: 1, borderColor: t.border,
    },
    medicoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    medicoTipo: { flex: 1, color: t.text, fontSize: 13, fontWeight: '600' },
    diasBadge: { backgroundColor: t.red + '22', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    diasText: { color: t.red, fontSize: 11, fontWeight: '700' },
    medicoMeta: { color: t.text2, fontSize: 12, marginBottom: 2 },
    medicoFecha: { color: t.text2, fontSize: 11 },
  });
}
