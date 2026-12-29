import { prisma } from "@/config/prisma.js";
import type { Prisma } from "@/generated/prisma/client.js";
import { AppError } from "@/shared/errors/AppError.js";
import type { ClientQuery, CreateClientBody, UpdateClientBody } from "./clients.schemas.js";

function removeUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as T;
}

type ClientWithPersonalData = Prisma.ClientGetPayload<{
  include: { personalData: true };
}>;

/**
 * Achata os dados pessoais de volta no nível superior do cliente,
 * preservando o contrato atual da API (name, email, phone no topo).
 */
function flattenClient(client: ClientWithPersonalData) {
  const { personalData, ...rest } = client;
  return {
    ...rest,
    name: personalData?.name ?? null,
    email: personalData?.email ?? null,
    phone: personalData?.phone ?? null,
  };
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
        include: { personalData: true },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.client.count({ where }),
    ]);

    return {
      data: data.map(flattenClient),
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
      include: { personalData: true },
    });

    if (!client) {
      throw AppError.notFound("Client");
    }

    return flattenClient(client);
  }

  async createClient(advisorId: number, data: CreateClientBody) {
    // Verificar se a stage existe
    const stage = await prisma.kanbanStage.findUnique({
      where: { id: data.stageId },
    });

    if (!stage) {
      throw AppError.badRequest("Stage inválida");
    }

    const client = (await prisma.client.create({
      data: removeUndefined({
        advisorId,
        stageId: data.stageId,
        relationshipType: data.relationshipType ?? "lead",
        preferredContactChannel: data.preferredContactChannel,
        leadSource: data.leadSource,
        leadSourceDetail: data.leadSourceDetail,
        capturePotential: data.capturePotential,
        priority: data.priority ?? "Normal",
        primaryGoalSummary: data.primaryGoalSummary,
        notes: data.notes,
        conversionProbability: data.conversionProbability,
        personalData: {
          create: {
            name: data.name,
            email: data.email ?? null,
            phone: data.phone ?? null,
          },
        },
      }) as unknown as Prisma.ClientCreateInput,
      include: { personalData: true },
    })) as ClientWithPersonalData;

    return flattenClient(client);
  }

  async updateClient(advisorId: number, id: number, data: UpdateClientBody) {
    // Verificar se o cliente existe, pertence ao advisor e não está arquivado
    const existing = await prisma.client.findFirst({
      where: { id, advisorId, archivedAt: null },
      include: { personalData: true },
    });

    if (!existing) {
      throw AppError.notFound("Client");
    }

    // Se stageId está sendo alterado, verificar se a nova stage existe
    if (data.stageId) {
      const stage = await prisma.kanbanStage.findUnique({
        where: { id: data.stageId },
      });

      if (!stage) {
        throw AppError.badRequest("Stage inválida");
      }
    }

    const hasPersonalData =
      data.name !== undefined || data.email !== undefined || data.phone !== undefined;

    const [client] = (await prisma.$transaction([
      prisma.client.update({
        where: { id },
        data: removeUndefined({
          stageId: data.stageId,
          relationshipType: data.relationshipType,
          preferredContactChannel: data.preferredContactChannel,
          leadSource: data.leadSource,
          leadSourceDetail: data.leadSourceDetail,
          capturePotential: data.capturePotential,
          priority: data.priority,
          primaryGoalSummary: data.primaryGoalSummary,
          notes: data.notes,
          conversionProbability: data.conversionProbability,
          lastContactAt:
            data.lastContactAt !== undefined
              ? data.lastContactAt
                ? new Date(data.lastContactAt)
                : null
              : undefined,
          ...(hasPersonalData
            ? {
                personalData: {
                  upsert: {
                    where: { clientId: id },
                    create: {
                      name: data.name ?? existing.personalData?.name ?? "",
                      email: data.email ?? null,
                      phone: data.phone ?? null,
                    },
                    update: {
                      name: data.name,
                      email: data.email,
                      phone: data.phone,
                    },
                  },
                },
              }
            : {}),
        }) as unknown as Prisma.ClientUpdateInput,
        include: { personalData: true },
      }),
    ])) as unknown as [ClientWithPersonalData];

    return flattenClient(client);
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
