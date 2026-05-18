import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Animated,
} from 'react-native';
import { Searchbar, Chip } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getJugadores } from '../../api/jugadores';
import type { Jugador } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import type { PlantillaStackParamList } from '../../navigation/EntrenadorNavigator';
import { useTheme, type Theme } from '../../theme';

type NavProp = NativeStackNavigationProp<PlantillaStackParamList, 'PlantillaList'>;
type Filtro = 'todos' | 'activo' | 'lesionado' | 'sancionado' | 'baja';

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

// ─────────────────────────────────────────────────────────────

const POSICION_LABEL: Record<string, string> = {
  portero: 'POR', defensa_central: 'DFC', lateral_derecho: 'LD', lateral_izquierdo: 'LI',
  mediocentro: 'MC', medio_derecho: 'MD', medio_izquierdo: 'MI', mediapunta: 'MP',
  extremo_derecho: 'ED', extremo_izquierdo: 'EI', delantero_centro: 'DC',
};

function estadoColor(estado: string, t: Theme) {
  switch (estado) {
    case 'activo': return t.green;
    case 'lesionado': return t.red;
    case 'sancionado': return t.orange;
    case 'baja': return t.text2;
    default: return t.text2;
  }
}

function estadoLabel(estado: string) {
  switch (estado) {
    case 'activo': return 'Activo';
    case 'lesionado': return 'Lesionado';
    case 'sancionado': return 'Sancionado';
    case 'baja': return 'Baja';
    default: return estado;
  }
}

function initiales(nombre: string, apellidos: string) {
  return `${nombre?.[0] ?? ''}${apellidos?.[0] ?? ''}`.toUpperCase();
}

function PlayerCard({ jugador, index, onPress }: { jugador: Jugador; index: number; onPress: () => void }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const color = estadoColor(jugador.estado, t);

  return (
    <FadeSlideLeft delay={index * 50}>
      <TouchableOpacity style={s.playerCard} activeOpacity={0.75} onPress={onPress}>
        <View style={[s.avatar, { backgroundColor: color + '22', borderColor: color + '66' }]}>
          <Text style={[s.avatarText, { color }]}>
            {initiales(jugador.nombre, jugador.apellidos)}
          </Text>
        </View>
        <View style={s.playerInfo}>
          <Text style={s.playerName}>{jugador.nombre} {jugador.apellidos}</Text>
          <View style={s.playerMeta}>
            <Text style={s.playerPos}>{POSICION_LABEL[jugador.posicion] ?? jugador.posicion}</Text>
            <View style={[s.estadoBadge, { backgroundColor: color + '22' }]}>
              <Text style={[s.estadoText, { color }]}>{estadoLabel(jugador.estado)}</Text>
            </View>
          </View>
        </View>
        <View style={s.dorsalBox}>
          <Text style={s.dorsalNum}>{jugador.dorsal ?? '—'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={t.text2} />
      </TouchableOpacity>
    </FadeSlideLeft>
  );
}

export default function PlantillaScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NavProp>();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const { data: jugadores, isLoading, refetch } = useQuery({
    queryKey: ['jugadores'],
    queryFn: getJugadores,
  });

  const filtrados = (jugadores ?? []).filter(j => {
    const matchSearch = `${j.nombre} ${j.apellidos}`.toLowerCase().includes(search.toLowerCase());
    const matchFiltro = filtro === 'todos' || j.estado === filtro;
    return matchSearch && matchFiltro;
  });

  const filtros: { key: Filtro; label: string }[] = [
    { key: 'todos', label: 'Todos' },
    { key: 'activo', label: 'Activos' },
    { key: 'lesionado', label: 'Lesionados' },
    { key: 'sancionado', label: 'Sancionados' },
    { key: 'baja', label: 'Baja' },
  ];

  return (
    <View style={s.container}>
      <FadeSlide delay={0}>
        <Searchbar
          placeholder="Buscar jugador..."
          onChangeText={setSearch}
          value={search}
          style={s.searchbar}
          inputStyle={{ color: t.text, fontSize: 14 }}
          iconColor={t.text2}
          placeholderTextColor={t.text2}
          theme={{ colors: { onSurface: t.text } }}
        />
      </FadeSlide>

      <View style={s.chips}>
        {filtros.map(f => (
          <Chip
            key={f.key}
            selected={filtro === f.key}
            onPress={() => setFiltro(f.key)}
            style={[s.chip, filtro === f.key && s.chipActive]}
            textStyle={[s.chipText, filtro === f.key && s.chipTextActive]}
            compact
          >
            {f.label}
          </Chip>
        ))}
      </View>

      <Text style={s.count}>{filtrados.length} jugadores</Text>

      <FlatList
        data={filtrados}
        keyExtractor={j => j.id.toString()}
        renderItem={({ item, index }) => (
          <PlayerCard
            jugador={item}
            index={index}
            onPress={() => navigation.navigate('JugadorDetalle', {
              jugadorId: item.id,
              jugadorNombre: `${item.nombre} ${item.apellidos}`,
            })}
          />
        )}
        contentContainerStyle={{ paddingBottom: 32, paddingHorizontal: 16 }}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="people-outline" size={40} color={t.text2} />
            <Text style={s.emptyText}>No hay jugadores</Text>
          </View>
        }
      />
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    searchbar: {
      margin: 16, marginBottom: 8,
      backgroundColor: t.inputBg,
      borderRadius: 12,
      elevation: 0,
    },
    chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8, flexWrap: 'wrap' },
    chip: { backgroundColor: t.chip, borderColor: t.border, borderWidth: 1 },
    chipActive: { backgroundColor: t.gold + '22', borderColor: t.gold },
    chipText: { color: t.text2, fontSize: 12 },
    chipTextActive: { color: t.gold },
    count: { color: t.text2, fontSize: 12, paddingHorizontal: 16, paddingBottom: 8 },
    playerCard: {
      backgroundColor: t.card, borderRadius: 14, padding: 14, marginBottom: 8,
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderColor: t.border,
    },
    avatar: {
      width: 44, height: 44, borderRadius: 22,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, marginRight: 12,
    },
    avatarText: { fontSize: 15, fontWeight: '700' },
    playerInfo: { flex: 1 },
    playerName: { fontSize: 15, fontWeight: '700', color: t.text, marginBottom: 4 },
    playerMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    playerPos: { fontSize: 11, color: t.text2, fontWeight: '700', backgroundColor: t.metaChip, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    estadoBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    estadoText: { fontSize: 11, fontWeight: '600' },
    dorsalBox: { marginRight: 8, alignItems: 'center' },
    dorsalNum: { fontSize: 18, fontWeight: '800', color: t.gold, width: 30, textAlign: 'center' },
    empty: { alignItems: 'center', marginTop: 60, gap: 12 },
    emptyText: { color: t.text2, fontSize: 14 },
  });
}
