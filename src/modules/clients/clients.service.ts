// src/modules/clients/clients.service.ts
import { prisma } from "@/config/prisma.js";
import type { Prisma } from "@/generated/prisma/client.js";
import { AppError } from "@/shared/errors/AppError.js";
import type { ClientQuery, CreateClientBody, UpdateClientBody } from "./clients.schemas.js";

function removeUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as T;
}

export class ClientsService {
  async listClients(advisorId: number, query: ClientQuery) {
    const {
      stageId,
      relationshipType,
      priority,
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = query;

    const where: Record<string, unknown> = {
      advisorId,
      archivedAt: null,
    };

    if (stageId) where.stageId = stageId;
    if (relationshipType) where.relationshipType = relationshipType;
    if (priority) where.priority = priority;

    const [data, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.client.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getClient(advisorId: number, id: number) {
    const client = await prisma.client.findFirst({
      where: { id, advisorId, archivedAt: null },
    });

    if (!client) {
      throw AppError.notFound("Client");
    }

    return client;
  }

  async createClient(advisorId: number, data: CreateClientBody) {
    // Verificar se a stage existe
    const stage = await prisma.kanbanStage.findUnique({
      where: { id: data.stageId },
    });

    if (!stage) {
      throw AppError.badRequest("Stage inválida");
    }

    return prisma.client.create({
      data: removeUndefined({
        ...data,
        advisorId,
      }) as Prisma.ClientUncheckedCreateInput,
    });
  }

  async updateClient(advisorId: number, id: number, data: UpdateClientBody) {
    // Verificar se o cliente existe e pertence ao advisor
    await this.getClient(advisorId, id);

    // Se stageId está sendo alterado, verificar se a nova stage existe
    if (data.stageId) {
      const stage = await prisma.kanbanStage.findUnique({
        where: { id: data.stageId },
      });

      if (!stage) {
        throw AppError.badRequest("Stage inválida");
      }
    }

    return prisma.client.update({
      where: { id },
      data: removeUndefined(data) as Prisma.ClientUncheckedUpdateInput,
    });
  }

  async archiveClient(advisorId: number, id: number) {
    await this.getClient(advisorId, id);

    return prisma.client.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }
}

export const clientsService = new ClientsService();
