import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateTarefaDto } from './dto/create-tarefa.dto';
import { UpdateTarefaDto } from './dto/update-tarefa.dto';
import { TarefasService } from './tarefas.service';

// Tamanho máximo de um anexo (validado pelo ParseFilePipe -> 400).
const MAX_ANEXO = 5 * 1024 * 1024; // 5 MB

@UseGuards(JwtAuthGuard) // exige token válido (cookie) em TODAS as rotas
@Controller('tarefas')
export class TarefasController {
  constructor(private readonly tarefasService: TarefasService) {}

  // GET /api/tarefas             -> todas as tarefas
  // GET /api/tarefas?projetoId=1 -> só as tarefas do projeto 1
  @Get()
  findAll(@Query('projetoId') projetoId?: string) {
    if (projetoId === undefined || projetoId === '') {
      return this.tarefasService.findAll();
    }
    const id = Number(projetoId);
    if (!Number.isInteger(id)) {
      throw new BadRequestException('O projetoId deve ser um número inteiro.');
    }
    return this.tarefasService.findAll(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.tarefasService.findOne(id);
  }

  // O e-mail do usuário vem do token JWT (req.user, preenchido pela JwtStrategy)
  // e é repassado ao service, que dispara o e-mail "Nova tarefa criada".
  @Post()
  create(@Body() dto: CreateTarefaDto, @Req() req: Request) {
    const user = req.user as { userId: number; email: string } | undefined;
    return this.tarefasService.create(dto, user?.email);
  }

  // POST /api/tarefas/:id/anexo  (multipart/form-data, campo "arquivo")
  // Sem `storage` no interceptor o Multer guarda o arquivo em MEMÓRIA
  // (arquivo.buffer), que é o que mandamos ao bucket do Supabase.
  // O limite do interceptor (10 MB) é só uma trava de segurança de memória;
  // a regra de negócio (5 MB e tipos permitidos) é do ParseFilePipe -> 400.
  @Post(':id/anexo')
  @UseInterceptors(FileInterceptor('arquivo', { limits: { fileSize: 10 * 1024 * 1024 } }))
  anexar(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_ANEXO }),
          new FileTypeValidator({ fileType: /^(image\/(png|jpe?g|webp|gif)|application\/pdf)$/ }),
        ],
      }),
    )
    arquivo: Express.Multer.File,
  ) {
    return this.tarefasService.anexar(id, arquivo);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTarefaDto) {
    return this.tarefasService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.tarefasService.remove(id);
  }
}
