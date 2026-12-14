// src/modules/clients/clients.contract.ts
import type { NextFunction, Request, Response } from "express";
import { createRoute, errorResponses, security } from "@/config/createRoute.js";
import { z } from "@/config/openapi.js";
import { authMiddleware } from "@/modules/auth/auth.middleware.js";
import { clientsController } from "./clients.controller.js";
import {
  clientListResponseSchema,
  clientParamsSchema,
  clientQuerySchema,
  clientSchema,
  createClientBodySchema,
  updateClientBodySchema,
} from "./clients.schemas.js";

const handler =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };

export const clientsContracts = [
  // GET /clients
  createRoute({
    method: "get",
    path: "/clients",
    summary: "Lista todos os clientes do assessor",
    tags: ["Clients"],
    security: security.bearer,
    middlewares: [authMiddleware],
    query: clientQuerySchema,
    operationId: "listClients",
    handler: handler(clientsController.listClients.bind(clientsController)),
    responses: {
      200: {
        schema: clientListResponseSchema,
        description: "Lista paginada de clientes",
      },
      401: errorResponses.unauthorized,
    },
  }),

  // GET /clients/:id
  createRoute({
    method: "get",
    path: "/clients/:id",
    summary: "Retorna um cliente por ID",
    tags: ["Clients"],
    security: security.bearer,
    middlewares: [authMiddleware],
    params: clientParamsSchema,
    operationId: "getClient",
    handler: handler(clientsController.getClient.bind(clientsController)),
    responses: {
      200: { schema: clientSchema, description: "Cliente encontrado" },
      400: errorResponses.badRequest,
      401: errorResponses.unauthorized,
      404: errorResponses.notFound,
    },
  }),

  // POST /clients
  createRoute({
    method: "post",
    path: "/clients",
    summary: "Cria um novo cliente",
    tags: ["Clients"],
    security: security.bearer,
    middlewares: [authMiddleware],
    body: createClientBodySchema,
    operationId: "createClient",
    handler: handler(clientsController.createClient.bind(clientsController)),
    responses: {
      201: { schema: clientSchema, description: "Cliente criado com sucesso" },
      400: errorResponses.badRequest,
      401: errorResponses.unauthorized,
    },
  }),

  // PATCH /clients/:id
  createRoute({
    method: "patch",
    path: "/clients/:id",
    summary: "Atualiza um cliente",
    tags: ["Clients"],
    security: security.bearer,
    middlewares: [authMiddleware],
    params: clientParamsSchema,
    body: updateClientBodySchema,
    operationId: "updateClient",
    handler: handler(clientsController.updateClient.bind(clientsController)),
    responses: {
      200: { schema: clientSchema, description: "Cliente atualizado com sucesso" },
      400: errorResponses.badRequest,
      401: errorResponses.unauthorized,
      404: errorResponses.notFound,
    },
  }),

  // DELETE /clients/:id (archive)
  createRoute({
    method: "delete",
    path: "/clients/:id",
    summary: "Arquiva um cliente (soft delete)",
    tags: ["Clients"],
    security: security.bearer,
    middlewares: [authMiddleware],
    params: clientParamsSchema,
    operationId: "archiveClient",
    handler: handler(clientsController.archiveClient.bind(clientsController)),
    responses: {
      204: { schema: z.null(), description: "Cliente arquivado com sucesso" },
      400: errorResponses.badRequest,
      401: errorResponses.unauthorized,
      404: errorResponses.notFound,
    },
  }),
] as const;
