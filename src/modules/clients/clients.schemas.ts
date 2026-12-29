// src/modules/clients/clients.schemas.ts
import { z } from "@/config/openapi.js";

export const relationshipTypeEnum = z.enum(["lead", "prospect", "client", "inactive"]);
export const clientPriorityEnum = z.enum(["Low", "Normal", "High", "Critical"]);

export const clientSchema = z
  .object({
    id: z.number().int().positive().openapi({ example: 1 }),
    advisorId: z.number().int().positive().openapi({ example: 1 }),
    stageId: z.number().int().positive().openapi({ example: 1 }),
    name: z.string().trim().min(1).max(150).openapi({ example: "João Silva" }),
    relationshipType: relationshipTypeEnum.openapi({ example: "lead" }),
    email: z.string().email().max(150).nullable().openapi({ example: "joao@email.com" }),
    phone: z.string().max(30).nullable().openapi({ example: "+55 11 99999-9999" }),
    preferredContactChannel: z.string().max(50).nullable().openapi({ example: "WhatsApp" }),
    leadSource: z.string().max(100).nullable().openapi({ example: "Indicação" }),
    leadSourceDetail: z
      .string()
      .max(255)
      .nullable()
      .openapi({ example: "Indicado por Maria Santos" }),
    capturePotential: z.number().nonnegative().nullable().openapi({ example: 150000.0 }),
    priority: clientPriorityEnum.openapi({ example: "Normal" }),
    primaryGoalSummary: z
      .string()
      .nullable()
      .openapi({ example: "Planejar aposentadoria aos 60 anos" }),
    notes: z
      .string()
      .nullable()
      .openapi({ example: "Cliente prefere contato via WhatsApp pela manhã" }),
    conversionProbability: z.number().min(0).max(100).nullable().openapi({ example: 75.5 }),
    lastContactAt: z
      .string()
      .datetime()
      .nullable()
      .openapi({ example: "2026-11-15T10:30:00.000Z" }),
    createdAt: z.string().datetime().openapi({ example: "2026-11-09T20:58:44.000Z" }),
    updatedAt: z.string().datetime().openapi({ example: "2026-11-15T10:30:00.000Z" }),
    archivedAt: z.string().datetime().nullable().openapi({ example: null }),
  })
  .openapi("Client");

export const clientParamsSchema = z
  .object({
    id: z.coerce.number().int().positive(),
  })
  .openapi("ClientParams");

export const clientQuerySchema = z
  .object({
    stageId: z.coerce.number().int().positive().optional(),
    relationshipType: relationshipTypeEnum.optional(),
    priority: clientPriorityEnum.optional(),
    page: z.coerce.number().int().positive().default(1).optional(),
    limit: z.coerce.number().int().positive().max(100).default(20).optional(),
    sortBy: z
      .enum(["name", "createdAt", "updatedAt", "lastContactAt", "priority"])
      .default("createdAt")
      .optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc").optional(),
  })
  .openapi("ClientQuery");

export const createClientBodySchema = z
  .object({
    stageId: z.number().int().positive(),
    name: z.string().trim().min(1).max(150),
    relationshipType: relationshipTypeEnum.default("lead"),
    email: z.string().email().max(150).optional().nullable(),
    phone: z.string().max(30).optional().nullable(),
    preferredContactChannel: z.string().max(50).optional().nullable(),
    leadSource: z.string().max(100).optional().nullable(),
    leadSourceDetail: z.string().max(255).optional().nullable(),
    priority: clientPriorityEnum.default("Normal"),
    primaryGoalSummary: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    conversionProbability: z.number().min(0).max(100).optional().nullable(),
    capturePotential: z.number().nonnegative().optional().nullable(),
  })
  .openapi("CreateClientBody");

export const updateClientBodySchema = z
  .object({
    stageId: z.number().int().positive().optional(),
    name: z.string().min(1).max(150).optional(),
    relationshipType: relationshipTypeEnum.optional(),
    email: z.string().email().max(150).optional().nullable(),
    phone: z.string().max(30).optional().nullable(),
    preferredContactChannel: z.string().max(50).optional().nullable(),
    leadSource: z.string().max(100).optional().nullable(),
    leadSourceDetail: z.string().max(255).optional().nullable(),
    priority: clientPriorityEnum.optional(),
    primaryGoalSummary: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    conversionProbability: z.number().min(0).max(100).optional().nullable(),
    lastContactAt: z.string().datetime().optional().nullable(),
    capturePotential: z.number().nonnegative().optional().nullable(),
  })
  .openapi("UpdateClientBody");

export const clientListResponseSchema = z
  .object({
    data: z.array(clientSchema),
    pagination: z.object({
      page: z.number().int().positive(),
      limit: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
    }),
  })
  .openapi("ClientListResponse");

export type Client = z.output<typeof clientSchema>;
export type ClientParams = z.output<typeof clientParamsSchema>;
export type ClientQuery = z.output<typeof clientQuerySchema>;
export type CreateClientBody = z.input<typeof createClientBodySchema>;
export type UpdateClientBody = z.input<typeof updateClientBodySchema>;
export type ClientListResponse = z.output<typeof clientListResponseSchema>;
