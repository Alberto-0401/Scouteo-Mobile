import React, { useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { getPartidos } from '../../api/partidos';
import { getEntrenamientos } from '../../api/asistencias';
import { getJugadores } from '../../api/jugadores';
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

function ScalePressable({ onPress, style, children }: { onPress: () => void; style?: any; children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.93, useNativeDriver: true, speed: 50 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start()}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────

export default function HomeEntrenadorScreen() {
  const { user, logout } = useAuth();
  const navigation = useNavigation<any>();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  const { data: partidos } = useQuery({
    queryKey: ['partidos'],
    queryFn: getPartidos,
  });

  const { data: entrenamientos } = useQuery({
    queryKey: ['entrenamientos'],
    queryFn: getEntrenamientos,
  });

  const { data: jugadores } = useQuery({
    queryKey: ['jugadores'],
    queryFn: getJugadores,
  });

  const now = new Date();

  const proximoPartido = (partidos ?? [])
    .filter(p => new Date(p.fechaHora) >= now)
    .sort((a, b) => new Date(a.fechaHora).getTime() - new Date(b.fechaHora).getTime())[0];

  const proximoEntrenamiento = (entrenamientos ?? [])
    .filter(e => new Date(e.fechaHora) >= now)
    .sort((a, b) => new Date(a.fechaHora).getTime() - new Date(b.fechaHora).getTime())[0];

  const activos = (jugadores ?? []).filter(j => j.estado === 'activo').length;
  const lesionados = (jugadores ?? []).filter(j => j.estado === 'lesionado').length;
  const sancionados = (jugadores ?? []).filter(j => j.estado === 'sancionado').length;

  const jugados = (partidos ?? []).filter(p => new Date(p.fechaHora) <= now);
  const victorias = jugados.filter(p => p.resultado === 'victoria').length;
  const derrotas = jugados.filter(p => p.resultado === 'derrota').length;
  const empates = jugados.filter(p => p.resultado === 'empate').length;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <FadeSlide delay={0}>
          <View style={s.header}>
            <View>
              <Text style={s.greeting}>Hola, {user?.nombre}</Text>
              <Text style={s.subGreeting}>Panel del Entrenador</Text>
            </View>
            <TouchableOpacity onPress={logout} style={s.logoutBtn}>
              <Ionicons name="log-out-outline" size={22} color={t.text2} />
            </TouchableOpacity>
          </View>
        </FadeSlide>

        {/* Próximo Partido */}
        <FadeSlide delay={80} style={s.section}>
          <View style={s.sectionHeader}>
            <Ionicons name="football-outline" size={16} color={t.gold} />
            <Text style={s.sectionTitle}>PRÓXIMO PARTIDO</Text>
          </View>
          {proximoPartido ? (
            <TouchableOpacity
              style={s.nextCard}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Partidos', {
                screen: 'PartidoDetalle',
                params: { partidoId: proximoPartido.id, rival: proximoPartido.rival },
              })}
            >
              <View style={s.nextCardLeft}>
                <Text style={s.nextCardLabel}>{proximoPartido.tipo?.toUpperCase()}</Text>
                <Text style={s.nextCardTitle}>vs {proximoPartido.rival}</Text>
                <Text style={s.nextCardMeta}>
                  <Ionicons name="location-outline" size={12} color={t.text2} /> {proximoPartido.campo ?? '—'}
                </Text>
              </View>
              <View style={s.nextCardRight}>
                <Text style={s.nextCardDay}>{new Date(proximoPartido.fechaHora).getDate()}</Text>
                <Text style={s.nextCardMonth}>
                  {new Date(proximoPartido.fechaHora).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={t.gold} style={{ marginTop: 4 }} />
              </View>
            </TouchableOpacity>
          ) : (
            <View style={s.emptyCard}>
              <Text style={s.emptyText}>No hay partidos próximos</Text>
            </View>
          )}
        </FadeSlide>

        {/* Próximo Entrenamiento */}
        <FadeSlide delay={160} style={s.section}>
          <View style={s.sectionHeader}>
            <Ionicons name="fitness-outline" size={16} color={t.gold} />
            <Text style={s.sectionTitle}>PRÓXIMO ENTRENAMIENTO</Text>
          </View>
          {proximoEntrenamiento ? (
            <TouchableOpacity
              style={[s.nextCard, { borderColor: t.blue + '55' }]}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Entrenamientos', {
                screen: 'EntrenamientoDetalle',
                params: { entrenamientoId: proximoEntrenamiento.id },
              })}
            >
              <View style={s.nextCardLeft}>
                <Text style={[s.nextCardLabel, { color: t.blue }]}>ENTRENAMIENTO</Text>
                <Text style={s.nextCardTitle}>
                  {proximoEntrenamiento.tipo
                    ? proximoEntrenamiento.tipo.charAt(0).toUpperCase() + proximoEntrenamiento.tipo.slice(1).replace(/_/g, ' ')
                    : 'Entrenamiento'}
                </Text>
                <Text style={s.nextCardMeta}>
                  <Ionicons name="time-outline" size={12} color={t.text2} /> {proximoEntrenamiento.duracionMin} min
                  {proximoEntrenamiento.intensidad ? `  ·  ${proximoEntrenamiento.intensidad}` : ''}
                </Text>
              </View>
              <View style={s.nextCardRight}>
                <Text style={s.nextCardDay}>{new Date(proximoEntrenamiento.fechaHora).getDate()}</Text>
                <Text style={s.nextCardMonth}>
                  {new Date(proximoEntrenamiento.fechaHora).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={t.blue} style={{ marginTop: 4 }} />
              </View>
            </TouchableOpacity>
          ) : (
            <View style={s.emptyCard}>
              <Text style={s.emptyText}>No hay entrenamientos próximos</Text>
            </View>
          )}
        </FadeSlide>

        {/* Plantilla Stats */}
        <FadeSlide delay={240} style={s.section}>
          <View style={s.sectionHeader}>
            <Ionicons name="people-outline" size={16} color={t.gold} />
            <Text style={s.sectionTitle}>PLANTILLA</Text>
          </View>
          <View style={s.statsRow}>
            <TouchableOpacity style={s.statBox} onPress={() => navigation.navigate('Plantilla')}>
              <Text style={s.statNumber}>{jugadores?.length ?? '—'}</Text>
              <Text style={s.statLabel}>Total</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.statBox, { borderColor: t.green + '44' }]} onPress={() => navigation.navigate('Plantilla')}>
              <Text style={[s.statNumber, { color: t.green }]}>{activos}</Text>
              <Text style={s.statLabel}>Activos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.statBox, { borderColor: t.red + '44' }]} onPress={() => navigation.navigate('Plantilla')}>
              <Text style={[s.statNumber, { color: t.red }]}>{lesionados}</Text>
              <Text style={s.statLabel}>Lesionados</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.statBox, { borderColor: t.orange + '44' }]} onPress={() => navigation.navigate('Plantilla')}>
              <Text style={[s.statNumber, { color: t.orange }]}>{sancionados}</Text>
              <Text style={s.statLabel}>Sancionados</Text>
            </TouchableOpacity>
          </View>
        </FadeSlide>

        {/* Temporada */}
        <FadeSlide delay={320} style={s.section}>
          <View style={s.sectionHeader}>
            <Ionicons name="trophy-outline" size={16} color={t.gold} />
            <Text style={s.sectionTitle}>TEMPORADA</Text>
          </View>
          <View style={s.statsRow}>
            <View style={[s.statBox, { borderColor: t.green + '44' }]}>
              <Text style={[s.statNumber, { color: t.green }]}>{victorias}</Text>
              <Text style={s.statLabel}>Victorias</Text>
            </View>
            <View style={s.statBox}>
              <Text style={s.statNumber}>{empates}</Text>
              <Text style={s.statLabel}>Empates</Text>
            </View>
            <View style={[s.statBox, { borderColor: t.red + '44' }]}>
              <Text style={[s.statNumber, { color: t.red }]}>{derrotas}</Text>
              <Text style={s.statLabel}>Derrotas</Text>
            </View>
            <View style={[s.statBox, { borderColor: t.gold + '44' }]}>
              <Text style={[s.statNumber, { color: t.gold }]}>{partidos?.length ?? '—'}</Text>
              <Text style={s.statLabel}>Total</Text>
            </View>
          </View>
        </FadeSlide>

        {/* Acciones rápidas */}
        <FadeSlide delay={400} style={s.section}>
          <View style={s.sectionHeader}>
            <Ionicons name="flash-outline" size={16} color={t.gold} />
            <Text style={s.sectionTitle}>ACCIONES RÁPIDAS</Text>
          </View>
          <View style={s.actionsGrid}>
            <ActionBtn icon="people" label="Ver Plantilla" color={t.blue} onPress={() => navigation.navigate('Plantilla')} t={t} s={s} />
            <ActionBtn icon="football" label="Ver Partidos" color={t.gold} onPress={() => navigation.navigate('Partidos')} t={t} s={s} />
            <ActionBtn icon="fitness" label="Entrenamientos" color={t.green} onPress={() => navigation.navigate('Entrenamientos')} t={t} s={s} />
          </View>
        </FadeSlide>

      </ScrollView>
    </SafeAreaView>
  );
}

function ActionBtn({ icon, label, color, onPress, t, s }: { icon: any; label: string; color: string; onPress: () => void; t: Theme; s: any }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.93, useNativeDriver: true, speed: 50 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start()}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      <Animated.View style={[{ transform: [{ scale }] }, s.actionBtn, { borderColor: color + '44' }]}>
        <View style={[s.actionIcon, { backgroundColor: color + '22' }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        <Text style={s.actionLabel}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    scroll: { flex: 1 },
    header: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8,
    },
    greeting: { fontSize: 22, fontWeight: '700', color: t.text },
    subGreeting: { fontSize: 13, color: t.text2, marginTop: 2 },
    logoutBtn: { padding: 8 },
    section: { marginTop: 20, paddingHorizontal: 20 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
    sectionTitle: { fontSize: 11, fontWeight: '700', color: t.text2, letterSpacing: 1.2 },
    nextCard: {
      backgroundColor: t.card, borderRadius: 14, padding: 16,
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderColor: t.gold + '44',
    },
    nextCardLeft: { flex: 1 },
    nextCardLabel: { fontSize: 10, fontWeight: '700', color: t.gold, letterSpacing: 1, marginBottom: 4 },
    nextCardTitle: { fontSize: 17, fontWeight: '700', color: t.text, marginBottom: 4 },
    nextCardMeta: { fontSize: 12, color: t.text2 },
    nextCardRight: { alignItems: 'center', marginLeft: 16 },
    nextCardDay: { fontSize: 28, fontWeight: '800', color: t.gold, lineHeight: 30 },
    nextCardMonth: { fontSize: 11, color: t.text2, fontWeight: '600' },
    emptyCard: { backgroundColor: t.card, borderRadius: 14, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: t.border },
    emptyText: { color: t.text2, fontSize: 13 },
    statsRow: { flexDirection: 'row', gap: 8 },
    statBox: {
      flex: 1, backgroundColor: t.card, borderRadius: 12, padding: 12,
      alignItems: 'center', borderWidth: 1, borderColor: t.border,
    },
    statNumber: { fontSize: 22, fontWeight: '800', color: t.text },
    statLabel: { fontSize: 10, color: t.text2, marginTop: 2, fontWeight: '600' },
    actionsGrid: { flexDirection: 'row', gap: 8 },
    actionBtn: {
      backgroundColor: t.card, borderRadius: 12, padding: 14,
      alignItems: 'center', borderWidth: 1,
    },
    actionIcon: { borderRadius: 20, padding: 8, marginBottom: 6 },
    actionLabel: { fontSize: 11, fontWeight: '600', color: t.text, textAlign: 'center' },
  });
}
