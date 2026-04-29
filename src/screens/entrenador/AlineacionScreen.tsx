import React, { useState } from 'react';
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
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getAlineacionesByPartido,
  createAlineacion,
  updateAlineacion,
  Alineacion,
} from '../../api/alineaciones';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { Partido } from '../../api/partidos';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#8899AA';
const SUCCESS = '#2ECC71';
const ERROR = '#E74C3C';

interface Props {
  partido: Partido;
  onClose: () => void;
}

interface StatsForm {
  minutoEntrada: string;
  minutoSalida: string;
  goles: string;
  asistencias: string;
  tarjetasAmarillas: string;
  tarjetasRojas: string;
  paradas: string;
  golesEncajados: string;
  porteriaCero: boolean;
  valoracion: string;
  notaEntrenador: string;
}

const defaultForm = (): StatsForm => ({
  minutoEntrada: '0',
  minutoSalida: '90',
  goles: '0',
  asistencias: '0',
  tarjetasAmarillas: '0',
  tarjetasRojas: '0',
  paradas: '0',
  golesEncajados: '0',
  porteriaCero: false,
  valoracion: '',
  notaEntrenador: '',
});

export default function AlineacionScreen({ partido, onClose }: Props) {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingAlineacion, setEditingAlineacion] = useState<Alineacion | null>(null);
  const [selectedJugadorId, setSelectedJugadorId] = useState<number | null>(null);
  const [form, setForm] = useState<StatsForm>(defaultForm());

  const { data: alineaciones, isLoading: loadingAlineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
  });

  const { data: jugadores } = useQuery({
    queryKey: ['jugadores', partido.equipoId],
    queryFn: () => getJugadoresByEquipo(partido.equipoId),
  });

  const createMutation = useMutation({
    mutationFn: createAlineacion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alineaciones', partido.id] });
      setShowModal(false);
    },
    onError: () => Alert.alert('Error', 'No se pudo guardar la alineación.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof updateAlineacion>[1] }) =>
      updateAlineacion(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alineaciones', partido.id] });
      setShowModal(false);
    },
    onError: () => Alert.alert('Error', 'No se pudo actualizar la alineación.'),
  });

  function openEdit(alineacion: Alineacion) {
    setEditingAlineacion(alineacion);
    setForm({
      minutoEntrada: String(alineacion.minutoEntrada),
      minutoSalida: String(alineacion.minutoSalida),
      goles: String(alineacion.goles),
      asistencias: String(alineacion.asistencias),
      tarjetasAmarillas: String(alineacion.tarjetasAmarillas),
      tarjetasRojas: String(alineacion.tarjetasRojas),
      paradas: String(alineacion.paradas),
      golesEncajados: String(alineacion.golesEncajados),
      porteriaCero: alineacion.porteriaCero,
      valoracion: alineacion.valoracion !== null ? String(alineacion.valoracion) : '',
      notaEntrenador: alineacion.notaEntrenador ?? '',
    });
    setShowModal(true);
  }

  function openCreate() {
    setEditingAlineacion(null);
    setSelectedJugadorId(null);
    setForm(defaultForm());
    setShowModal(true);
  }

  function handleSave() {
    const val = form.valoracion !== '' ? parseFloat(form.valoracion) : undefined;
    if (val !== undefined && (val < 0 || val > 10)) {
      Alert.alert('Error', 'La valoración debe estar entre 0 y 10.');
      return;
    }
    const data = {
      minutoEntrada: parseInt(form.minutoEntrada, 10) || 0,
      minutoSalida: parseInt(form.minutoSalida, 10) || 90,
      goles: parseInt(form.goles, 10) || 0,
      asistencias: parseInt(form.asistencias, 10) || 0,
      tarjetasAmarillas: parseInt(form.tarjetasAmarillas, 10) || 0,
      tarjetasRojas: parseInt(form.tarjetasRojas, 10) || 0,
      paradas: parseInt(form.paradas, 10) || 0,
      golesEncajados: parseInt(form.golesEncajados, 10) || 0,
      porteriaCero: form.porteriaCero,
      valoracion: val,
      notaEntrenador: form.notaEntrenador.trim() || undefined,
    };

    if (editingAlineacion) {
      updateMutation.mutate({ id: editingAlineacion.id, data });
    } else {
      if (!selectedJugadorId) {
        Alert.alert('Error', 'Selecciona un jugador.');
        return;
      }
      createMutation.mutate({ partidoId: partido.id, jugadorId: selectedJugadorId, ...data });
    }
  }

  const alineacionIds = new Set((alineaciones ?? []).map((a) => a.jugadorId));
  const jugadoresDisponibles = (jugadores ?? []).filter((j) => !alineacionIds.has(j.id));

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={TEXT_PRIMARY} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Alineación</Text>
          <Text style={styles.headerSub}>vs {partido.rival}</Text>
        </View>
        <TouchableOpacity onPress={openCreate} style={styles.addBtn}>
          <Ionicons name="add" size={22} color={NAVY} />
        </TouchableOpacity>
      </View>

      {loadingAlineaciones ? (
        <ActivityIndicator color={GOLD} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={alineaciones}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={40} color={TEXT_SECONDARY} />
              <Text style={styles.emptyText}>Sin jugadores alineados</Text>
              <Text style={styles.emptyHint}>Pulsa + para añadir jugadores</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.jugadorCard} onPress={() => openEdit(item)}>
              <View style={styles.dorsalBox}>
                <Text style={styles.dorsalText}>{item.dorsal}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.jugadorName}>{item.jugadorNombre} {item.jugadorApellidos}</Text>
                <Text style={styles.minutos}>{item.minutoEntrada}' - {item.minutoSalida}' ({item.minutosJugados} min)</Text>
              </View>
              <View style={styles.statsRow}>
                {item.goles > 0 && <StatBubble icon="football" value={item.goles} color={SUCCESS} />}
                {item.asistencias > 0 && <StatBubble icon="hand-left" value={item.asistencias} color="#3498DB" />}
                {item.tarjetasAmarillas > 0 && <StatBubble icon="square" value={item.tarjetasAmarillas} color="#F39C12" />}
                {item.tarjetasRojas > 0 && <StatBubble icon="square" value={item.tarjetasRojas} color={ERROR} />}
                {item.valoracion !== null && (
                  <View style={styles.valoracionBadge}>
                    <Text style={styles.valoracionText}>{Number(item.valoracion).toFixed(1)}</Text>
                  </View>
                )}
              </View>
              <Ionicons name="chevron-forward" size={16} color={TEXT_SECONDARY} />
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingAlineacion ? 'Editar Stats' : 'Añadir Jugador'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={TEXT_SECONDARY} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {!editingAlineacion && (
                <>
                  <Text style={styles.fieldLabel}>Jugador</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                    {jugadoresDisponibles.map((j) => (
                      <TouchableOpacity
                        key={j.id}
                        style={[styles.jugadorChip, selectedJugadorId === j.id && styles.jugadorChipSelected]}
                        onPress={() => setSelectedJugadorId(j.id)}
                      >
                        <Text style={[styles.jugadorChipText, selectedJugadorId === j.id && { color: GOLD }]}>
                          {j.dorsal} · {j.nombre} {j.apellidos}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <View style={styles.formRow}>
                <View style={styles.formField}>
                  <Text style={styles.fieldLabel}>Min. Entrada</Text>
                  <TextInput style={styles.textInput} value={form.minutoEntrada}
                    onChangeText={(v) => setForm({ ...form, minutoEntrada: v })}
                    keyboardType="numeric" placeholderTextColor={TEXT_SECONDARY} />
                </View>
                <View style={styles.formField}>
                  <Text style={styles.fieldLabel}>Min. Salida</Text>
                  <TextInput style={styles.textInput} value={form.minutoSalida}
                    onChangeText={(v) => setForm({ ...form, minutoSalida: v })}
                    keyboardType="numeric" placeholderTextColor={TEXT_SECONDARY} />
                </View>
              </View>

              <View style={styles.formRow}>
                <NumericField label="Goles" value={form.goles} onChange={(v) => setForm({ ...form, goles: v })} />
                <NumericField label="Asist." value={form.asistencias} onChange={(v) => setForm({ ...form, asistencias: v })} />
                <NumericField label="Amarillas" value={form.tarjetasAmarillas} onChange={(v) => setForm({ ...form, tarjetasAmarillas: v })} />
                <NumericField label="Rojas" value={form.tarjetasRojas} onChange={(v) => setForm({ ...form, tarjetasRojas: v })} />
              </View>
              <View style={styles.formRow}>
                <NumericField label="Paradas" value={form.paradas} onChange={(v) => setForm({ ...form, paradas: v })} />
                <NumericField label="G. Encaj." value={form.golesEncajados} onChange={(v) => setForm({ ...form, golesEncajados: v })} />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.fieldLabel}>Portería a cero</Text>
                <Switch
                  value={form.porteriaCero}
                  onValueChange={(v) => setForm({ ...form, porteriaCero: v })}
                  thumbColor={form.porteriaCero ? GOLD : TEXT_SECONDARY}
                  trackColor={{ false: '#243550', true: GOLD + '55' }}
                />
              </View>

              <Text style={styles.fieldLabel}>Valoración (0–10)</Text>
              <TextInput
                style={styles.textInput}
                value={form.valoracion}
                onChangeText={(v) => setForm({ ...form, valoracion: v })}
                keyboardType="decimal-pad"
                placeholder="Ej: 7.5"
                placeholderTextColor={TEXT_SECONDARY}
              />

              <Text style={styles.fieldLabel}>Nota del entrenador</Text>
              <TextInput
                style={[styles.textInput, { height: 72, textAlignVertical: 'top' }]}
                value={form.notaEntrenador}
                onChangeText={(v) => setForm({ ...form, notaEntrenador: v })}
                placeholder="Observaciones..."
                placeholderTextColor={TEXT_SECONDARY}
                multiline
              />
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleSave}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {(createMutation.isPending || updateMutation.isPending) ? (
                  <ActivityIndicator color={NAVY} size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function NumericField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1, marginHorizontal: 4 }}>
      <Text style={{ fontSize: 10, fontWeight: '700', color: TEXT_SECONDARY, textTransform: 'uppercase', marginBottom: 4 }}>{label}</Text>
      <TextInput
        style={[styles.textInput, { textAlign: 'center', paddingHorizontal: 6 }]}
        value={value}
        onChangeText={onChange}
        keyboardType="numeric"
        placeholderTextColor={TEXT_SECONDARY}
      />
    </View>
  );
}

function StatBubble({ icon, value, color }: { icon: keyof typeof Ionicons.glyphMap; value: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, gap: 2 }}>
      <Ionicons name={icon} size={11} color={color} />
      <Text style={{ fontSize: 11, color, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NAVY },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: SIDEBAR,
    borderBottomWidth: 1,
    borderBottomColor: '#243550',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: TEXT_PRIMARY },
  headerSub: { fontSize: 12, color: TEXT_SECONDARY },
  addBtn: {
    backgroundColor: GOLD,
    borderRadius: 22,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jugadorCard: {
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#243550',
  },
  dorsalBox: {
    backgroundColor: NAVY,
    borderRadius: 8,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: GOLD + '44',
  },
  dorsalText: { fontSize: 15, fontWeight: '800', color: GOLD },
  jugadorName: { fontSize: 14, fontWeight: '700', color: TEXT_PRIMARY },
  minutos: { fontSize: 11, color: TEXT_SECONDARY, marginTop: 2 },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  valoracionBadge: {
    backgroundColor: GOLD + '22',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
  },
  valoracionText: { fontSize: 12, color: GOLD, fontWeight: '800' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { color: TEXT_SECONDARY, fontSize: 15, fontWeight: '600' },
  emptyHint: { color: TEXT_SECONDARY + '88', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  modalContainer: {
    backgroundColor: SIDEBAR,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#243550',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: TEXT_PRIMARY },
  modalBody: { padding: 16 },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: TEXT_SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 12,
  },
  textInput: {
    backgroundColor: NAVY,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#243550',
    color: TEXT_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  formRow: { flexDirection: 'row', marginHorizontal: -4 },
  formField: { flex: 1, marginHorizontal: 4 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  jugadorChip: {
    backgroundColor: CARD,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#243550',
  },
  jugadorChipSelected: { borderColor: GOLD + '88', backgroundColor: GOLD + '22' },
  jugadorChipText: { color: TEXT_SECONDARY, fontSize: 13, fontWeight: '600' },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#243550',
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: '#243550',
  },
  cancelBtnText: { color: TEXT_SECONDARY, fontWeight: '600', fontSize: 14 },
  confirmBtn: {
    flex: 2,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: GOLD,
  },
  confirmBtnText: { color: NAVY, fontWeight: '800', fontSize: 14 },
});
