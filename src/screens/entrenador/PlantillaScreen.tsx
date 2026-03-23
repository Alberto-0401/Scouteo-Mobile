import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Animated,
} from 'react-native';
import { Searchbar, Chip } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getJugadoresByEquipo } from '../../api/jugadores';
import type { Jugador } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import type { PlantillaStackParamList } from '../../navigation/EntrenadorNavigator';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const TEXT = '#FFFFFF';
const TEXT2 = '#8899AA';
const GREEN = '#2ECC71';
const RED = '#E74C3C';
const ORANGE = '#F39C12';
const BLUE = '#3498DB';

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

function estadoColor(estado: string) {
  switch (estado) {
    case 'activo': return GREEN;
    case 'lesionado': return RED;
    case 'sancionado': return ORANGE;
    case 'baja': return TEXT2;
    default: return TEXT2;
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
  const color = estadoColor(jugador.estado);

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
        <Ionicons name="chevron-forward" size={16} color={TEXT2} />
      </TouchableOpacity>
    </FadeSlideLeft>
  );
}

export default function PlantillaScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NavProp>();
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const equipoId = user?.equipoId ?? 0;

  const { data: jugadores, isLoading, refetch } = useQuery({
    queryKey: ['jugadores', equipoId],
    queryFn: () => getJugadoresByEquipo(equipoId),
    enabled: !!equipoId,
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
          inputStyle={{ color: TEXT, fontSize: 14 }}
          iconColor={TEXT2}
          placeholderTextColor={TEXT2}
          theme={{ colors: { onSurface: TEXT } }}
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
            <Ionicons name="people-outline" size={40} color={TEXT2} />
            <Text style={s.emptyText}>No hay jugadores</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: NAVY },
  searchbar: {
    margin: 16, marginBottom: 8,
    backgroundColor: '#1A2D42',
    borderRadius: 12,
    elevation: 0,
  },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8, flexWrap: 'wrap' },
  chip: { backgroundColor: '#1A2D42', borderColor: '#243550', borderWidth: 1 },
  chipActive: { backgroundColor: GOLD + '22', borderColor: GOLD },
  chipText: { color: TEXT2, fontSize: 12 },
  chipTextActive: { color: GOLD },
  count: { color: TEXT2, fontSize: 12, paddingHorizontal: 16, paddingBottom: 8 },
  playerCard: {
    backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#243550',
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, marginRight: 12,
  },
  avatarText: { fontSize: 15, fontWeight: '700' },
  playerInfo: { flex: 1 },
  playerName: { fontSize: 15, fontWeight: '700', color: TEXT, marginBottom: 4 },
  playerMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  playerPos: { fontSize: 11, color: TEXT2, fontWeight: '700', backgroundColor: '#243550', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  estadoBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  estadoText: { fontSize: 11, fontWeight: '600' },
  dorsalBox: { marginRight: 8, alignItems: 'center' },
  dorsalNum: { fontSize: 18, fontWeight: '800', color: GOLD, width: 30, textAlign: 'center' },
  empty: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { color: TEXT2, fontSize: 14 },
});
