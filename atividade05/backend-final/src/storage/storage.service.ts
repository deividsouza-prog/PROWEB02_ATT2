import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { extname } from 'path';

@Injectable()
export class StorageService {
  private client?: SupabaseClient;

  private get bucket() {
    return process.env.SUPABASE_BUCKET || 'anexos';
  }

  // Cliente criado sob demanda: a API sobe mesmo sem o .env do Supabase;
  // só falha (500 com mensagem clara) quando alguém tenta enviar um arquivo.
  private get supabase(): SupabaseClient {
    if (!this.client) {
      const url = process.env.SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_KEY;
      if (!url || !key) {
        throw new InternalServerErrorException(
          'Supabase não configurado: defina SUPABASE_URL e SUPABASE_SERVICE_KEY no .env',
        );
      }
      this.client = createClient(url, key); // service_role: só no backend!
    }
    return this.client;
  }

  // Envia o arquivo (em memória, file.buffer) ao bucket e devolve a URL pública.
  async enviar(arquivo: Express.Multer.File): Promise<string> {
    // Nome seguro: NUNCA confiamos no nome original (colisão, acentos, "../").
    // Só aproveitamos a extensão, em minúsculas.
    const ext = extname(arquivo.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    const caminho = `tarefas/${randomUUID()}${ext}`;

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(caminho, arquivo.buffer, { contentType: arquivo.mimetype });
    if (error) throw new InternalServerErrorException(error.message);

    const { data } = this.supabase.storage.from(this.bucket).getPublicUrl(caminho);
    return data.publicUrl;
  }
}
