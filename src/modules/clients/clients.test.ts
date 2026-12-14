// src/modules/clients/clients.test.ts

import express from "express";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors/AppError.js";
import { errorHandler } from "../../shared/middleware/errorHandler.js";
import { clientsRoutes } from "./clients.routes.js";

// ── Mock do ClientsService (hoisted para funcionar com vi.mock) ──────────────────
const { mockClientsService } = vi.hoisted(() => ({
  mockClientsService: {
    listClients: vi.fn(),
    getClient: vi.fn(),
    createClient: vi.fn(),
    updateClient: vi.fn(),
    archiveClient: vi.fn(),
  },
}));

// Substitui o service no controller
vi.mock("./clients.service.js", () => ({
  clientsService: mockClientsService,
}));

// Mock do verifyAccessToken para o middleware de autenticação
vi.mock("../auth/utils/jwt.js", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    verifyAccessToken: vi.fn(),
  };
});

import { verifyAccessToken } from "../auth/utils/jwt.js";

// ── Setup Express app para testes ────────────────────────────────────────────
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(clientsRoutes);
  app.use(errorHandler);
  return app;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const mockClients = [
  {
    id: 1,
    advisorId: 1,
    stageId: 1,
    name: "João Silva",
    relationshipType: "lead",
    email: "joao@email.com",
    phone: "+55 11 99999-9999",
    preferredContactChannel: "WhatsApp",
    leadSource: "Indicação",
    leadSourceDetail: "Indicado por Maria Santos",
    priority: "Normal",
    primaryGoalSummary: "Planejar aposentadoria aos 60 anos",
    notes: "Cliente prefere contato via WhatsApp pela manhã",
    conversionProbability: 75.5,
    lastContactAt: new Date("2026-11-15T10:30:00.000Z"),
    createdAt: new Date("2026-11-09T20:58:44.000Z"),
    updatedAt: new Date("2026-11-15T10:30:00.000Z"),
    archivedAt: null,
  },
  {
    id: 2,
    advisorId: 1,
    stageId: 2,
    name: "Maria Oliveira",
    relationshipType: "prospect",
    email: "maria@email.com",
    phone: "+55 11 88888-8888",
    preferredContactChannel: "E-mail",
    leadSource: "Site",
    leadSourceDetail: "Formulário de contato do site",
    priority: "High",
    primaryGoalSummary: "Investir em fundos imobiliários",
    notes: "Interessada em FIIs com dividend yield alto",
    conversionProbability: 60.0,
    lastContactAt: new Date("2026-11-14T15:00:00.000Z"),
    createdAt: new Date("2026-11-10T10:00:00.000Z"),
    updatedAt: new Date("2026-11-14T15:00:00.000Z"),
    archivedAt: null,
  },
  {
    id: 3,
    advisorId: 1,
    stageId: 3,
    name: "Carlos Santos",
    relationshipType: "client",
    email: "carlos@email.com",
    phone: "+55 11 77777-7777",
    preferredContactChannel: "Telefone",
    leadSource: "Evento",
    leadSourceDetail: "Workshop de investimentos",
    priority: "Normal",
    primaryGoalSummary: "Diversificar carteira de ações",
    notes: "Perfil moderado, tolera risco médio",
    conversionProbability: 100.0,
    lastContactAt: new Date("2026-11-13T09:00:00.000Z"),
    createdAt: new Date("2026-11-05T14:00:00.000Z"),
    updatedAt: new Date("2026-11-13T09:00:00.000Z"),
    archivedAt: null,
  },
];

const mockPayload = {
  sub: 1,
  email: "joao@email.com",
  role: "advisor",
};

const mockAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.mock_access_token";

describe("Clients Routes (Unit Tests with Mocked Service)", () => {
  let app: express.Express;

  beforeAll(() => {
    app = createTestApp();
  });

  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock implementations
    mockClientsService.listClients.mockResolvedValue({
      data: mockClients,
      pagination: { page: 1, limit: 20, total: 3, totalPages: 1 },
    });
    mockClientsService.getClient.mockResolvedValue(mockClients[0]);
    mockClientsService.createClient.mockResolvedValue(mockClients[0]);
    mockClientsService.updateClient.mockResolvedValue(mockClients[0]);
    mockClientsService.archiveClient.mockResolvedValue(undefined);

    // Mock JWT verification for authMiddleware
    (verifyAccessToken as ReturnType<typeof vi.fn>).mockReturnValue(mockPayload);
  });

  // ════════════════════════════════════════════════════════════════════════════
  // GET /clients
  // ════════════════════════════════════════════════════════════════════════════

  describe("GET /clients", () => {
    it("deve listar todos os clientes do assessor paginados (200)", async () => {
      const res = await request(app)
        .get("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty("data");
      expect(res.body).toHaveProperty("pagination");
      expect(res.body.data).toHaveLength(3);
      expect(res.body.pagination).toMatchObject({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
      expect(mockClientsService.listClients).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          page: 1,
          limit: 20,
          sortBy: "createdAt",
          sortOrder: "desc",
        })
      );
    });

    it("deve aplicar filtros de query (stageId, relationshipType, priority)", async () => {
      await request(app)
        .get(
          "/clients?stageId=1&relationshipType=lead&priority=High&page=2&limit=10&sortBy=name&sortOrder=asc"
        )
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(mockClientsService.listClients).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          stageId: 1,
          relationshipType: "lead",
          priority: "High",
          page: 2,
          limit: 10,
          sortBy: "name",
          sortOrder: "asc",
        })
      );
    });

    it("deve retornar 401 sem Authorization header", async () => {
      const res = await request(app).get("/clients").expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token de acesso não fornecido");
    });

    it("deve retornar 401 com token inválido", async () => {
      const jwt = await import("jsonwebtoken");
      (verifyAccessToken as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new jwt.JsonWebTokenError("invalid token");
      });

      const res = await request(app)
        .get("/clients")
        .set("Authorization", "Bearer token.invalido.aqui")
        .expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token inválido");
    });

    it("deve retornar 401 com token expirado", async () => {
      const jwt = await import("jsonwebtoken");
      (verifyAccessToken as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new jwt.TokenExpiredError("expired", new Date());
      });

      const res = await request(app)
        .get("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token expirado");
    });

    it("deve retornar lista vazia quando não há clientes (200)", async () => {
      mockClientsService.listClients.mockResolvedValueOnce({
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

      const res = await request(app)
        .get("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(res.body.data).toEqual([]);
      expect(res.body.pagination.total).toBe(0);
    });

    it("deve propagar erro do service (500)", async () => {
      mockClientsService.listClients.mockRejectedValueOnce(new Error("Database error"));

      const res = await request(app)
        .get("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(500);

      expect(res.body.error.code).toBe("INTERNAL_ERROR");
    });

    it("deve passar advisorId do token para o service (isolamento multi-tenant)", async () => {
      // Controller deve chamar service com advisorId = 1 (extraído do token JWT)
      mockClientsService.listClients.mockResolvedValueOnce({
        data: mockClients,
        pagination: { page: 1, limit: 20, total: 3, totalPages: 1 },
      });

      await request(app)
        .get("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`) // token tem sub = 1
        .expect(200);

      // Verifica se o controller passou o advisorId correto (do token) para o service
      expect(mockClientsService.listClients).toHaveBeenCalledWith(1, expect.any(Object));
    });

    it("deve retornar lista vazia quando page > totalPages", async () => {
      mockClientsService.listClients.mockResolvedValueOnce({
        data: [],
        pagination: { page: 5, limit: 20, total: 3, totalPages: 1 },
      });

      const res = await request(app)
        .get("/clients?page=5")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(res.body.data).toEqual([]);
      expect(res.body.pagination.page).toBe(5);
      expect(res.body.pagination.totalPages).toBe(1);
    });

    it("deve limitar limit ao máximo de 100", async () => {
      await request(app)
        .get("/clients?limit=200")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400); // Zod valida max(100)
    });

    it("deve retornar 400 com parâmetros de query inválidos", async () => {
      const res = await request(app)
        .get("/clients?page=0&limit=101&sortBy=invalid")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // GET /clients/:id
  // ════════════════════════════════════════════════════════════════════════════

  describe("GET /clients/:id", () => {
    it("deve retornar um cliente por ID (200)", async () => {
      const res = await request(app)
        .get("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        id: 1,
        advisorId: 1,
        stageId: 1,
        name: "João Silva",
        relationshipType: "lead",
        email: "joao@email.com",
        priority: "Normal",
      });
      expect(res.body.createdAt).toBeDefined();

      expect(mockClientsService.getClient).toHaveBeenCalledWith(1, 1);
    });

    it("deve retornar 401 sem Authorization header", async () => {
      const res = await request(app).get("/clients/1").expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token de acesso não fornecido");
    });

    it("deve retornar 400 quando ID é inválido (não numérico)", async () => {
      const res = await request(app)
        .get("/clients/abc")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando ID é zero", async () => {
      const res = await request(app)
        .get("/clients/0")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando ID é negativo", async () => {
      const res = await request(app)
        .get("/clients/-1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 404 quando cliente não existe (service throws NOT_FOUND)", async () => {
      mockClientsService.getClient.mockRejectedValueOnce(AppError.notFound("Client"));

      const res = await request(app)
        .get("/clients/999")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(404);

      expect(res.body.error.code).toBe("NOT_FOUND");
      expect(res.body.error.message).toBe("Client não encontrado");
    });

    it("deve retornar 401 com token inválido", async () => {
      const jwt = await import("jsonwebtoken");
      (verifyAccessToken as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new jwt.JsonWebTokenError("invalid token");
      });

      const res = await request(app)
        .get("/clients/1")
        .set("Authorization", "Bearer token.invalido.aqui")
        .expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token inválido");
    });

    it("deve retornar 401 com token expirado", async () => {
      const jwt = await import("jsonwebtoken");
      (verifyAccessToken as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new jwt.TokenExpiredError("expired", new Date());
      });

      const res = await request(app)
        .get("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(res.body.error.message).toBe("Token expirado");
    });

    it("deve propagar erro do service (500)", async () => {
      mockClientsService.getClient.mockRejectedValueOnce(new Error("Database error"));

      const res = await request(app)
        .get("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(500);

      expect(res.body.error.code).toBe("INTERNAL_ERROR");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // POST /clients
  // ════════════════════════════════════════════════════════════════════════════

  describe("POST /clients", () => {
    const validClientData = {
      stageId: 1,
      name: "Novo Cliente",
      relationshipType: "lead",
      email: "novo@email.com",
      phone: "+55 11 99999-9999",
      preferredContactChannel: "WhatsApp",
      leadSource: "Indicação",
      leadSourceDetail: "Indicado por fulano",
      priority: "Normal",
      primaryGoalSummary: "Objetivo do cliente",
      notes: "Observações",
      conversionProbability: 50,
    };

    it("deve criar um novo cliente (201)", async () => {
      const newClient = { ...mockClients[0], id: 4, name: "Novo Cliente" };
      mockClientsService.createClient.mockResolvedValueOnce(newClient);

      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(validClientData)
        .expect(201);

      expect(res.body).toMatchObject({
        id: 4,
        advisorId: 1,
        name: "Novo Cliente",
        relationshipType: "lead",
      });

      expect(mockClientsService.createClient).toHaveBeenCalledWith(1, validClientData);
    });

    it("deve criar cliente com campos opcionais omitidos (201)", async () => {
      const minimalData = { stageId: 1, name: "Cliente Mínimo" };
      const newClient = {
        ...mockClients[0],
        id: 4,
        ...minimalData,
        relationshipType: "lead",
        priority: "Normal",
      };
      mockClientsService.createClient.mockResolvedValueOnce(newClient);

      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(minimalData)
        .expect(201);

      expect(res.body.name).toBe("Cliente Mínimo");
      expect(res.body.relationshipType).toBe("lead");
      expect(res.body.priority).toBe("Normal");
    });

    it("deve retornar 401 sem Authorization header", async () => {
      const res = await request(app).post("/clients").send(validClientData).expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
    });

    it("deve retornar 400 quando stageId é inválido", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, stageId: 0 })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando name está vazio", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, name: "" })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando email é inválido", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, email: "email-invalido" })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando conversionProbability fora do range", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, conversionProbability: 150 })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando relationshipType inválido", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, relationshipType: "invalid" })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando priority inválido", async () => {
      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ ...validClientData, priority: "Invalid" })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando stage não existe (service throws BAD_REQUEST)", async () => {
      mockClientsService.createClient.mockRejectedValueOnce(AppError.badRequest("Stage inválida"));

      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(validClientData)
        .expect(400);

      expect(res.body.error.code).toBe("BAD_REQUEST");
      expect(res.body.error.message).toBe("Stage inválida");
    });

    it("deve propagar erro do service (500)", async () => {
      mockClientsService.createClient.mockRejectedValueOnce(new Error("Database error"));

      const res = await request(app)
        .post("/clients")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(validClientData)
        .expect(500);

      expect(res.body.error.code).toBe("INTERNAL_ERROR");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // PATCH /clients/:id
  // ════════════════════════════════════════════════════════════════════════════

  describe("PATCH /clients/:id", () => {
    const updateData = {
      name: "Nome Atualizado",
      priority: "High",
      conversionProbability: 85.5,
    };

    it("deve atualizar um cliente (200)", async () => {
      const updatedClient = { ...mockClients[0], ...updateData };
      mockClientsService.updateClient.mockResolvedValueOnce(updatedClient);

      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(updateData)
        .expect(200);

      expect(res.body).toMatchObject({
        id: 1,
        name: "Nome Atualizado",
        priority: "High",
        conversionProbability: 85.5,
      });

      expect(mockClientsService.updateClient).toHaveBeenCalledWith(1, 1, updateData);
    });

    it("deve atualizar parcialmente (apenas campos enviados)", async () => {
      const partialUpdate = { name: "Apenas Nome" };
      const updatedClient = { ...mockClients[0], name: "Apenas Nome" };
      mockClientsService.updateClient.mockResolvedValueOnce(updatedClient);

      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(partialUpdate)
        .expect(200);

      expect(res.body.name).toBe("Apenas Nome");
      expect(mockClientsService.updateClient).toHaveBeenCalledWith(1, 1, partialUpdate);
    });

    it("deve retornar 401 sem Authorization header", async () => {
      const res = await request(app).patch("/clients/1").send(updateData).expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
    });

    it("deve retornar 400 quando ID é inválido", async () => {
      const res = await request(app)
        .patch("/clients/abc")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(updateData)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 400 quando email é inválido", async () => {
      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ email: "email-invalido" })
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 404 quando cliente não existe", async () => {
      mockClientsService.updateClient.mockRejectedValueOnce(AppError.notFound("Client"));

      const res = await request(app)
        .patch("/clients/999")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(updateData)
        .expect(404);

      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("deve retornar 400 quando stage não existe", async () => {
      mockClientsService.updateClient.mockRejectedValueOnce(AppError.badRequest("Stage inválida"));

      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send({ stageId: 999 })
        .expect(400);

      expect(res.body.error.code).toBe("BAD_REQUEST");
    });

    it("deve propagar erro do service (500)", async () => {
      mockClientsService.updateClient.mockRejectedValueOnce(new Error("Database error"));

      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(updateData)
        .expect(500);

      expect(res.body.error.code).toBe("INTERNAL_ERROR");
    });

    it("deve atualizar updatedAt ao fazer PATCH", async () => {
      const originalUpdatedAt = mockClients[0]?.updatedAt ?? new Date("2026-11-15T10:30:00.000Z");
      const updatedClient = {
        ...mockClients[0],
        ...updateData,
        updatedAt: new Date("2026-12-14T15:00:00.000Z"),
      };
      mockClientsService.updateClient.mockResolvedValueOnce(updatedClient);

      const res = await request(app)
        .patch("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .send(updateData)
        .expect(200);

      expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThan(
        new Date(originalUpdatedAt).getTime()
      );
    });

    it("deve retornar campos nullable como null (não undefined)", async () => {
      const clientWithNulls = {
        ...mockClients[0],
        email: null,
        phone: null,
        preferredContactChannel: null,
        leadSource: null,
        leadSourceDetail: null,
        primaryGoalSummary: null,
        conversionProbability: null,
        lastContactAt: null,
      };
      mockClientsService.getClient.mockResolvedValueOnce(clientWithNulls);

      const res = await request(app)
        .get("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(200);

      expect(res.body.email).toBeNull();
      expect(res.body.phone).toBeNull();
      expect(res.body.preferredContactChannel).toBeNull();
      expect(res.body.leadSource).toBeNull();
      expect(res.body.leadSourceDetail).toBeNull();
      expect(res.body.primaryGoalSummary).toBeNull();
      expect(res.body.conversionProbability).toBeNull();
      expect(res.body.lastContactAt).toBeNull();
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // DELETE /clients/:id (archive)
  // ════════════════════════════════════════════════════════════════════════════

  describe("DELETE /clients/:id", () => {
    it("deve arquivar um cliente (204)", async () => {
      const res = await request(app)
        .delete("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(204);

      expect(res.body).toEqual({});
      expect(mockClientsService.archiveClient).toHaveBeenCalledWith(1, 1);
    });

    it("deve retornar 401 sem Authorization header", async () => {
      const res = await request(app).delete("/clients/1").expect(401);

      expect(res.body.error.code).toBe("UNAUTHORIZED");
    });

    it("deve retornar 400 quando ID é inválido", async () => {
      const res = await request(app)
        .delete("/clients/abc")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve retornar 404 quando cliente não existe", async () => {
      mockClientsService.archiveClient.mockRejectedValueOnce(AppError.notFound("Client"));

      const res = await request(app)
        .delete("/clients/999")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(404);

      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("deve propagar erro do service (500)", async () => {
      mockClientsService.archiveClient.mockRejectedValueOnce(new Error("Database error"));

      const res = await request(app)
        .delete("/clients/1")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(500);

      expect(res.body.error.code).toBe("INTERNAL_ERROR");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Validação de schemas (Zod)
  // ════════════════════════════════════════════════════════════════════════════

  describe("Validação de schemas (Zod)", () => {
    it("deve retornar 400 quando ID é decimal (1.5)", async () => {
      const res = await request(app)
        .get("/clients/1.5")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve aceitar IDs válidos (inteiros positivos)", async () => {
      const validIds = ["1", "2", "3", "100", "999999"];

      for (const id of validIds) {
        mockClientsService.getClient.mockResolvedValueOnce({
          ...mockClients[0],
          id: Number(id),
        });

        const res = await request(app)
          .get(`/clients/${id}`)
          .set("Authorization", `Bearer ${mockAccessToken}`)
          .expect(200);

        expect(res.body.id).toBe(Number(id));
      }
    });

    it("deve validar enum relationshipType na query", async () => {
      const res = await request(app)
        .get("/clients?relationshipType=invalid")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve validar enum priority na query", async () => {
      const res = await request(app)
        .get("/clients?priority=Invalid")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve validar sortBy na query", async () => {
      const res = await request(app)
        .get("/clients?sortBy=invalidField")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("deve validar sortOrder na query", async () => {
      const res = await request(app)
        .get("/clients?sortOrder=invalid")
        .set("Authorization", `Bearer ${mockAccessToken}`)
        .expect(400);

      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
