// src/modules/clients/clients.controller.ts
import type { Request, Response } from "express";
import type {
  ClientParams,
  ClientQuery,
  CreateClientBody,
  UpdateClientBody,
} from "./clients.schemas.js";
import { clientsService } from "./clients.service.js";

export class ClientsController {
  async listClients(req: Request, res: Response) {
    const advisorId = (req as Request & { user?: { sub: number } }).user?.sub;
    if (!advisorId) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Não autenticado" } });
    }

    const query = (req.validated as { query?: ClientQuery })?.query ?? {};
    const result = await clientsService.listClients(advisorId, query);
    return res.json(result);
  }

  async getClient(req: Request, res: Response) {
    const advisorId = (req as Request & { user?: { sub: number } }).user?.sub;
    if (!advisorId) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Não autenticado" } });
    }

    const id = Number((req.validated as { params?: ClientParams })?.params?.id ?? req.params.id);
    const client = await clientsService.getClient(advisorId, id);
    return res.json(client);
  }

  async createClient(req: Request, res: Response) {
    const advisorId = (req as Request & { user?: { sub: number } }).user?.sub;
    if (!advisorId) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Não autenticado" } });
    }

    const data = (req.validated as { body?: CreateClientBody })?.body as CreateClientBody;
    const client = await clientsService.createClient(advisorId, data);
    return res.status(201).json(client);
  }

  async updateClient(req: Request, res: Response) {
    const advisorId = (req as Request & { user?: { sub: number } }).user?.sub;
    if (!advisorId) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Não autenticado" } });
    }

    const id = Number((req.validated as { params?: ClientParams })?.params?.id ?? req.params.id);
    const data = (req.validated as { body?: UpdateClientBody })?.body as UpdateClientBody;
    const client = await clientsService.updateClient(advisorId, id, data);
    return res.json(client);
  }

  async archiveClient(req: Request, res: Response) {
    const advisorId = (req as Request & { user?: { sub: number } }).user?.sub;
    if (!advisorId) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Não autenticado" } });
    }

    const id = Number((req.validated as { params?: ClientParams })?.params?.id ?? req.params.id);
    await clientsService.archiveClient(advisorId, id);
    return res.status(204).send();
  }
}

export const clientsController = new ClientsController();
