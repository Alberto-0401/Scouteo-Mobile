import client from './client';

export interface LoginResponse {
  token: string;
  rol: string;
  nombre: string;
  apellidos: string;
  clubId: number;
  equipoId: number | null;
  usuarioId: number;
  jugadorId: number | null;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const response = await client.post<LoginResponse>('/auth/login', { email, password });
  return response.data;
}
