import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEventosByPartido, createEvento, deleteEvento, EventoPartido } from '../../api/eventos';
import { getAlineacionesByPartido } from '../../api/alineaciones';
import { Partido } from '../../api/partidos';
import { useTheme, type Theme } from '../../theme';

interface Props {
  partido: Partido;
  onClose: () => void;
}

export default function EventosPartidoScreen({ partido, onClose }: Props) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [minuto, setMinuto] = useState('');
  const [tipoSeleccionado, setTipoSeleccionado] = useState('gol');
  const [jugadorId, setJugadorId] = useState<number | null>(null);
  const [jugador2Id, setJugador2Id] = useState<number | null>(null);
  const [descripcion, setDescripcion] = useState('');

  const TIPOS_EVENTO = [
    { value: 'gol',            label: 'Gol',        icon: 'football' as const,        color: t.green  },
    { value: 'tarjeta_amarilla', label: 'T. Amarilla', icon: 'square' as const,        color: t.orange },
    { value: 'tarjeta_roja',   label: 'T. Roja',    icon: 'square' as const,          color: t.red    },
    { value: 'cambio',         label: 'Cambio',     icon: 'swap-horizontal' as const, color: t.blue   },
    { value: 'falta',          label: 'Falta',      icon: 'alert-circle' as const,    color: t.purple },
    { value: 'penalti',        label: 'Penalti',    icon: 'locate' as const,          color: t.orange },
    { value: 'lesion',         label: 'Lesión',     icon: 'medkit' as const,          color: t.red    },
    { value: 'otro',           label: 'Otro',       icon: 'ellipse' as const,         color: t.text2  },
  ];

  function getTipoInfo(tipo: string) {
    return TIPOS_EVENTO.find((x) => x.value === tipo) ?? { label: tipo, icon: 'ellipse' as const, color: t.text2 };
  }

  const { data: eventos, isLoading } = useQuery({
    queryKey: ['eventos', partido.id],
    queryFn: () => getEventosByPartido(partido.id),
  });

  const { data: alineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
  });

  const addMutation = useMutation({
    mutationFn: createEvento,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos', partido.id] });
      setShowAddModal(false);
      resetForm();
    },
    onError: () => Alert.alert('Error', 'No se pudo registrar el evento.'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteEvento,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos', partido.id] }),
    onError: () => Alert.alert('Error', 'No se pudo eliminar el evento.'),
  });

  function resetForm() {
    setMinuto('');
    setTipoSeleccionado('gol');
    setJugadorId(null);
    setJugador2Id(null);
    setDescripcion('');
  }

  function handleAdd() {
    const min = parseInt(minuto, 10);
    if (isNaN(min) || min < 0 || min > 120) {
      Alert.alert('Error', 'Introduce un minuto válido (0-120).');
      return;
    }
    addMutation.mutate({
      partidoId: partido.id,
      minuto: min,
      tipo: tipoSeleccionado,
      jugadorId: jugadorId ?? undefined,
      jugador2Id: jugador2Id ?? undefined,
      descripcion: descripcion.trim() || undefined,
    });
  }

  function confirmDelete(id: number) {
    Alert.alert('Eliminar evento', '¿Seguro que quieres eliminar este evento?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  return (
    <SafeAreaView style={s.safeArea}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={onClose} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={t.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.headerTitle}>Timeline del Partido</Text>
          <Text style={s.headerSub}>vs {partido.rival}</Text>
        </View>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={s.fabBtn}>
          <Ionicons name="add" size={22} color={t.sidebar} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={t.gold} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={eventos}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="list-outline" size={40} color={t.text2} />
              <Text style={s.emptyText}>No hay eventos registrados</Text>
              <Text style={s.emptyHint}>Pulsa + para añadir el primer evento</Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const tipoInfo = getTipoInfo(item.tipo);
            return (
              <View style={s.timelineItem}>
                {/* Línea vertical */}
                <View style={s.timelineLine}>
                  <View style={[s.timelineDot, { backgroundColor: tipoInfo.color }]} />
                  {index < (eventos?.length ?? 0) - 1 && <View style={s.timelineConnector} />}
                </View>
                <View style={s.eventoCard}>
                  <View style={s.eventoHeader}>
                    <View style={[s.eventoIconBox, { backgroundColor: tipoInfo.color + '22' }]}>
                      <Ionicons name={tipoInfo.icon} size={18} color={tipoInfo.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={s.eventoTipo}>{tipoInfo.label}</Text>
                      {item.jugadorNombre && (
                        <Text style={s.eventoJugador}>{item.jugadorNombre.trim()}</Text>
                      )}
                      {item.jugador2Nombre && (
                        <Text style={s.eventoJugador2}>↔ {item.jugador2Nombre.trim()}</Text>
                      )}
                      {item.descripcion && (
                        <Text style={s.eventoDesc}>{item.descripcion}</Text>
                      )}
                    </View>
                    <View style={s.minutoBox}>
                      <Text style={s.minutoText}>{item.minuto}'</Text>
                    </View>
                    <TouchableOpacity onPress={() => confirmDelete(item.id)} style={s.deleteBtn}>
                      <Ionicons name="trash-outline" size={16} color={t.red} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Add Event Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
          <View style={s.modalContainer}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Nuevo Evento</Text>
              <TouchableOpacity onPress={() => { setShowAddModal(false); resetForm(); }}>
                <Ionicons name="close" size={22} color={t.text2} />
              </TouchableOpacity>
            </View>
            <ScrollView style={s.modalBody}>
              {/* Minuto */}
              <Text style={s.fieldLabel}>Minuto</Text>
              <TextInput
                style={s.textInput}
                value={minuto}
                onChangeText={setMinuto}
                keyboardType="numeric"
                placeholder="Ej: 45"
                placeholderTextColor={t.text2}
                maxLength={3}
              />

              {/* Tipo de evento */}
              <Text style={s.fieldLabel}>Tipo de evento</Text>
              <View style={s.tipoGrid}>
                {TIPOS_EVENTO.map((tp) => (
                  <TouchableOpacity
                    key={tp.value}
                    style={[
                      s.tipoChip,
                      tipoSeleccionado === tp.value && { backgroundColor: tp.color + '33', borderColor: tp.color },
                    ]}
                    onPress={() => setTipoSeleccionado(tp.value)}
                  >
                    <Ionicons name={tp.icon} size={14} color={tipoSeleccionado === tp.value ? tp.color : t.text2} />
                    <Text style={[s.tipoChipText, tipoSeleccionado === tp.value && { color: tp.color }]}>
                      {tp.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Jugador */}
              <Text style={s.fieldLabel}>Jugador</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.jugadoresScroll}>
                <TouchableOpacity
                  style={[s.jugadorChip, jugadorId === null && s.jugadorChipSelected]}
                  onPress={() => setJugadorId(null)}
                >
                  <Text style={[s.jugadorChipText, jugadorId === null && { color: t.gold }]}>Ninguno</Text>
                </TouchableOpacity>
                {(alineaciones ?? []).map((a) => (
                  <TouchableOpacity
                    key={a.jugadorId}
                    style={[s.jugadorChip, jugadorId === a.jugadorId && s.jugadorChipSelected]}
                    onPress={() => setJugadorId(a.jugadorId)}
                  >
                    <Text style={[s.jugadorChipText, jugadorId === a.jugadorId && { color: t.gold }]}>
                      {a.dorsal} · {a.jugadorNombre}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Jugador 2 (cambios) */}
              {tipoSeleccionado === 'cambio' && (
                <>
                  <Text style={s.fieldLabel}>Jugador que entra</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.jugadoresScroll}>
                    <TouchableOpacity
                      style={[s.jugadorChip, jugador2Id === null && s.jugadorChipSelected]}
                      onPress={() => setJugador2Id(null)}
                    >
                      <Text style={[s.jugadorChipText, jugador2Id === null && { color: t.gold }]}>Ninguno</Text>
                    </TouchableOpacity>
                    {(alineaciones ?? []).map((a) => (
                      <TouchableOpacity
                        key={a.jugadorId}
                        style={[s.jugadorChip, jugador2Id === a.jugadorId && s.jugadorChipSelected]}
                        onPress={() => setJugador2Id(a.jugadorId)}
                      >
                        <Text style={[s.jugadorChipText, jugador2Id === a.jugadorId && { color: t.gold }]}>
                          {a.dorsal} · {a.jugadorNombre}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* Descripción */}
              <Text style={s.fieldLabel}>Descripción (opcional)</Text>
              <TextInput
                style={[s.textInput, { height: 72, textAlignVertical: 'top' }]}
                value={descripcion}
                onChangeText={setDescripcion}
                placeholder="Notas adicionales..."
                placeholderTextColor={t.text2}
                multiline
              />
            </ScrollView>
            <View style={s.modalFooter}>
              <TouchableOpacity
                style={s.cancelBtn}
                onPress={() => { setShowAddModal(false); resetForm(); }}
              >
                <Text style={s.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.confirmBtn}
                onPress={handleAdd}
                disabled={addMutation.isPending}
              >
                {addMutation.isPending ? (
                  <ActivityIndicator color={t.sidebar} size="small" />
                ) : (
                  <Text style={s.confirmBtnText}>Registrar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: t.sidebar,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 16, fontWeight: '700', color: t.text },
    headerSub: { fontSize: 12, color: t.text2 },
    fabBtn: {
      backgroundColor: t.gold,
      borderRadius: 22,
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timelineItem: { flexDirection: 'row', marginBottom: 4 },
    timelineLine: { width: 32, alignItems: 'center', paddingTop: 4 },
    timelineDot: { width: 14, height: 14, borderRadius: 7, zIndex: 1 },
    timelineConnector: { width: 2, flex: 1, backgroundColor: t.border, marginTop: 2 },
    eventoCard: { flex: 1, marginLeft: 8, marginBottom: 12 },
    eventoHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: t.card,
      borderRadius: 10,
      padding: 12,
      borderWidth: 1,
      borderColor: t.border,
    },
    eventoIconBox: { borderRadius: 8, padding: 8 },
    eventoTipo: { fontSize: 14, fontWeight: '700', color: t.text },
    eventoJugador: { fontSize: 13, color: t.text2, marginTop: 2 },
    eventoJugador2: { fontSize: 12, color: t.blue, marginTop: 1 },
    eventoDesc: { fontSize: 12, color: t.text2, fontStyle: 'italic', marginTop: 2 },
    minutoBox: {
      backgroundColor: t.bg,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      marginLeft: 8,
    },
    minutoText: { fontSize: 14, fontWeight: '800', color: t.gold },
    deleteBtn: { padding: 6, marginLeft: 4 },
    empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
    emptyText: { color: t.text2, fontSize: 15, fontWeight: '600' },
    emptyHint: { color: t.text2 + '88', fontSize: 12 },
    modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
    modalContainer: {
      backgroundColor: t.sidebar,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: '90%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    modalTitle: { fontSize: 17, fontWeight: '700', color: t.text },
    modalBody: { padding: 20 },
    fieldLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: t.text2,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: 8,
      marginTop: 16,
    },
    textInput: {
      backgroundColor: t.bg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      color: t.text,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
    },
    tipoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tipoChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: t.border,
      gap: 5,
    },
    tipoChipText: { fontSize: 12, fontWeight: '600', color: t.text2 },
    jugadoresScroll: { marginBottom: 4 },
    jugadorChip: {
      backgroundColor: t.card,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginRight: 8,
      borderWidth: 1,
      borderColor: t.border,
    },
    jugadorChipSelected: { borderColor: t.gold + '88', backgroundColor: t.gold + '22' },
    jugadorChipText: { color: t.text2, fontSize: 13, fontWeight: '600' },
    modalFooter: {
      flexDirection: 'row',
      padding: 16,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    cancelBtn: {
      flex: 1,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
    },
    cancelBtnText: { color: t.text2, fontWeight: '600', fontSize: 14 },
    confirmBtn: {
      flex: 2,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      backgroundColor: t.gold,
    },
    confirmBtnText: { color: t.sidebar, fontWeight: '800', fontSize: 14 },
  });
}
