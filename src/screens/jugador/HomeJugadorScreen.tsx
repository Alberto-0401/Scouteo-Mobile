import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated } from 'react-native';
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

function StatBox({ label, value, color, delay, s }: { label: string; value: number; color: string; delay: number; s: any }) {
  return (
    <ZoomIn delay={delay} style={[s.statBox, { borderColor: color + '33' }]}>
      <Text style={[s.statNum, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </ZoomIn>
  );
}

export default function HomeJugadorScreen() {
  const { user, logout } = useAuth();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const jugadorId = user?.jugadorId ?? 0;

  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats', jugadorId],
    queryFn: () => getJugadorEstadisticas(jugadorId),
    enabled: jugadorId > 0,
  });

  const valoracion = stats?.valoracionMedia ?? null;
  const esPortero = stats?.posicion === 'portero';

  function valorColor(v: number | null) {
    if (!v) return t.text2;
    if (v >= 8) return t.green;
    if (v >= 6) return t.gold;
    return t.red;
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

        {/* Header */}
        <FadeSlide delay={0}>
          <View style={s.header}>
            <View>
              <Text style={s.greeting}>Hola, {user?.nombre}</Text>
              <Text style={s.subGreeting}>Tu rendimiento esta temporada</Text>
            </View>
            <TouchableOpacity onPress={logout} style={s.logoutBtn}>
              <Ionicons name="log-out-outline" size={22} color={t.text2} />
            </TouchableOpacity>
          </View>
        </FadeSlide>

        {/* Perfil */}
        <FadeSlide delay={80} style={s.section}>
          <View style={s.profileCard}>
            <View style={s.avatarBig}>
              <Text style={s.avatarText}>
                {user?.nombre?.[0]}{user?.apellidos?.[0]}
              </Text>
            </View>
            <View style={s.profileInfo}>
              <Text style={s.profileName}>{user?.nombre} {user?.apellidos}</Text>
              {stats && (
                <>
                  <Text style={s.profilePos}>{stats.posicion?.replace(/_/g, ' ').toUpperCase()}</Text>
                  <View style={s.dorsalBadge}>
                    <Text style={s.dorsalText}>#{stats.dorsal ?? '—'}</Text>
                  </View>
                </>
              )}
            </View>
            {valoracion != null && (
              <View style={[s.valorBig, { backgroundColor: valorColor(valoracion) + '22' }]}>
                <Text style={[s.valorNum, { color: valorColor(valoracion) }]}>{Number(valoracion).toFixed(1)}</Text>
                <Text style={s.valorLabel}>Valor.</Text>
              </View>
            )}
          </View>
        </FadeSlide>

        {/* Stats principales */}
        {stats && (
          <>
            <FadeSlide delay={160} style={s.section}>
              <View style={s.sectionHeader}>
                <Ionicons name="stats-chart-outline" size={15} color={t.gold} />
                <Text style={s.sectionTitle}>ESTA TEMPORADA</Text>
              </View>
              <View style={s.statsGrid}>
                <StatBox label="Partidos"    value={stats.partidosJugados} color={t.blue}   delay={0}   s={s} />
                <StatBox label="Minutos"     value={stats.minutosTotales}  color={t.text2}  delay={60}  s={s} />
                <StatBox label="Goles"       value={stats.goles}           color={t.green}  delay={120} s={s} />
                <StatBox label="Asistencias" value={stats.asistencias}     color={t.blue}   delay={180} s={s} />
                <StatBox label="Amarillas"   value={stats.amarillas}       color={t.orange} delay={240} s={s} />
                <StatBox label="Rojas"       value={stats.rojas}           color={t.red}    delay={300} s={s} />
                {esPortero && (
                  <>
                    <StatBox label="Paradas" value={stats.paradas}        color={t.green} delay={360} s={s} />
                    <StatBox label="P. Cero" value={stats.porteriasCero}  color={t.gold}  delay={420} s={s} />
                  </>
                )}
              </View>
            </FadeSlide>

            {/* Barra valoración */}
            {valoracion != null && (
              <FadeSlide delay={240} style={s.section}>
                <View style={s.sectionHeader}>
                  <Ionicons name="star-outline" size={15} color={t.gold} />
                  <Text style={s.sectionTitle}>VALORACIÓN MEDIA</Text>
                </View>
                <View style={s.valorCard}>
                  <View style={s.valorCardRow}>
                    <Text style={s.valorCardLabel}>Rendimiento</Text>
                    <Text style={[s.valorCardNum, { color: valorColor(valoracion) }]}>
                      {Number(valoracion).toFixed(1)} / 10
                    </Text>
                  </View>
                  <View style={s.barBg}>
                    <View style={[s.barFill, {
                      width: `${(Number(valoracion) / 10) * 100}%` as any,
                      backgroundColor: valorColor(valoracion),
                    }]} />
                  </View>
                  <View style={s.barHints}>
                    <Text style={s.barHint}>Malo</Text>
                    <Text style={s.barHint}>Regular</Text>
                    <Text style={s.barHint}>Excelente</Text>
                  </View>
                </View>
              </FadeSlide>
            )}
          </>
        )}

        {isLoading && (
          <FadeSlide delay={100} style={s.section}>
            <View style={s.loadingCard}>
              <Text style={s.loadingText}>Cargando estadísticas...</Text>
            </View>
          </FadeSlide>
        )}

        {!isLoading && !stats && (
          <FadeSlide delay={100} style={s.section}>
            <View style={s.emptyCard}>
              <Ionicons name="stats-chart-outline" size={36} color={t.text2} />
              <Text style={s.emptyText}>Sin estadísticas disponibles</Text>
            </View>
          </FadeSlide>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8,
    },
    greeting: { fontSize: 22, fontWeight: '700', color: t.text },
    subGreeting: { fontSize: 13, color: t.text2, marginTop: 2 },
    logoutBtn: { padding: 8 },
    section: { marginTop: 20, paddingHorizontal: 16 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
    sectionTitle: { fontSize: 11, fontWeight: '700', color: t.text2, letterSpacing: 1.2 },
    profileCard: {
      backgroundColor: t.card, borderRadius: 16, padding: 16,
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderColor: t.gold + '44',
    },
    avatarBig: {
      width: 60, height: 60, borderRadius: 30,
      backgroundColor: t.gold + '22', borderWidth: 2, borderColor: t.gold + '66',
      alignItems: 'center', justifyContent: 'center', marginRight: 14,
    },
    avatarText: { fontSize: 20, fontWeight: '800', color: t.gold },
    profileInfo: { flex: 1 },
    profileName: { fontSize: 16, fontWeight: '700', color: t.text },
    profilePos: { fontSize: 11, color: t.text2, marginTop: 4, letterSpacing: 0.8 },
    dorsalBadge: {
      marginTop: 6, backgroundColor: t.gold + '22', borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start',
      borderWidth: 1, borderColor: t.gold + '55',
    },
    dorsalText: { fontSize: 13, fontWeight: '800', color: t.gold },
    valorBig: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
    valorNum: { fontSize: 22, fontWeight: '800' },
    valorLabel: { fontSize: 9, color: t.text2, marginTop: 1 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    statBox: {
      width: '30%', flexGrow: 1, backgroundColor: t.card, borderRadius: 12, padding: 12,
      alignItems: 'center', borderWidth: 1,
    },
    statNum: { fontSize: 20, fontWeight: '800' },
    statLabel: { fontSize: 10, color: t.text2, marginTop: 2, fontWeight: '600', textAlign: 'center' },
    valorCard: { backgroundColor: t.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border },
    valorCardRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
    valorCardLabel: { color: t.text2, fontSize: 13 },
    valorCardNum: { fontSize: 15, fontWeight: '700' },
    barBg: { height: 10, backgroundColor: t.border, borderRadius: 5, overflow: 'hidden' },
    barFill: { height: 10, borderRadius: 5 },
    barHints: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    barHint: { color: t.text2, fontSize: 9 },
    loadingCard: { padding: 32, alignItems: 'center', backgroundColor: t.card, borderRadius: 14 },
    loadingText: { color: t.text2 },
    emptyCard: { padding: 32, alignItems: 'center', backgroundColor: t.card, borderRadius: 14, gap: 10 },
    emptyText: { color: t.text2, fontSize: 14 },
  });
}
