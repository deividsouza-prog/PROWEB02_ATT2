import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

// Evita que um título como "<script>" vire HTML dentro do e-mail.
function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private client?: Resend;

  // Cliente criado sob demanda; sem a chave, devolve null (apenas avisa).
  private get resend(): Resend | null {
    const chave = process.env.RESEND_API_KEY;
    if (!chave) return null;
    if (!this.client) this.client = new Resend(chave);
    return this.client;
  }

  async tarefaCriada(para: string, titulo: string): Promise<void> {
    const resend = this.resend;
    if (!resend) {
      this.logger.warn('RESEND_API_KEY ausente: e-mail não enviado.');
      return;
    }

    const { error } = await resend.emails.send({
      // Sem domínio próprio, o Resend só envia de onboarding@resend.dev
      // para o e-mail da sua conta (suficiente para a demonstração).
      from: process.env.MAIL_FROM || 'Tarefas <onboarding@resend.dev>',
      to: para,
      subject: 'Nova tarefa criada',
      html: `<p>Sua tarefa <b>${escapar(titulo)}</b> foi criada.</p>`,
    });
    // O SDK do Resend não lança exceção: devolve { error }. Convertemos para
    // exceção para o .catch() de quem chamou registrar a falha.
    if (error) throw new Error(error.message);
  }
}
