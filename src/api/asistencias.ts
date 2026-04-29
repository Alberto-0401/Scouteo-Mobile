import client from './client';

export interface Entrenamiento {
  id: number;
  equipoId: number;
  equipoNombre: string | null;
  fechaHora: string;
  duracionMin: number;
  tipo: string | null;
  intensidad: string | null;
  objetivos: string | null;
  observaciones: string | null;
  createdAt: string | null;
}

export interface AsistenciaEntrenamiento {
  id: number;
  entrenamientoId: number;
  jugadorId: number;
  jugadorNombre: string;
  jugadorApellidos: string;
  dorsal: number | null;
  estado: 'asistio' | 'falta_justificada' | 'falta_injustificada';
  motivo: string | null;
}

export interface AsistenciaRequest {
  entrenamientoId: number;
  jugadorId: number;
  estado: 'asistio' | 'falta_justificada' | 'falta_injustificada';
  motivo?: string;
}

export async function getEntrenamientos(equipoId?: number): Promise<Entrenamiento[]> {
  const response = await client.get<Entrenamiento[]>('/entrenamientos', {
    params: equipoId ? { equipoId } : undefined,
  });
  return response.data;
}

export async function getAsistenciasByEntrenamiento(entrenamientoId: number): Promise<AsistenciaEntrenamiento[]> {
  const response = await client.get<AsistenciaEntrenamiento[]>(`/asistencias/entrenamiento/${entrenamientoId}`);
  return response.data;
}

export async function registrarAsistencia(data: AsistenciaRequest): Promise<AsistenciaEntrenamiento> {
  const response = await client.post<AsistenciaEntrenamiento>('/asistencias', data);
  return response.data;
}

export async function actualizarAsistencia(id: number, data: Partial<AsistenciaRequest>): Promise<AsistenciaEntrenamiento> {
  const response = await client.put<AsistenciaEntrenamiento>(`/asistencias/${id}`, data);
  return response.data;
}

export interface EntrenamientoCreateRequest {
  equipoId: number;
  fechaHora: string;
  duracionMin?: number;
  tipo?: string;
  intensidad?: string;
  objetivos?: string;
  observaciones?: string;
}

export async function createEntrenamiento(data: EntrenamientoCreateRequest): Promise<Entrenamiento> {
  const response = await client.post<Entrenamiento>('/entrenamientos', data);
  return response.data;
}
